"""Render and encode the six original opening cues. Requires NumPy and FFmpeg."""

from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import wave

import numpy as np


RATE = 32000
OUTPUT = Path(__file__).resolve().with_name('audio')
SCORES = {
    'opening': (9.77, [(0, 62), (.048, 74), (.36, 66), (.74, 69), (1.06, 74), (1.36, 71),
                       (1.62, 69), (1.92, 66), (2.23, 67), (2.40, 62), (2.48, 69),
                       (2.54, 74), (2.62, 78), (2.97, 81), (3.18, 78), (3.64, 76),
                       (3.93, 72), (4.27, 74), (4.71, 76), (5.16, 76), (5.37, 52),
                       (5.72, 67), (6.21, 72), (6.62, 76), (6.93, 79), (7.28, 81),
                       (7.74, 60), (7.79, 72), (7.85, 76), (7.92, 79), (8.26, 84),
                       (8.52, 88), (8.86, 84), (9.15, 91)]),
    'pine': (3.29, [(.05, 57), (.33, 65), (.66, 69), (.97, 72), (1.49, 76), (1.76, 72), (2.44, 77)]),
    'rose': (3.47, [(.05, 65), (.20, 69), (.42, 72), (.63, 77), (.91, 81), (1.43, 77), (1.73, 72), (2.41, 81)]),
    'ice': (4.22, [(.08, 62), (.39, 69), (.66, 74), (.99, 81), (1.31, 76), (1.55, 84), (1.91, 77),
                   (2.16, 74), (2.64, 69), (2.94, 76), (3.44, 81)]),
    'gold': (3.46, [(.05, 58), (.29, 65), (.57, 70), (.85, 74), (1.39, 77), (1.82, 74), (2.46, 82)]),
    'violet': (3.67, [(.09, 57), (.34, 67), (.65, 72), (.92, 76), (1.23, 79), (1.71, 76), (2.36, 81), (2.72, 84)]),
}


def render(duration, score, overture=False):
    track = np.zeros((round(duration * RATE), 2))

    def add(at, sound, pan):
        start = round(at * RATE)
        count = min(len(sound), len(track) - start)
        stereo = np.array([1 - pan, 1 + pan]) * .62
        track[start:start + count] += sound[:count, None] * stereo

    def mallet(at, note, decay, strength, pan):
        t = np.arange(round(decay * RATE)) / RATE
        hz = 440 * 2 ** ((note - 69) / 12)
        phase = 2 * np.pi * hz * t
        core = .81 * np.sin(phase) + .21 * np.sin(phase * 1.998) * np.exp(-7 * t)
        core += .19 * np.sin(phase * 3.985) * np.exp(-21 * t)
        shaped = core * (1 - np.exp(-220 * t)) * np.exp(-6.4 * t) * strength
        add(at, shaped, pan)
        add(at + .106, shaped * .15, -pan)

    for i, (at, note) in enumerate(score):
        pan = (-.47, .47, -.19, .25, 0)[i % 5]
        mallet(at, note, .73, .57 if i in (0, len(score) - 1) else .42, pan)

    if overture:
        def pulse(at, strength, first_pitch, pan):
            t = np.arange(round(.42 * RATE)) / RATE
            phase = 2 * np.pi * (54 * t + (first_pitch - 54) * (1 - np.exp(-27 * t)) / 27)
            wave = np.sin(phase) + .25 * np.sin(phase * 1.98) * np.exp(-13 * t)
            add(at, wave * (1 - np.exp(-235 * t)) * np.exp(-12 * t) * strength, pan)

        pulse(2.47, .67, 111, 0)
        pulse(5.25, .26, 85, -.22)
        pulse(5.92, .33, 96, .22)
        pulse(7.16, .36, 92, 0)
        pulse(7.74, .75, 132, -.18)
        pulse(7.96, .56, 111, .26)
        pulse(8.54, .28, 104, .32)

    track[-round(RATE * .18):] *= np.linspace(1, 0, round(RATE * .18))[:, None]
    track *= .88 / np.max(np.abs(track))
    return (track * 32767).astype('<i2')


if __name__ == '__main__':
    OUTPUT.mkdir(exist_ok=True)
    with TemporaryDirectory() as scratch:
        wav = Path(scratch) / 'cue.wav'
        for name in sys.argv[1:] or SCORES:
            duration, score = SCORES[name]
            track = render(duration, score, overture=name == 'opening')
            with wave.open(str(wav), 'wb') as stream:
                stream.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
                stream.writeframes(track.tobytes())
            subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav),
                            '-c:a', 'libmp3lame', '-b:a', '80k', str(OUTPUT / f'{name}.mp3')], check=True)
