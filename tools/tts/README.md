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

- Model: Piper voice `et_EE-news-medium` (rhasspy/piper-voices, rev 0e65c26a);
  the Hugging Face repository is tagged **MIT**.
- Training data (model card): Speech Corpus of Estonian News Sentences
  (University of Tartu, META-SHARE, "CC-BY", Available – Unrestricted Use);
  fine-tuned from the English hifi_tts_92 base model = Hi-Fi TTS dataset
  (OpenSLR 109, reader 92, CC BY 4.0, https://www.openslr.org/109/).
- Generated audio: no extra licence terms found; we credit model and both
  corpora in the footer anyway (checked 2026-12-06).
Attribution is shown in the site footer. The model itself is not in the repo.

# Listening practice with machine voices (`synthAudio`)

For `skill: kuulamine`, instead of an ERR recording. Practice only: the player
says so, and the transcript opens only after checking.

```json
"synthAudio": {
  "file": "audio/kuulamine/<id>.mp3",
  "engine": "piper",
  "model": "et_EE-news-medium",
  "voices": { "A": "Vesta", "B": "Albert" },
  "speakerNames": { "A": "Saatejuht", "B": "Külaline" },
  "script": [ { "speaker": "A", "text": "…" }, { "speaker": "B", "text": "…" } ],
  "speed": 0.95,
  "scriptSha256": "<from npm run validate:data / narration:queue>"
}
```

- Voices: Albert, Kalev (male), Mari, Vesta (female). Speaker ids are one capital letter.
- Write numbers, dates and times as usual ("14. jaanuaril kell 9.15"): the local normaliser reads them out.
- Script authors (ChatGPT) leave `generatedAt`/`listenedBy` out and keep `review.status: "draft"`;
  Claude generates the MP3 on the owner's PC (`npm run narration:queue` → `dialogue-queue.json`),
  a person listens, then `generatedAt`, `listenedBy`, `listenedAt` are set and the status can rise.
- Script source: original, or adapted from a text whose licence allows it (e.g. CC BY-SA with
  attribution in `source`/`license`). Never Harno sample tests, ERR or textbook texts.
- Harno B2 listening formats to practise: short clips MC3, radio interview MC3, gaps of 1–2 words,
  õige/vale.

# Binding audio, settings and listening (both `narration` and `synthAudio`)

- `audioSha256`: SHA-256 of the MP3 in `public/`; `validate:data` fails if the file differs.
- `configSha256`: SHA-256 of `narrationConfigText()` / `dialogueConfigText()` (engine, model,
  voice(s), speed, text/script hash). Changing any of them without regenerating fails validation.
- `listenedAudioSha256`: the file the listener heard; must equal `audioSha256`, so a regenerated
  recording loses its "listened" status until someone listens again.
- Apply new recordings with `npm run narration:apply -- <dir>`. `<dir>` holds the MP3s and the
  generation record `manifest.json`:
  `{ "<id>": { "engine": "piper", "model": "…", "speed": 0.95, "voice": "Vesta", "textSha256": "…", "audioSha256": "…" } }`
  (listening: `"voices": {"A": "…"}` and `"scriptSha256"` instead of voice/textSha256).
  Nothing is copied if an MP3 differs from its `audioSha256` or the manifest settings differ from
  the exercise's current settings. A recording whose bytes or settings changed loses its listened
  fields. After a person has listened to exactly those files:
  `npm run narration:apply -- <dir> --listened-by "Name" --listened-at YYYY-MM-DD`.
