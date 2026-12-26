import {
    createReport,
    refreshReportIfNeeded,
    hasNoApplicantSkills
} from "../../services/skillGapReportService.js";
import database from "../../configs/database.js";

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
        upskillingReco: JSON.parse(report.upskillingReco)
    };
}

export async function skillGapController(req, res) {
    const { jobID, resumeID } = req.params;
    const { id } = req.user;

    if (!resumeID || !jobID) {
        return res.status(400).json({
            message: "resumeID and jobID are required."
        });
    }

    const [rows] = await database.query(
        `
        SELECT 1 
        FROM resumes 
        WHERE resumeID = ? AND applicantID = ?
        LIMIT 1
        `,
        [resumeID, id]
    );

    if (rows.length === 0) {
        return res.status(403).json({ message: "You are not allowed to view this resume" })
    }

    async function getSavedReport() {
        const [[report]] = await database.query(
            `
            SELECT *
            FROM skillGapAnalysis
            WHERE jobID = ?
            AND resumeID = ?
            LIMIT 1
            `,
            [jobID, resumeID]
        );

        return report;
    }

    try {
        let report = await getSavedReport();
        let message = "Existing skill gap report detected";

        if (!report) {
            await createReport(resumeID, jobID);
            report = await getSavedReport();
            message = "New skill gap report ready";

        } else {
            try {
                if (await refreshReportIfNeeded(report)) {
                    report = await getSavedReport();
                    message = "Skill gap report updated with your latest credentials";
                }
            } catch (error) {
                // Keep showing the saved report. The next visit tries again.
                console.error("Refreshing skill gap report failed:", error);
            }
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
        console.error("Analyze skill gap controller error:", error);

        return res.status(500).json({
            message: error.message || "Failed to generate skill gap analysis."
        });
    }
}