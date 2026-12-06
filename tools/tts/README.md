# Reading narration (synthetic TTS)

Reading passages can have a machine-voice narration (`narration` in the
exercise JSON, MP3 in `public/audio/lugemine/<id>.mp3`). It is a learning aid,
not exam audio: the player always says so.

Rules (enforced by `npm run validate:data`):

- only `skill: lugemine` and only types whose passage gives no answers away
  (`multiple-choice`, `true-false`, `paragraph-match`; never cloze or
  paragraph order);
- `textSha256` = SHA-256 of `narrationText()` (title + paragraphs). If a
  passage is edited, validation fails until the audio is regenerated;
- `listenedBy`/`listenedAt` only after a person has listened to the whole file
  and compared it with the text. Never fill them in otherwise.

## Regenerating

1. `npm run narration:queue` → `tools/tts/narration-queue.json` (id, file,
   exact text, hash).
2. Generate locally (free, offline) with Piper `et_EE-news-medium`, voice
   Vesta (speaker id 3), the project's number normaliser on, MP3 mono.
   The local script lives on the owner's PC (`scripts/tts.py`), not in the repo.
3. Copy the MP3s to `public/audio/lugemine/` and set `narration` in each
   exercise (`model`, `voice`, `textSha256` from the queue, `generatedAt`).

## Licence / attribution

Piper voice `et_EE-news-medium` (rhasspy/piper-voices, rev 0e65c26a), trained
on the Speech Corpus of Estonian News Sentences (University of Tartu,
META-SHARE, CC BY) and fine-tuned from Hi-Fi TTS reader 92 (CC BY 4.0).
Attribution is shown in the site footer. The model itself is not in the repo.
