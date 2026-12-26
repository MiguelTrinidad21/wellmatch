import database from "../configs/database.js";
import { buildJobSkillGroups, buildResumeSkillGroups } from "../utils/skillGroups.js";
import { compareJobSkillsToResume } from "../utils/compareJobSkillsToResume.js";
import { getMatchedSkills, getSkillGaps } from "../utils/separateMatchedAndMissing.js";
import calculateSkillScores from "../utils/calculateSkillScores.js";
import { embedCredentials } from "./credentialService.js";

export async function skillGapService(resumeID, jobID, credentials = [], resumeHasNoSkills = false) {
    try {
        const [resumeSkills] = await database.query(`
            SELECT *
            FROM resumeSkillsEmbeddings
            WHERE resumeID = ?
            `,
            [resumeID]
        );
        
        if (resumeSkills.length === 0 && !resumeHasNoSkills) {
            throw new Error("Could not find extracted skills from the resume file.");
        }

        const [jobSkills] = await database.query(`
            SELECT *
            FROM jobSkillEmbeddings
            WHERE jobID = ?
            `,
            [jobID]
        );
        
        if (jobSkills.length > 0) {
            // Group Required and ANY_OF skills
            const jobSkillGroups = buildJobSkillGroups(jobSkills);
            const resumeSkillGroups = buildResumeSkillGroups(resumeSkills);
            const embeddedCredentials = await embedCredentials(credentials);
            
            // Get all status of job skill if they are missing or matched
            const skillGapResult = compareJobSkillsToResume(jobSkillGroups, resumeSkillGroups, embeddedCredentials);
    
            // Separate matched and missing skills
            const matchedSkills = getMatchedSkills(skillGapResult);
            const missingSkills = getSkillGaps(skillGapResult);
    
            // Calculate match scores
            const scoreBreakdown = calculateSkillScores(matchedSkills, skillGapResult);
    
            return {
                matchedSkills,
                missingSkills,
                scoreBreakdown
            }            
        }

        return {
            matchedSkills: [],
            missingSkills: [],
            scoreBreakdown: {}
        }
        

    } catch (error) {
        console.error(error);
        throw error;
    }
}