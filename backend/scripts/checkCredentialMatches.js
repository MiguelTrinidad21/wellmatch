// Shows how profile credentials score against job requirements with the real
// OpenAI embeddings. It does not touch the database.
// Run from the backend folder: node scripts/checkCredentialMatches.js
import { embedCredentials } from "../services/credentialService.js";
import { cosineSimilarity } from "../utils/cosineSimilarity.js";
import { CREDENTIAL_THRESHOLD } from "../utils/findBestCredentialMatch.js";

// [job requirement, credential title, should they match?]
const pairs = [
    ["PRC nursing license", "Registered Nurse License", true],
    ["PRC nursing license", "PRC Nursing License", true],
    ["CPA license", "Certified Public Accountant", true],
    ["Professional driver's license", "Professional Driver's License", true],
    ["TESDA NC II Welding", "Shielded Metal Arc Welding NC II", true],
    ["CompTIA Security+", "CompTIA Security+ Certification", true],
    ["AWS", "AWS Certified Solutions Architect - Associate", true],
    ["Project management", "Project Management Professional (PMP)", true],
    ["Food safety", "ServSafe Food Handler Certificate", true],

    ["PRC nursing license", "PRC Pharmacist License", false],
    ["PRC nursing license", "Licensed Professional Teacher", false],
    ["CPA license", "Civil Engineer License", false],
    ["Professional driver's license", "Forklift Operator License", false],
    ["TESDA NC II Welding", "TESDA NC II Cookery", false],
    ["CompTIA Security+", "CompTIA A+", false],
    ["AWS", "Microsoft Azure Fundamentals", false],
    ["Project management", "Registered Nurse License", false],
    ["Food safety", "Occupational Safety and Health Certificate", false]
];

const embedded = await embedCredentials(
    pairs.flatMap(([requirement, title]) => [requirement, title])
        .map((text) => ({ credentialTitle: text, issuedBy: "-" }))
);

const results = pairs.map(([requirement, credential, shouldMatch], index) => {
    const similarity = cosineSimilarity(
        embedded[index * 2].titleEmbedding,
        embedded[index * 2 + 1].titleEmbedding
    );
    const matched = similarity >= CREDENTIAL_THRESHOLD;

    return {
        requirement,
        credential,
        similarity: similarity.toFixed(3),
        matched,
        result: matched === shouldMatch ? "OK" : "WRONG"
    };
});

console.table(results);

const scores = (expected) => results
    .filter((_, index) => pairs[index][2] === expected)
    .map((item) => Number(item.similarity));

console.log(`Current threshold: ${CREDENTIAL_THRESHOLD}`);
console.log(`Lowest score that should match: ${Math.min(...scores(true))}`);
console.log(`Highest score that should not match: ${Math.max(...scores(false))}`);
