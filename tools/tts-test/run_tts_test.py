#!/usr/bin/env python3
"""
Eesti B2 — TTS voice test runner (local, free, no API keys).

Generates 4 Estonian and 4 Russian WAV samples of one fixed sentence per
language, for an independent listening review. Writes a manifest with the
model/revision, licence and SHA-256 of every file.

NOT for production: do not commit or publish the generated audio or any
model weights until distribution rights are checked (see README.md).

Usage:
    python run_tts_test.py --out ./out            # both languages
    python run_tts_test.py --out ./out --only ru  # Russian only
    python run_tts_test.py --out ./out --only et  # Estonian only
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import sys
import urllib.request
import wave
from pathlib import Path

ET_TEXT = ("Õppimine nõuab järjepidevust. Neljapäeval kell üheksa toimub raamatukogus "
           "tasuta eesti keele vestlusring. Kas soovid osaleda?")
RU_TEXT = ("Изучение языка требует регулярной практики. В четверг в девять часов "
           "в библиотеке состоится бесплатная встреча. Хотите принять участие?")

# tartuNLP/fastpitch-est speaker ids (model card, checked 2026-12-06): albert=1, indrek=2, kylli=4, mari=6
ET_SPEAKERS = [("albert", "M"), ("indrek", "M"), ("kylli", "F"), ("mari", "F")]
RU_SPEAKERS = [("aidar", "M"), ("eugene", "M"), ("baya", "F"), ("kseniya", "F")]

RU_MODELS = ["v5_6_ru", "v5_ru"]  # preferred first; a fallback is recorded in the manifest
RU_SAMPLE_RATE = 24000

TARTUNLP_API = "https://api.tartunlp.ai/text-to-speech/v2"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def wav_info(path: Path) -> dict:
    with wave.open(str(path), "rb") as w:
        return {"sample_rate": w.getframerate(), "seconds": round(w.getnframes() / w.getframerate(), 2)}


def write_wav_int16(path: Path, samples, sample_rate: int) -> None:
    import numpy as np  # installed with torch
    pcm = (np.clip(samples, -1.0, 1.0) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm.tobytes())


def run_ru(out: Path) -> list[dict]:
    import torch  # noqa: F401  (silero needs it)
    from silero import silero_tts

    model, used, errors = None, None, []
    for model_id in RU_MODELS:
        try:
            model, _ = silero_tts(language="ru", speaker=model_id)
            used = model_id
            break
        except Exception as e:  # unknown id in this package version, download error, ...
            errors.append(f"{model_id}: {e}")
    if model is None:
        raise RuntimeError("No Silero Russian model could be loaded: " + "; ".join(errors))

    rows = []
    for name, sex in RU_SPEAKERS:
        audio = model.apply_tts(text=RU_TEXT, speaker=name, sample_rate=RU_SAMPLE_RATE)
        path = out / f"ru_{name}.wav"
        write_wav_int16(path, audio.numpy(), RU_SAMPLE_RATE)
        rows.append({
            "file": path.name, "lang": "ru", "speaker": name, "sex": sex,
            "engine": "silero (pip)", "model": used,
            "fallback": used != RU_MODELS[0], "fallback_reason": errors or None,
            "licence": "Silero models: see https://github.com/snakers4/silero-models/blob/master/LICENSE (CC BY-NC family, check the pinned release)",
            **wav_info(path), "sha256": sha256(path),
        })
    return rows


def run_et(out: Path) -> list[dict]:
    """Uses TartuNLP's own free public API (no key). Not local: see README for the local worker route."""
    rows = []
    for name, sex in ET_SPEAKERS:
        body = json.dumps({"text": ET_TEXT, "speaker": name, "speed": 1}).encode("utf-8")
        req = urllib.request.Request(TARTUNLP_API, data=body, method="POST",
                                     headers={"Content-Type": "application/json", "Accept": "audio/wav",
                                              "User-Agent": "eesti-b2-tts-test"})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
        path = out / f"et_{name}.wav"
        path.write_bytes(data)
        rows.append({
            "file": path.name, "lang": "et", "speaker": name, "sex": sex,
            "engine": "TartuNLP public API", "endpoint": TARTUNLP_API,
            "model": "as served by the API (model card: tartuNLP/fastpitch-est)",
            "licence": "CC BY-NC-SA 4.0 + TartuNLP terms of use (no commercial, political or military use)",
            **wav_info(path), "sha256": sha256(path),
        })
    return rows


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=Path("out"))
    ap.add_argument("--only", choices=["et", "ru"])
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    rows, failures = [], []
    for lang, fn in (("et", run_et), ("ru", run_ru)):
        if args.only and args.only != lang:
            continue
        try:
            rows += fn(args.out)
        except Exception as e:
            failures.append({"lang": lang, "error": repr(e)})
            print(f"[{lang}] FAILED: {e}", file=sys.stderr)

    manifest = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "python": sys.version.split()[0],
        "texts": {"et": ET_TEXT, "ru": RU_TEXT},
        "files": rows,
        "failures": failures,
        "note": "Test samples for listening review only. Do not publish audio or weights before rights are checked.",
    }
    (args.out / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    for r in rows:
        print(f"{r['file']:<18} {r['sample_rate']} Hz {r['seconds']:>5}s  {r['sha256'][:12]}")
    print(f"manifest: {args.out / 'manifest.json'}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
