import database from "../../configs/database.js";
import { createReport, hasNoApplicantSkills } from "../../services/skillGapReportService.js";

function formatReport(report) {
    return {
        analysisID: report.analysisID,
        jobID: report.jobID,
        matchedSkills: JSON.parse(report.matchedSkills),
        missingSkills: JSON.parse(report.missingSkills),
        overallScore: report.overallScore,
        resumeID: report.resumeID,
        scoreExplanation: report.scoreExplanation,
        scoresBreakdown: JSON.parse(report.scoresBreakdown),
        firstName: report.firstName,
        lastName: report.lastName,
        email: report.email,
        address: report.address,
        profilePhotoURL: report.profilePhotoURL
    };
}

export async function getJobInfo(req, res) {
    const { jobID } = req.query;
    const { companyID } = req.user;

    try {
        const [[jobInfo]] = await database.query(`
            SELECT
                jobTitle,
                requiredQualifications,
                preferredQualifications
            FROM jobs
            WHERE jobID = ?
                AND companyID = ?
            LIMIT 1
            `,
            [jobID, companyID]
        );

        return res.status(200).json(jobInfo)
        
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Fetching job info failed" })
    }
}

export async function getSkillGapReport(req, res) {
    const { jobID, resumeID, applicantID } = req.query;
    const { companyID } = req.user;  

    if (!resumeID || !jobID) {
        return res.status(400).json({
            message: "resumeID and jobID are required."
        });
    }


    try {
        const [[allowed]] = await database.query(`
            SELECT 1 AS ok
            FROM applications ap
            INNER JOIN jobs j ON ap.jobID = j.jobID
            WHERE ap.resumeID = ?
              AND ap.jobID = ?
              AND j.companyID = ?
            LIMIT 1
        `, [resumeID, jobID, companyID]);

        if (!allowed) {
            return res.status(404).json({ 
                message: "Skill gap report not found",
                issue: "notAllowed"
            });
        }

        const [[applicant]] = await database.query(`
            SELECT *
            FROM applicants
            WHERE applicantID = ?
            LIMIT 1
            `,
            [applicantID]
        );

        async function getSavedReport() {
            const [[report]] = await database.query(
                `
                SELECT 
                    s.*, 
                    a.firstName, 
                    a.lastName,
                    a.email, 
                    a.address, 
                    a.profilePhotoURL
                FROM skillGapAnalysis s
                JOIN resumes r
                    ON s.resumeID = r.resumeID
                JOIN applicants a
                    ON r.applicantID = a.applicantID
                WHERE s.resumeID = ?
                AND s.jobID = ?
                LIMIT 1
                `,
                [resumeID, jobID]
            );

            return report;
        }

        let report = await getSavedReport();
        let message = "Existing skill gap report detected";

        if (!report) {
            if (applicant.status === "deleted") {
                return res.status(404).json({ message: "Skill gap report is not available for this deleted applicant." });
            }

            await createReport(resumeID, jobID);
            report = await getSavedReport();
            message = "New skill gap report ready";
        }

        if (await hasNoApplicantSkills(report)) {
            return res.status(200).json({
                message: `${message} (no resume skills)`,
                issue: "noResumeSkills",
                skillGapReport: formatReport(report)
            });
        }

        return res.status(200).json({
            message,
            skillGapReport: formatReport(report)
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ 
            message: "Fetching skill gap report failed"
        })
    }
}

export async function getCandidateHistory(req, res) {
    const { applicantID } = req.query;
    const { companyID } = req.user;   

    try {
        const [[allowed]] = await database.query(`
            SELECT 1 AS ok
            FROM applications ap
            INNER JOIN jobs j ON ap.jobID = j.jobID
            WHERE ap.applicantID = ?
              AND j.companyID = ?
            LIMIT 1
        `, [applicantID, companyID]);

        if (!allowed) {
            return res.status(404).json({ message: "Candidate not found" });
        }

        const [workExp] = await database.query(`
            SELECT *
            FROM workExperiences
            WHERE applicantID = ?
            AND status = 'active'
            `,
            [applicantID]
        );

        const [credentials] = await database.query(`
            SELECT *
            FROM credentials
            WHERE applicantID = ?
            AND status = 'active'
            `,
            [applicantID]
        );

        const [education] = await database.query(`
            SELECT *
            FROM education
            WHERE applicantID = ?
            AND status = 'active'
            `,
            [applicantID]
        );

        return res.status(200).json({
            workExp,
            credentials,
            education
        });
        
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Fetching candidate history failed" })
    }
}

