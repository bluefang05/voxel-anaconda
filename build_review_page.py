"""Build the self-contained bilingual playable pitch using a real gameplay screenshot."""
import base64
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent
def encoded(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')

template = (root / 'presentation.html').read_text(encoding='utf-8')
image = root.parent / 'capturas' / '1440x960-contrapeso.png'
page = template.replace('__SCREENSHOT__', encoded(image)).replace('__GAME__', encoded(root / 'JUGAR.html'))
(root / 'artifacts' / 'Voxel-Anaconda-Preview.html').write_text(page, encoding='utf-8')

with zipfile.ZipFile(root / 'artifacts' / 'Voxel-Anaconda-Muestra-Web.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    archive.write(root / 'artifacts' / 'Voxel-Anaconda-Preview.html', 'index.html')
