-- =====================================================================
-- WellMatch: Job offer responses (accept / decline) + employer notifications
-- Run this ONCE on each database (local + Railway) before deploying the
-- feature/job-offer-responses branch.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Add the two new application statuses.
--
--    IMPORTANT: MODIFY replaces the whole column definition. Before
--    running it, check your current definition with:
--
--        SHOW COLUMNS FROM applications LIKE 'status';
--
--    and make sure every value listed there is also in the ENUM below,
--    and that NULL / DEFAULT match what the column has now. The values
--    below are the ones the code uses today.
-- ---------------------------------------------------------------------
ALTER TABLE applications
    MODIFY COLUMN status ENUM(
        'submitted',
        'shortlisted',
        'interview',
        'hired',            -- job offer sent, waiting for the applicant
        'not selected',
        'withdraw',
        'offer accepted',   -- NEW: applicant accepted the job offer
        'offer declined'    -- NEW: applicant declined the job offer
    ) NOT NULL DEFAULT 'submitted';

-- When the applicant answered the offer (NULL while the offer is pending).
ALTER TABLE applications
    ADD COLUMN offerRespondedAt DATETIME NULL DEFAULT NULL AFTER applicationDate;


-- ---------------------------------------------------------------------
-- 2) In-system notifications for employers.
--
--    One row per recipient (each active member of the hiring company), so
--    every employer has their own read/unread state.
--
--    The FK column types must match the referenced primary keys exactly.
--    If your PKs are INT UNSIGNED (or BIGINT), change compMemID and
--    applicationID below to the same type. Check with:
--        SHOW CREATE TABLE companyMembers;
--        SHOW CREATE TABLE applications;
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employerNotifications (
    notificationID  INT          NOT NULL AUTO_INCREMENT,
    compMemID       INT          NOT NULL,   -- recipient (companyMembers)
    applicationID   INT          NOT NULL,   -- the application that changed
    type            ENUM('offer accepted', 'offer declined') NOT NULL,
    isRead          TINYINT(1)   NOT NULL DEFAULT 0,
    createdAt       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    readAt          DATETIME     NULL DEFAULT NULL,

    PRIMARY KEY (notificationID),
    KEY idx_empNotif_recipient (compMemID, isRead, createdAt),
    KEY idx_empNotif_application (applicationID),

    CONSTRAINT fk_empNotif_compMem
        FOREIGN KEY (compMemID) REFERENCES companyMembers (compMemID)
        ON DELETE CASCADE,
    CONSTRAINT fk_empNotif_application
        FOREIGN KEY (applicationID) REFERENCES applications (applicationID)
        ON DELETE CASCADE
);
