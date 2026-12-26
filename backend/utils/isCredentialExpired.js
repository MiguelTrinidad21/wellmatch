const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Expiry dates are saved as "Jun 2027". A credential stays valid until the end
// of its expiry month (Philippine time). No expiry date means it never expires.
export default function isCredentialExpired(expiryDate, now = new Date()) {
    const [monthLabel, yearLabel] = (expiryDate || "").trim().split(/\s+/);

    const month = MONTHS.indexOf((monthLabel || "").slice(0, 3).toLowerCase());
    const year = Number(yearLabel);

    if (month === -1 || !Number.isInteger(year)) {
        return false;
    }

    const manilaNow = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const currentYear = manilaNow.getUTCFullYear();
    const currentMonth = manilaNow.getUTCMonth();

    return year < currentYear || (year === currentYear && month < currentMonth);
}
