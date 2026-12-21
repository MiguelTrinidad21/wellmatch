import database from "../../configs/database.js";

// In-system notifications telling employers when an applicant accepted or
// declined a job offer. Each company member has their own rows, so read
// status is per employer.

export async function getOfferNotifications(req, res) {
    const { compMemID } = req.user;
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);

    try {
        const [notifications] = await database.query(`
            SELECT
                n.notificationID,
                n.type,
                n.isRead,
                n.createdAt,
                a.applicationID,
                a.applicantID,
                a.jobID,
                a.resumeID,
                ap.firstName,
                ap.lastName,
                j.jobTitle
            FROM employerNotifications n
            INNER JOIN applications a
                ON n.applicationID = a.applicationID
            INNER JOIN applicants ap
                ON a.applicantID = ap.applicantID
            INNER JOIN jobs j
                ON a.jobID = j.jobID
            WHERE n.compMemID = ?
            ORDER BY n.createdAt DESC, n.notificationID DESC
            LIMIT ?
        `, [compMemID, limit]);

        const [[{ unreadCount }]] = await database.query(`
            SELECT COUNT(*) AS unreadCount
            FROM employerNotifications
            WHERE compMemID = ?
                AND isRead = 0
        `, [compMemID]);

        return res.status(200).json({ notifications, unreadCount });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Fetching notifications failed" });
    }
}

export async function markOfferNotificationRead(req, res) {
    const { compMemID } = req.user;
    const { notificationID } = req.params;

    try {
        const [result] = await database.query(`
            UPDATE employerNotifications
            SET isRead = 1, readAt = COALESCE(readAt, NOW())
            WHERE notificationID = ?
                AND compMemID = ?
        `, [notificationID, compMemID]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Notification not found" });
        }

        return res.status(200).json({ message: "Notification marked as read" });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Updating notification failed" });
    }
}

export async function markAllOfferNotificationsRead(req, res) {
    const { compMemID } = req.user;

    try {
        await database.query(`
            UPDATE employerNotifications
            SET isRead = 1, readAt = NOW()
            WHERE compMemID = ?
                AND isRead = 0
        `, [compMemID]);

        return res.status(200).json({ message: "All notifications marked as read" });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Updating notifications failed" });
    }
}
