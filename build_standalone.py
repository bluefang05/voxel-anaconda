"""Rebuild the double-click edition from the editable web sources."""
from pathlib import Path
import base64
import html
import zipfile

root = Path(__file__).resolve().parent
web = root / 'web'
engine = (web / 'engine/index.html').read_text(encoding='utf-8')
engine = engine.replace('<script src="voxel-gl.js"></script>', '<script>' + (web / 'engine/voxel-gl.js').read_text(encoding='utf-8-sig') + '</script>')
for folder in ('music', 'sfx'):
    for resource in (web / folder).glob('*'):
        if resource.suffix not in ('.mp3', '.wav'): continue
        mime = 'audio/wav' if resource.suffix == '.wav' else 'audio/mpeg'
        data = 'data:' + mime + ';base64,' + base64.b64encode(resource.read_bytes()).decode()
        engine = engine.replace("assetUrl('../" + folder + '/' + resource.name + "')", repr(data))
page = (web / 'index.html').read_text(encoding='utf-8')
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>' + (web / 'style.css').read_text(encoding='utf-8') + '</style>')
page = page.replace('src="engine/index.html"', 'srcdoc="' + html.escape(engine, quote=True) + '"')
page = page.replace('<script src="app.js"></script>', '<script>' + (web / 'app.js').read_text(encoding='utf-8') + '</script>')
(root / 'JUGAR.html').write_text(page, encoding='utf-8')
(root / 'artifacts').mkdir(exist_ok=True)
with zipfile.ZipFile(root / 'artifacts/voxel-anaconda-pc-web-0.5.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for resource in web.rglob('*'):
        if resource.is_file():
            archive.write(resource, resource.relative_to(web))
print('Updated JUGAR.html and browser ZIP')
