# TTS voice test (not part of the site)

Local, free test of the 8 candidate voices picked by ChatGPT (Issue #3, 2026-12-06):
- ET: tartuNLP `fastpitch-est` speakers albert, indrek, kylli, mari;
- RU: Silero speakers aidar, eugene, baya, kseniya (`v5_6_ru`, fallback `v5_ru`, recorded in the manifest).

Output: `out/et_*.wav`, `out/ru_*.wav`, `out/manifest.json` (model, licence, sample rate, length, SHA-256).

## Run
```
cd tools/tts-test
python -m venv .venv && . .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python run_tts_test.py --out out
```
Needs internet: Silero downloads its model from models.silero.ai on first run; Estonian uses api.tartunlp.ai.
The cloud environment of this project cannot reach either host, so the test has to run on a personal computer.

## Rules
- `out/` is in `.gitignore`. Do not commit or publish the audio or model weights until distribution rights are checked.
- Licences: Silero — CC BY-NC family (check the LICENSE of the pinned release); tartuNLP — CC BY-NC-SA 4.0 plus terms of use (no commercial, political or military use; cite Rätsep, Lellep, Fishel 2022).
- Estonian here uses TartuNLP's own free public API, not local weights. The fully local route is the official
  [text-to-speech-worker](https://github.com/TartuNLP/text-to-speech-worker) with gated Hugging Face access
  (the owner accepts the model terms with their own account); it needs RabbitMQ and is a separate step.
- Samples are for an independent listening review only; no production integration until approved.
