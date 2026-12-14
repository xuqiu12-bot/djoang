"""Synthesize the looping acoustic-style instrumental 冬夜小巡游."""

from pathlib import Path
import sys
import wave

import numpy as np


RATE = 44100
BEAT = 60 / 116
BAR = 4 * BEAT
CHORDS = [
    (53, 57, 60, 64), (50, 57, 60, 65), (46, 53, 57, 62), (48, 55, 58, 64),
    (53, 57, 60, 65), (45, 52, 55, 60), (46, 53, 57, 62), (48, 55, 60, 64),
    (46, 53, 57, 62), (48, 55, 58, 64), (45, 52, 55, 60), (50, 57, 60, 65),
    (46, 53, 57, 62), (43, 50, 53, 58), (48, 55, 58, 64), (53, 57, 60, 65),
]
MELODY = [
    (69, 72, 74, 72), (69, 65, 67, 69), (70, 72, 74, 77), (76, 74, 72, 67),
    (69, 72, 77, 76), (72, 74, 76, 72), (74, 77, 79, 77), (76, 72, 67, 72),
    (77, 79, 81, 82), (79, 76, 74, 72), (76, 72, 69, 72), (77, 76, 74, 69),
    (74, 77, 79, 77), (74, 70, 67, 70), (72, 76, 79, 76), (77, 72, 69, 65),
]
FRAMES = round(len(CHORDS) * BAR * RATE)
TRACK = np.zeros((FRAMES, 2), dtype=np.float32)


def duration(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def add(at, signal, gain, pan):
    start = round(at * RATE) % FRAMES
    stereo = np.array([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)])
    sound = signal[:, None] * gain * stereo
    end = min(len(signal), FRAMES - start)
    TRACK[start:start + end] += sound[:end]
    TRACK[:len(signal) - end] += sound[end:]


def pluck(note, at, gain, pan, bass=False):
    t = duration(.47 if bass else .57)
    phase = 2 * np.pi * 440 * 2 ** ((note - 69) / 12) * t
    partials = (.86, .28, .10, .05) if bass else (.66, .36, .19, .105, .062, .045)
    voice = sum(amplitude * np.sin(phase * harmonic * (1 + .00023 * harmonic)) * np.exp(-t * (.82 * harmonic))
                for harmonic, amplitude in enumerate(partials, start=1))
    envelope = (1 - np.exp(-t * 215)) * np.exp(-t * (5.1 if bass else 7.4))
    envelope *= np.maximum(0, 1 - (t / t[-1]) ** 4)
    add(at, voice * envelope, gain, pan)


def drum(at, gain, kick):
    t = duration(.23 if kick else .10)
    if kick:
        wave = np.sin(2 * np.pi * (52 * t + 1.7 * (1 - np.exp(-40 * t)))) * np.exp(-20 * t)
    else:
        wave = (np.sin(2 * np.pi * 243 * t) + .37 * np.sin(2 * np.pi * 434 * t)) * np.exp(-49 * t)
    add(at, wave * (1 - np.exp(-650 * t)), gain, 0 if kick else -.15)


for bar, chord in enumerate(CHORDS):
    start = bar * BAR
    for beat, midi in [(0, chord[0] - 12), (1.52, chord[1] - 12), (2.49, chord[0] - 12), (3.49, chord[2] - 12)]:
        pluck(midi, start + beat * BEAT, .24 if beat == 0 else .16, 0, bass=True)
    for beat in (.51, 1.51, 2.52, 3.52):
        for string, midi in enumerate(chord[1:]):
            pluck(midi + (12 if string < 2 else 0), start + beat * BEAT + string * .011, .079, -.58 + string * .34)
    for beat in (0, 2.49):
        drum(start + beat * BEAT, .17, True)
    for beat in (1, 3):
        drum(start + beat * BEAT, .10, False)
    for beat, midi in zip((.03, .78, 1.74, 2.79) if bar % 2 == 0 else (.06, 1.04, 1.78, 3.03), MELODY[bar]):
        at = start + beat * BEAT
        pluck(midi, at, .21, .24)
        pluck(midi + (7 if bar % 4 == 0 else -12), at + .024, .048, -.27)

TRACK *= .87 / np.max(np.abs(TRACK))
with wave.open(str(Path(sys.argv[1])), 'wb') as wav:
    wav.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
    wav.writeframes((TRACK * 32767).astype('<i2').tobytes())
