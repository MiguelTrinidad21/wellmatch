import database from "../configs/database.js";
import { skillGapService } from "./skillGapService.js";
import { generateExplanation, generateUpskillingRecos } from "./skillGapAIService.js";
import { getValidCredentials, getCredentialsHash } from "./credentialService.js";

// While one of these applications is open, its report must not change
const ACTIVE_APPLICATION_STATUSES = [
    "submitted",
    "shortlisted",
    "interview",
    "hired",
    "offer accepted"
];

const EMPTY_REPORT = {
    overallScore: null,
    scoresBreakdown: null,
    matchedSkills: null,
    missingSkills: null,
    scoreExplanation: null,
    upskillingReco: null
};

async function getResumeInfo(resumeID) {
    const [[resume]] = await database.query(`
        SELECT applicantID, concatResumeSkills
        FROM resumes
        WHERE resumeID = ?`,
        [resumeID]
    );

    return resume;
}

async function buildReport(resumeID, jobID, resume, credentials) {
    // An empty string means the resume was processed but had no skills
    const resumeHasNoSkills = resume.concatResumeSkills === "";

    // Nothing to compare with the job
    if (resumeHasNoSkills && credentials.length === 0) {
        return EMPTY_REPORT;
    }

    const skillGapResult = await skillGapService(resumeID, jobID, credentials, resumeHasNoSkills);

    // The job has no extracted requirements
    if (Object.keys(skillGapResult.scoreBreakdown).length === 0) {
        return EMPTY_REPORT;
    }

    const [scoreExplanation, upskillingReco] = await Promise.all([
        generateExplanation(jobID, skillGapResult),
        generateUpskillingRecos(jobID, skillGapResult.missingSkills)
    ]);

    return {
        overallScore: skillGapResult.scoreBreakdown.overAllScore,
        scoresBreakdown: JSON.stringify(skillGapResult.scoreBreakdown),
        matchedSkills: JSON.stringify(skillGapResult.matchedSkills),
        missingSkills: JSON.stringify(skillGapResult.missingSkills),
        scoreExplanation,
        upskillingReco: JSON.stringify(upskillingReco)
    };
}

export async function createReport(resumeID, jobID) {
    const resume = await getResumeInfo(resumeID);
    const credentials = await getValidCredentials(resume.applicantID);
    const report = await buildReport(resumeID, jobID, resume, credentials);

    await database.query(`
        INSERT IGNORE INTO skillGapAnalysis (
            resumeID,
            jobID,
            overallScore,
            scoresBreakdown,
            matchedSkills,
            missingSkills,
            scoreExplanation,
            upskillingReco,
            credentialsHash
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
            resumeID,
            jobID,
            report.overallScore,
            report.scoresBreakdown,
            report.matchedSkills,
            report.missingSkills,
            report.scoreExplanation,
            report.upskillingReco,
            getCredentialsHash(credentials)
        ]
    );
}

// Rebuilds a saved report if the applicant's valid credentials changed since it
// was made. Returns true if the report was updated.
export async function refreshReportIfNeeded(existingReport) {
    const { resumeID, jobID } = existingReport;

    const resume = await getResumeInfo(resumeID);
    const credentials = await getValidCredentials(resume.applicantID);
    const credentialsHash = getCredentialsHash(credentials);

    if (credentialsHash === existingReport.credentialsHash) {
        return false;
    }

    const [activeApplications] = await database.query(`
        SELECT 1
        FROM applications
        WHERE resumeID = ?
        AND jobID = ?
        AND status IN (?)
        LIMIT 1
        `,
        [resumeID, jobID, ACTIVE_APPLICATION_STATUSES]
    );

    if (activeApplications.length > 0) {
        return false;
    }

    const report = await buildReport(resumeID, jobID, resume, credentials);

    await database.query(`
        UPDATE skillGapAnalysis
        SET
            overallScore = ?,
            scoresBreakdown = ?,
            matchedSkills = ?,
            missingSkills = ?,
            scoreExplanation = ?,
            upskillingReco = ?,
            credentialsHash = ?
        WHERE analysisID = ?
        `,
        [
            report.overallScore,
            report.scoresBreakdown,
            report.matchedSkills,
            report.missingSkills,
            report.scoreExplanation,
            report.upskillingReco,
            credentialsHash,
            existingReport.analysisID
        ]
    );

    return true;
}

// True when there was nothing from the applicant to compare: the resume had no
// extracted skills and no credentials were used either.
export async function hasNoApplicantSkills(report) {
    if (report.overallScore !== null || report.credentialsHash !== null) {
        return false;
    }

    const resume = await getResumeInfo(report.resumeID);
    return resume.concatResumeSkills === "";
}
