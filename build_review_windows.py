"""Create a Windows x64 review ZIP from an Electron release archive, offline."""
import argparse
import json
import subprocess
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('runtime', type=Path, help='Official electron-v*-win32-x64.zip')
args = parser.parse_args()
if not args.runtime.match('electron-v*-win32-x64.zip'):
    parser.error('Expected an Electron Windows x64 release archive')
subprocess.run([sys.executable, str(root / 'build_standalone.py')], check=True)
destination = root / 'artifacts' / 'Voxel-Anaconda-Windows-x64.zip'
with zipfile.ZipFile(args.runtime) as runtime, zipfile.ZipFile(
        destination.with_suffix('.tmp'), 'w', zipfile.ZIP_DEFLATED, compresslevel=5) as build:
    version = runtime.read('version').decode().strip()
    for item in runtime.infolist():
        if item.is_dir() or item.filename == 'resources/default_app.asar':
            continue
        name = 'Voxel Anaconda.exe' if item.filename == 'electron.exe' else item.filename
        build.writestr('Voxel Anaconda/' + name, runtime.read(item))
    manifest = json.loads((root / 'package.json').read_text(encoding='utf-8'))
    app = 'Voxel Anaconda/resources/app/'
    build.writestr(app + 'package.json', json.dumps({
        'name': manifest['name'], 'productName': manifest['build']['productName'],
        'version': manifest['version'], 'main': 'desktop.cjs'}))
    for name in ['desktop.cjs', 'JUGAR.html']:
        build.write(root / name, app + name)
    build.writestr('Voxel Anaconda/LEEME-README.txt',
        'Voxel Anaconda | Windows x64 | Electron ' + version +
        '\r\nExtrae la carpeta completa y abre Voxel Anaconda.exe.\r\n'
        'Extract the entire folder and open Voxel Anaconda.exe.\r\n')
destination.with_suffix('.tmp').replace(destination)
print(destination)
