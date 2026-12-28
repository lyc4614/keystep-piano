"""Rebuild KeyStep's compact stereo bank from the CC BY 3.0 Salamander Grand Piano.
Optional maintainer tool. Requires Python, numpy, soundfile, imageio-ffmpeg and curl.
The normal site build always uses the checked-in MP3s and needs no audio tools.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "node_modules/.cache/salamander"
DEST = ROOT / "public/grand"
REV = "3382bf9496bba2486f5ab0de55a264d1dfc38404"
BASE = f"https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/{REV}/"
LAYERS = [4, 10, 15]
NAMES = {0: 'C', 3: 'D#', 6: 'F#', 9: 'A'}


def bank():
    for layer in [10,4,15]:
        for midi in sorted(range(21,109,3), key=lambda n:abs(n-60)):
            stem = f"{NAMES[midi % 12]}{midi // 12 - 1}"
            yield (f"{stem}v{layer}", midi, layer)
    for midi in range(24, 97, 6):
        yield (f"rel{midi - 20}", midi, 0)


def fetch(path):
    output = CACHE / Path(path).name
    if output.exists() and output.stat().st_size > 0:
        return
    partial = output.with_suffix('.part')
    subprocess.run(['curl', '-fsSL', '--retry','5','--retry-all-errors','--connect-timeout','18', '--max-time','160',
                    BASE+quote(path), '-o',str(partial)], check=True)
    if output.suffix == '.flac':
        with partial.open('rb') as f:
            if f.read(4) != b'fLaC':
                raise ValueError(path)
    partial.replace(output)
    print(output.name, flush=True)


if __name__ == "__main__" and '--fetch' in sys.argv:
    CACHE.mkdir(exist_ok=True, parents=True)
    paths = ['LICENSE', 'Data/hammer.txt', 'Data/notes.txt', 'Data/region.txt', 'Data/tune_ret.txt']
    paths += [f'Samples/{name}.flac' for name, _, _ in bank()]
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch, paths))


def encode(spec):
    import numpy as np
    import soundfile as sf
    import imageio_ffmpeg
    stem, midi, layer = spec
    original = CACHE / (stem+'.flac')
    # Leave a few ms of the felt transient. Preserve the microphone stereo
    # image, but balance layers before applying dynamics in the player.
    source, rate = sf.read(original, dtype='float32', always_2d=True)
    peak = np.max(np.abs(source))
    attack = np.argmax(np.max(np.abs(source), axis=1) > peak * .034)
    start = max(0, attack-int(rate*.004)) if layer else 0
    duration = float(np.interp(midi,[21,45,60,81,108],[10,9,8,5,3])) if layer else .42
    data = source[start:start+int(rate * duration)]
    length = len(data)
    assert data.shape[1] == 2 and length > rate * .08 and peak > 1e-5
    rms = np.sqrt(np.mean(data[:rate//4]**2))
    target = float(np.interp(midi,[21,48,69,88,108],[.125,.115,.105,.072,.042]))
    data *= min(.80/peak, target/rms) if layer else .32/peak
    fade = min(length//3, int(rate*(1.45 if layer else .06)))
    data[-fade:] *= np.cos(np.linspace(0, np.pi/2, fade))[:,None] ** 2
    data[:36] *= np.linspace(0,1,36)[:,None]
    output = DEST / f'{midi}-{layer}.mp3'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel','error', '-y',
        '-f','f32le','-ar',str(rate),'-ac','2','-i','pipe:0',
        '-ar','32000','-ac','2','-codec:a','libmp3lame','-q:a','4',
        '-map_metadata','-1',str(output)],input=data.tobytes(), check=True)
    return output.stat().st_size


if __name__ == '__main__' and '--encode' in sys.argv:
    import shutil
    DEST.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(CACHE / 'LICENSE',DEST / 'LICENSE.txt')
    with ThreadPoolExecutor(3) as pool:
        sizes = list(pool.map(encode,bank()))
    print(len(sizes),'stereo recordings,',sum(sizes),'bytes')
