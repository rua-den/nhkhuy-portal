#!/usr/bin/env python3
"""Synthesize five Vietnamese cues locally with user-supplied Piper voices."""
import argparse
import json
import wave
from pathlib import Path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("plan", type=Path)
    parser.add_argument("--voice-a", type=Path, required=True)
    parser.add_argument("--voice-b", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    plan = json.loads(args.plan.read_text(encoding="utf-8-sig"))
    lines = plan.get("lines")
    if not isinstance(lines, list) or len(lines) != 5 or any(
        not isinstance(line, str) or not line.strip() or len(line) > 96 for line in lines
    ):
        parser.error("Kịch bản cần 5 dòng thoại, mỗi dòng từ 1 đến 96 ký tự.")
    from piper import PiperVoice, SynthesisConfig
    main_voice = PiperVoice.load(str(args.voice_a))
    secondary = PiperVoice.load(str(args.voice_b)) if args.voice_b else main_voice
    roles = ([1, 0, 1, 0, 1] if plan.get("visualStyle") == "photo-album"
             else [0, 1, 0, 0, 1] if plan.get("scenePack") else [0, 1, 0, 1, 0])
    args.out.mkdir(parents=True, exist_ok=True)
    targets = [args.out / f"{i:02d}.wav" for i in range(1, 6)]
    if any(target.exists() for target in targets):
        parser.error("Chọn thư mục mới để không ghi đè tệp thoại đã có.")
    for role, target, line in zip(roles, targets, lines):
        voice = secondary if role else main_voice
        with wave.open(str(target), "wb") as dst:
            voice.synthesize_wav(line, dst, syn_config=SynthesisConfig(length_scale=.84))
        print(target)

if __name__ == "__main__":
    main()
