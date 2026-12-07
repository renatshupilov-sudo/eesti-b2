# LINT-001: option quality

`npm run validate:data` checks every exercise, including drafts. Errors block validation; warnings are printed separately and do not block build.

- Dropdown capitalization: beginning of text or after . ! ? (ignoring whitespace) requires uppercase initial letters; elsewhere lowercase. Semicolons, colons and commas are not sentence boundaries. Uncased initial characters are ignored. This is a deliberately mechanical rule, not a full Estonian sentence parser; proper names, abbreviations, quotation conventions and complete-sentence options may need future explicit handling.
- Duplicate option text in dropdown or multiple-choice is an error after NFC, whitespace and case normalization; MC duplicate IDs remain an error.
- Identical distractor text in more than two distinct gaps/questions of one exercise is a warning. Correct options do not count.
- MC strictly longest correct option in at least half the questions is a warning. Length is normalized Unicode code-point count, including internal spaces and punctuation; ties do not count.

Data correction: `des-mata-maks-b2.json` g10–g12 (version 2): lowercased initial letters of all four options and accepted answers after the colon, following the requested mechanical rule; meaning and keys unchanged. Full-sentence option capitalization after a colon is normally legitimate Estonian; this normalization is for consistency with the specified lint rule, not a linguistic correction.

These checks do not prove that a distractor is semantically incorrect or that content meets B2 level. Human review remains necessary.
