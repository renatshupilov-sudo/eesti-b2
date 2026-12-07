# LINT-001 / LINT-002 / LINT-003: option quality

`npm run validate:data` checks every exercise, including drafts. Errors block validation; warnings are printed separately and do not block build.

- Dropdown capitalization: beginning of text or after . ! ? (ignoring whitespace) requires uppercase initial letters; elsewhere lowercase. Semicolons, colons and commas are not sentence boundaries. Uncased initial characters are ignored. This is a deliberately mechanical rule, not a full Estonian sentence parser; proper names, abbreviations, quotation conventions and complete-sentence options may need future explicit handling.
- Duplicate option text in dropdown or multiple-choice is an error after NFC, whitespace and case normalization; MC duplicate IDs remain an error.
- Identical distractor text in more than two distinct gaps/questions of one exercise is a warning. Correct options do not count.
- MC strictly longest correct option in at least half the questions is a warning. Length is normalized Unicode code-point count, including internal spaces and punctuation; ties do not count.

- LINT-002: MC strictly shortest correct option in at least half the questions is a warning, using the same normalized Unicode length and excluding ties. Applies to every set, including validated content; legacy warnings are review debt, not permission to edit validated files.

- LINT-003: MC warning if more than two distractors contain an absolute marker and the proportion of marked distractors exceeds that of marked keys. Count each option once; match whole Unicode words case-insensitively after normalization, including the phrase `mitte kunagi` and explicitly listed inflections. This is a test-wise cue heuristic, not a ban on legitimate absolute wording.

Data correction: `des-mata-maks-b2.json` g10–g12 (version 2): lowercased initial letters of all four options and accepted answers after the colon, following the requested mechanical rule; meaning and keys unchanged. Full-sentence option capitalization after a colon is normally legitimate Estonian; this normalization is for consistency with the specified lint rule, not a linguistic correction.

These checks do not prove that a distractor is semantically incorrect or that content meets B2 level. Human review remains necessary.

## Deferred warnings — human review required

Baseline c1ac460 (7 December 2026), measured with the LINT-001 normalized length rule. The following validated content is deliberately unchanged:

| Exercise ID | Warning |
|---|---|
| raamatukogu-kui-elutuba-pikk-artikkel | 6/7 correct options strictly longest |
| kaugtoo-plussid-ja-miinused | 3/5 |
| b2-intervjuu-paranduskohvik | 3/5 |
| b2-intervjuu-taiskasvanuteope | 4/5 |
| b2-luhitekstid-igapaevaelu | 3/5 |

These sets require human review before wording changes. In addition, the draft `b2-luhitekstid-reisimine` (4/5) is deferred because this polish is scoped to the four named non-listening drafts. No scripts or recordings changed.

## LINT-003 baseline (5c4809a)

Full static scan of 64 exercise JSON files using the new predicate identified four sets. Draft corrections are included in this PR; validated sets remain untouched.

| Exercise ID | Status | Marked distractors / total | Marked keys / total | Disposition |
|---|---|---:|---:|---|
| b2-intervjuu-taiskasvanuteope | validated | 5/10 | 0/5 | Deferred for human review |
| kaugtoo-plussid-ja-miinused | validated | 4/15 | 0/5 | Deferred for human review |
| b2-luhitekstid-toopaev | draft | 3/10 | 0/5 | Fixed in v2 (0/10) |
| linnamura-ja-helikeskkond-pikk-artikkel | draft | 4/14 | 0/7 | Fixed in v3 (0/14) |
