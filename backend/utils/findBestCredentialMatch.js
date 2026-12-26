import { cosineSimilarity } from "./cosineSimilarity.js";

// Only the title is compared. The issuer is left out because unrelated
// licenses often share one (e.g. PRC).
export const CREDENTIAL_THRESHOLD = 0.59;

export default function findBestCredentialMatch(jobOptions, credentials) {
    let bestMatch = null;

    for (const option of jobOptions) {
        for (const credential of credentials) {
            const similarity = cosineSimilarity(option.skillEmbedding, credential.titleEmbedding);

            if (similarity >= CREDENTIAL_THRESHOLD && (!bestMatch || similarity > bestMatch.similarity)) {
                bestMatch = { option, credential, similarity };
            }
        }
    }

    return bestMatch;
}
