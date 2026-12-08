# Exam readiness inventory

Run `npm run exam:readiness` from the repository root. This read-only command lists IDs, versions, publication status, current assembler slots, human-review metadata, objective answer counts, reading-text length and recorded listening attestations. Writing tasks are listed separately as prototypes.

- Reading ranges are the project's training targets from EXAM_READINESS_PLAN.md (L1 500–600, L2 300–400, L3 230–270, L4 350–400). Counts exclude passage titles, unused sentence-bank entries and answer-option lists; gaps are filled with the canonical key. These are advisory counts, not a Harno certification.
- Published means the current application's eligibility status, not proof of linguistic review. Drafts and rejected material are counted separately and do not enter the published totals.
- Human review and listening fields describe recorded metadata only. The command does not verify a human's actual work or listen to the MP3. Run `npm run validate:data` to check files and hashes separately.
- Listening slot rules mirror the existing assembler; a script or recording with a different training format is not automatically suitable for a complete exam.
- The report does not publish exercises, change selection, score writing, or certify exam readiness. Use the per-slot counts to identify shortages before deciding on releases.

The output is JSON so that reviewers can compare reports across commits. Save the commit SHA alongside any exported report. No report is persisted automatically.
