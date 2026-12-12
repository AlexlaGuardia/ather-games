#!/usr/bin/env python3
"""M560 s4: level the spirit-emote SFX takes to one loudness for Magi chat.

The ElevenLabs takes (M561 s1/s1b) came out between -3 and -15 LUFS integrated, so sad/wow
shouted over the rest. This writes a levelled copy of EVERY take to sfx/level/<take>.mp3
(the originals stay untouched), so dropping Alex's later pick into EMOTE_SOUND
(src/app/magii/lib/table-chat.ts) is a one-line change with the file already there.

Gain only (every take is louder than the target, so nothing is boosted into clipping).

  python3 tools/art/magii/m560_level_sfx.py          # write + verify
  python3 tools/art/magii/m560_level_sfx.py --check  # verify only (exit 1 if any copy is off target)
"""
import pathlib, re, subprocess, sys

SFX = pathlib.Path(__file__).resolve().parents[3] / 'public/open/spirits/emotes/sfx'
OUT = SFX / 'level'
TARGET = -16.0  # LUFS integrated
TOL = 0.7


def lufs(p: pathlib.Path) -> float:
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(p), '-af', 'ebur128', '-f', 'null', '-'],
                       capture_output=True, text=True)
    m = re.findall(r'^\s+I:\s+(-?[\d.]+) LUFS', r.stderr, re.M)
    if not m:
        raise SystemExit(f'no loudness for {p}')
    return float(m[-1])


def main() -> int:
    check_only = '--check' in sys.argv
    OUT.mkdir(exist_ok=True)
    bad = 0
    for src in sorted(SFX.glob('*.mp3')):
        dst = OUT / src.name
        before = lufs(src)
        if not check_only:
            gain = TARGET - before
            subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(src),
                            '-af', f'volume={gain:.2f}dB', '-ar', '44100', '-ac', '2', '-b:a', '128k', str(dst)], check=True)
        after = lufs(dst) if dst.exists() else float('nan')
        ok = abs(after - TARGET) <= TOL
        bad += not ok
        print(f"{'ok ' if ok else 'BAD'} {src.name:14} {before:6.1f} -> {after:6.1f} LUFS")
    print('all levelled' if not bad else f'{bad} off target')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
