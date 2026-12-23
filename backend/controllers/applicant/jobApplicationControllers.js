import database from "../../configs/database.js";
import brevo from "../../configs/brevo.js";
import "dotenv/config";
import formatDate from "../../utils/formatDate.js";

const OFFER_STATUSES = ["hired", "offer accepted", "offer declined"];

export async function submitApplication(req, res) {
    const { id } = req.user;
    const { resumeID, yearsExp, jobTitle, companyName } = req.body
    const { jobID } = req.params

    const activeStatus = [
        "submitted",
        "shortlisted",
        "interview",
        "hired",            // job offer sent, waiting for the applicant's answer
        "offer accepted"
    ];

    try {
        const [applicantRows] = await database.query(`
            SELECT firstName, email
            FROM applicants
            WHERE applicantID = ?
            LIMIT 1
            `,
            [id]
        );

        if (applicantRows.length === 0) {
            return res.status(404).json({ message: "Applicant account not found" });
        }

        const { firstName, email } = applicantRows[0];
                
        const [rows] = await database.query(`
            SELECT status
            FROM applications
            WHERE applicantID = ?
                AND jobID = ?
            ORDER BY applicationDate DESC
            LIMIT 1;
            `,
            [id, jobID]
        );

        if ((rows.length > 0) && (activeStatus.includes(rows[0].status))) {
            return res.status(409).json({ message: "You still have an active application for this job post" })
        }

        const [[isActiveJob]] = await database.query(`
            SELECT status FROM jobs WHERE jobID = ? LIMIT 1`,
            [jobID]
        );

        if (isActiveJob.status !== "open") {
            return res.status(400).json({
                message: "Application submission failed. This job post is already closed."
            });
        }

        await database.query(`
            INSERT INTO applications (
                applicantID,
                jobID,
                resumeID,
                yearsExp,
                status,
                applicationDate
            )
            VALUES (?,?,?,?, 'submitted', NOW())
            `,
            [
                id, 
                jobID,
                resumeID,
                yearsExp,
            ]
        );

        const [date] = await database.query(`
            SELECT applicationDate
            FROM applications
            WHERE applicantID = ?
            ORDER BY applicationDate DESC
            `, 
            [id]
        );

        await brevo.transactionalEmails.sendTransacEmail({
            sender: {
                name: process.env.BREVO_SENDER_NAME,
                email: process.env.BREVO_SENDER_EMAIL
            },
            to: [
                {
                    email
                }
            ],
            templateId: 3,
            params: {
                applicantFirstName: firstName,
                jobTitle,
                companyName,
                applicationDate: formatDate(date[0].applicationDate)
            }
        });

        return res.status(201).json({ message: "Job application submitted successfully." })

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Submitting application failed." })
    }
}

export async function fetchApplications(req, res) {
    const { id } = req.user;
    const { status, page = 1, limit = 10 } = req.query;

    const currentPage = Math.max(Number(page) || 1, 1);
    const pageLimit = Math.min(Math.max(Number(limit) || 10, 1), 20);
    const offset = (currentPage - 1) * pageLimit;

    try {
        // 1. Get total count matching the filters (no JOIN needed here since
        // status/applicantID live on `applications` itself)
        // The "Job Offers" tab (status = hired) also lists offers the applicant
        // already accepted or declined.
        const statusFilter = status === "hired" ? OFFER_STATUSES : [status];

        const [countRows] = await database.query(`
            SELECT COUNT(*) AS total
            FROM applications a
            WHERE a.applicantID = ?
            AND a.status IN (?)
        `, [id, statusFilter]);

        const totalApplications = countRows[0].total;
        const totalPages = Math.ceil(totalApplications / pageLimit);

        if (totalApplications === 0) {
            return res.status(200).json({
                applications: [],
                pagination: {
                    totalApplications: 0,
                    totalPages: 0,
                    currentPage,
                    limit: pageLimit
                }
            });
        }

        // 2. Fetch only the rows needed for this page
        const [rows] = await database.query(`
            SELECT
                a.*,
                a.status AS applicationStatus,
                r.concatResumeSkills,
                j.jobTitle,
                j.jobOverview,
                j.jobDuties,
                j.requiredQualifications,
                j.preferredQualifications,
                j.workingConditions,
                j.jobBenefits,
                j.location,
                j.workPlaceOption,
                j.workType,
                j.minSalary,
                j.maxSalary,
                j.status,
                j.concatJobSkills,
                c.companyName,
                c.profilePhotoURL,
                s.overallScore,
                s.scoresBreakdown
            FROM applications a
            INNER JOIN resumes r
                ON a.resumeID = r.resumeID
            INNER JOIN jobs j
                ON a.jobID = j.jobID
            INNER JOIN companies c
                ON j.companyID = c.companyID
            LEFT JOIN skillGapAnalysis s
                ON s.resumeID = a.resumeID
                AND s.jobID = a.jobID
            WHERE a.applicantID = ?
            AND a.status IN (?)
            ORDER BY
                (a.status = 'hired') DESC,
                a.applicationDate DESC
            LIMIT ? OFFSET ?
        `, [id, statusFilter, pageLimit, offset]);

        return res.status(200).json({
            applications: rows,
            pagination: {
                totalApplications,
                totalPages,
                currentPage,
                limit: pageLimit
            }
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Fetching job applications failed" });
    }
}

export async function withdrawApplication(req, res) {
    const { applicationID } = req.params;
    const { id } = req.user;  

    try {
        const [result] = await database.query(`
            UPDATE applications
            SET status = 'withdraw'
            WHERE applicationID = ?
                AND applicantID = ?
                AND status IN ('submitted', 'shortlisted', 'interview')
        `, [applicationID, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Application not found or can no longer be withdrawn" });
        }

        const [[application]] = await database.query(`
            SELECT 
                a.applicationID,
                a.applicationDate,
                a.jobID,
                ap.firstName,
                ap.email,
                j.jobTitle,
                c.companyName
            FROM applications a
            INNER JOIN applicants ap
                ON a.applicantID = ap.applicantID
            INNER JOIN jobs j
                ON a.jobID = j.jobID
            INNER JOIN companies c
                ON j.companyID = c.companyID
            WHERE a.applicationID = ?
        `, [applicationID]);

        await brevo.transactionalEmails.sendTransacEmail({
            sender: {
                name: process.env.BREVO_SENDER_NAME,
                email: process.env.BREVO_SENDER_EMAIL
            },
            to: [
                {
                    email: application.email
                }
            ],
            templateId: 10,
            params: {
                applicantName: application.firstName,
                jobTitle: application.jobTitle,
                companyName: application.companyName,
                applicationDate: formatDate(application.applicationDate),
                withdrawalDate: formatDate(new Date())
            }
        });

        return res.status(200).json({
            message: "Successfully withdrew application"
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Failed to withdraw job application"
        });
    }
}


// Applicant accepts or declines a job offer (application status = 'hired').
// When accepting, the applicant can also decline any of their other pending
// offers in the same step (body.declineOtherOffers = [applicationID, ...]).
// Every active member of each affected company gets an in-system notification.
export async function respondToJobOffer(req, res) {
    const { id } = req.user;
    const applicationID = Number(req.params.applicationID);
    const { response, declineOtherOffers = [] } = req.body;

    const RESPONSES = {
        accept: "offer accepted",
        decline: "offer declined"
    };

    const newStatus = RESPONSES[response];
    if (!newStatus) {
        return res.status(400).json({ message: "Response must be either 'accept' or 'decline'." });
    }

    if (!Number.isInteger(applicationID) || applicationID <= 0) {
        return res.status(400).json({ message: "Invalid job offer." });
    }

    if (!Array.isArray(declineOtherOffers) || declineOtherOffers.length > 50) {
        return res.status(400).json({ message: "Invalid list of offers to decline." });
    }

    const otherOfferIDs = [...new Set(declineOtherOffers.map(Number))];
    if (otherOfferIDs.some((offerID) => !Number.isInteger(offerID) || offerID <= 0 || offerID === applicationID)) {
        return res.status(400).json({ message: "Invalid list of offers to decline." });
    }

    if (response === "decline" && otherOfferIDs.length > 0) {
        return res.status(400).json({ message: "Other offers can only be declined together with accepting an offer." });
    }

    let connection;
    try {
        connection = await database.getConnection();
        await connection.beginTransaction();

        // Lock every row involved (in a fixed order) so double clicks or two tabs
        // can't answer the same offer twice.
        const allIDs = [applicationID, ...otherOfferIDs];
        const [rows] = await connection.query(`
            SELECT a.applicationID, a.status, j.companyID
            FROM applications a
            INNER JOIN jobs j
                ON a.jobID = j.jobID
            WHERE a.applicationID IN (?)
                AND a.applicantID = ?
            ORDER BY a.applicationID
            FOR UPDATE
        `, [allIDs, id]);

        const application = rows.find((row) => row.applicationID === applicationID);

        if (!application) {
            await connection.rollback();
            return res.status(404).json({ message: "Job offer not found." });
        }

        if (application.status !== "hired") {
            await connection.rollback();
            return res.status(409).json({
                message: (application.status === "offer accepted" || application.status === "offer declined")
                    ? "You have already responded to this job offer."
                    : "This application has no pending job offer."
            });
        }

        const otherOffers = rows.filter((row) => row.applicationID !== applicationID);
        if (otherOffers.length !== otherOfferIDs.length || otherOffers.some((row) => row.status !== "hired")) {
            await connection.rollback();
            return res.status(409).json({
                message: "Some of your other job offers have changed. Please refresh the page and try again."
            });
        }

        const changes = [
            { applicationID, status: newStatus, companyID: application.companyID },
            ...otherOffers.map((row) => ({ applicationID: row.applicationID, status: "offer declined", companyID: row.companyID }))
        ];

        for (const change of changes) {
            await connection.query(`
                UPDATE applications
                SET status = ?, offerRespondedAt = NOW()
                WHERE applicationID = ?
            `, [change.status, change.applicationID]);

            await connection.query(`
                INSERT INTO employerNotifications (compMemID, applicationID, type)
                SELECT cm.compMemID, ?, ?
                FROM companyMembers cm
                WHERE cm.companyID = ?
                    AND cm.status = 'active'
            `, [change.applicationID, change.status, change.companyID]);
        }

        await connection.commit();

        let message;
        if (response === "decline") {
            message = "You declined the job offer. The employer has been notified.";
        } else if (otherOffers.length === 0) {
            message = "You accepted the job offer. The employer has been notified.";
        } else {
            message = `You accepted the job offer and declined ${otherOffers.length} other ${otherOffers.length > 1 ? "offers" : "offer"}. The employers have been notified.`;
        }

        return res.status(200).json({
            message,
            status: newStatus,
            declinedOffers: otherOffers.map((row) => row.applicationID)
        });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error(error);
        return res.status(500).json({ message: "Responding to the job offer failed." });
    } finally {
        if (connection) connection.release();
    }
}

// All job offers still waiting for the applicant's answer (used by the
// "Accept offer" dialog to list the other offers they may want to decline).
export async function getPendingOffers(req, res) {
    const { id } = req.user;

    try {
        const [offers] = await database.query(`
            SELECT
                a.applicationID,
                j.jobTitle,
                j.workType,
                c.companyName
            FROM applications a
            INNER JOIN jobs j
                ON a.jobID = j.jobID
            INNER JOIN companies c
                ON j.companyID = c.companyID
            WHERE a.applicantID = ?
                AND a.status = 'hired'
            ORDER BY a.applicationDate DESC
        `, [id]);

        return res.status(200).json({ offers });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Fetching job offers failed." });
    }
}
