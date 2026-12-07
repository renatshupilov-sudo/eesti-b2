# STAT-002: slot-level grammar attribution
Optional grammar arrays on items and answer slots override rather than merge: slot > item > exercise; [] explicitly means no grammar tag. All tags must exist in the taxonomy; duplicates are rejected. Multi-tag slots contribute once to each tagged topic, never more than once to overall totals.

New attempts snapshot per-topic counts, including unanswered and unverified. First-attempt archive retains these counts. Single-tag legacy attempts can be attributed exactly; mixed legacy aggregates cannot, so remain in overall/skill/weekly/history but are excluded from topic percentages and trends. Existing mistakes and delayed schedules are preserved as recorded, not retrospectively guessed. Reassessment updates a mistake's tag. V3 migration retains valid v1/v2 data.

All six questions in tegusonade-rektsioon explicitly test government (choice of required case, not independently forming a case), so only rektsioon is assigned; no artificial kaanded label. In tais-ja-osasihitis each item tests total vs partial object and legitimately belongs to both the specific and parent object categories, so both remain explicit. Metadata changes do not change answer keys or content versions.

TRAIN-002 schedules only topics of incorrect slots, advances the requested topic when all its slots are correct, and selects exercises that actually contain the topic. Other incorrect slots can start their own schedule. Legacy schedules retain their original attribution until new evidence arrives.
