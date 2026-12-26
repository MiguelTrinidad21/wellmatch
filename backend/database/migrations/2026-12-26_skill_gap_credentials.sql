-- WellMatch: include profile certifications and licenses in skill gap reports.
-- Run ONCE on each database (local + Railway) BEFORE deploying the new code.

-- CHECK (read-only). If this returns a credentialsHash row, the column already
-- exists: skip the step below. If it returns nothing, run the step.
SHOW COLUMNS FROM skillGapAnalysis LIKE 'credentialsHash';

-- STEP: remembers which credentials a report used, so it can be refreshed when
-- they change. Existing reports keep all their data.
ALTER TABLE skillGapAnalysis
  ADD COLUMN credentialsHash CHAR(64) NULL DEFAULT NULL;
