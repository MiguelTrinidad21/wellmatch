import crypto from "crypto";
import database from "../configs/database.js";
import { openai } from "../configs/openai.js";
import isCredentialExpired from "../utils/isCredentialExpired.js";

// Unexpired certifications and licenses from the applicant's WellMatch profile
export async function getValidCredentials(applicantID) {
    const [rows] = await database.query(`
        SELECT credentialID, credentialTitle, issuedBy, issueDate, expiryDate
        FROM credentials
        WHERE applicantID = ?
        AND status = 'active'
        ORDER BY credentialID
        `,
        [applicantID]
    );

    return rows.filter((row) => !isCredentialExpired(row.expiryDate));
}

// Identifies the credentials a report was based on, so we can tell when they
// change. NULL means "no credentials", same as reports made before this feature.
export function getCredentialsHash(credentials) {
    if (credentials.length === 0) {
        return null;
    }

    const contents = credentials
        .map((item) => JSON.stringify([
            item.credentialTitle,
            item.issuedBy,
            item.issueDate,
            item.expiryDate
        ]))
        .sort();

    return crypto.createHash("sha256").update(contents.join("\n")).digest("hex");
}

function describeCredential(item) {
    const details = [`Issued by ${item.issuedBy}`];

    if (item.issueDate) details.push(`Issued ${item.issueDate}`);
    details.push(item.expiryDate ? `Expires ${item.expiryDate}` : "No expiry date");

    return details.join(" · ");
}

export async function embedCredentials(credentials) {
    if (credentials.length === 0) {
        return [];
    }

    const embeddingResponse = await openai.embeddings.create({
        model: "text-embedding-3-large",
        input: credentials.map((item) => item.credentialTitle.trim()),
        dimensions: 1024
    });

    return credentials.map((item, index) => ({
        title: item.credentialTitle.trim(),
        evidence: describeCredential(item),
        titleEmbedding: embeddingResponse.data[index].embedding
    }));
}
