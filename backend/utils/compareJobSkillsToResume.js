import findBestResumeMatch from "./findBestResumeMatch.js";
import classifySkillStatus from "./classifySkillStatus.js";
import findBestCredentialMatch from "./findBestCredentialMatch.js";

export function compareJobSkillsToResume(jobSkillGroups, resumeSkills, credentials = []) {
    const results = [];

    for (const group of jobSkillGroups) {
        const optionMatches = group.options.map((option) => {
            return findBestResumeMatch(option, resumeSkills);
        });

        const bestOptionMatch = optionMatches.reduce((best, current) => {
            return current.skillSimilarity > best.skillSimilarity ? current : best;
        }, optionMatches[0]);

        const status = classifySkillStatus(bestOptionMatch.skillSimilarity, bestOptionMatch.evidenceSimilarity);

        // A credential can only add a match. It never replaces a resume match
        // with a gap.
        const credentialMatch = findBestCredentialMatch(group.options, credentials);
        const useCredential = credentialMatch !== null && (
            status === "missing" || credentialMatch.similarity > bestOptionMatch.skillSimilarity
        );

        if (useCredential) {
            results.push({
                skillType: group.skillType,
                parentSkill: group.parentSkill,
                matchRule: group.matchRule,

                requiredOptions: group.options.map((option) => option.acceptableSkill),

                matchedJobSkill: credentialMatch.option.acceptableSkill,
                matchedResumeSkill: credentialMatch.credential.title,

                jobEvidence: credentialMatch.option.evidence,
                resumeEvidence: credentialMatch.credential.evidence,

                skillSimilarity: credentialMatch.similarity,
                evidenceSimilarity: null,

                status: "matched",
                matchSource: "credential",

                allOptionMatches: optionMatches
            });

            continue;
        }

        results.push({
            skillType: group.skillType,
            parentSkill: group.parentSkill,
            matchRule: group.matchRule,

            requiredOptions: group.options.map((option) => option.acceptableSkill),

            matchedJobSkill: bestOptionMatch.acceptableSkill,
            matchedResumeSkill: bestOptionMatch.bestResumeSkill,

            jobEvidence: bestOptionMatch.jobEvidence,
            resumeEvidence: bestOptionMatch.resumeEvidence,

            skillSimilarity: bestOptionMatch.skillSimilarity,
            evidenceSimilarity: bestOptionMatch.evidenceSimilarity,

            status,
            matchSource: "resume",

            allOptionMatches: optionMatches
        });
    }

    return results;
}