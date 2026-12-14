"""Bundle the project as a single offline HTML file."""

from base64 import b64encode
from pathlib import Path
import re
import json


root = Path(__file__).resolve().parent


def data_uri(file, mime):
    payload = b64encode((root / file).read_bytes()).decode('ascii')
    return f'data:{mime};base64,{payload}'


def read(file):
    return (root / file).read_text(encoding='utf-8')


vision = read('vendor/vision/vision_bundle.mjs')
exports = re.search(r'export\{([^}]+)\};', vision)
hand_export = re.search(r'\b(\w+) as HandLandmarker\b', exports[1])[1]
vision = vision[:exports.start()] + f'\nreturn {hand_export};\n'
wasm_loader = read('vendor/vision/vision_wasm_nosimd_internal.js')
runtime = ('window.winterVision = { HandLandmarker: (() => {\n' + vision +
           '})(), wasmFactory: (() => {\n' + wasm_loader + '\nreturn ModuleFactory;\n})() };\n')
(root / 'vendor/vision-runtime.js').write_text(runtime, encoding='utf-8')

# Single-page hosts inline script tags but may discard .task and .wasm files.
models = {name: b64encode((root / 'vendor' / 'vision' / name).read_bytes()).decode('ascii')
          for name in ['vision_wasm_nosimd_internal.wasm', 'hand_landmarker.task']}
(root / 'gesture-assets.js').write_text(
    'window.winterGestureAssets = ' + json.dumps(models, indent=2) + ';\n', encoding='ascii')

page = read('index.html')
style = read('style.css').replace('fonts/InstrumentSerif-Italic.ttf',
                                  data_uri('fonts/InstrumentSerif-Italic.ttf', 'font/ttf'))
style = style.replace('fonts/LongCang-Regular.ttf', data_uri('fonts/LongCang-Regular.ttf', 'font/ttf'))
page = page.replace('<link rel="stylesheet" href="style.css">', f'<style>\n{style}\n</style>')
page = page.replace('src="music.mp3"', f'src="{data_uri("music.mp3", "audio/mpeg")}"')
page = re.sub(r'"(audio/[a-z]+\.mp3)"', lambda match: '"' + data_uri(match[1], 'audio/mpeg') + '"', page)
paths = re.findall(r'<script defer src="([^"]+)"></script>', page)
page = re.sub(r'\n\s*<script defer src="[^"]+"></script>', '', page)
scripts = '\n'.join('<script>\n' + re.sub(r'</script', r'<\\/script', read(path), flags=re.I) + '\n</script>' for path in paths)
page = page.replace('</body>', scripts + '\n</body>')

licenses = '\n\n'.join(read(path) for path in
                        ['vendor/LICENSE-three.txt', 'fonts/OFL.txt', 'fonts/LongCang-OFL.txt', 'vendor/vision/LICENSE.txt'])
page += '\n<!-- Included asset licenses\n' + licenses.replace('--', '–') + '\n-->\n'
output = root / 'christmas-2026.html'
output.write_text(page, encoding='utf-8')
print(f'{output.name}: {output.stat().st_size:,} bytes')
