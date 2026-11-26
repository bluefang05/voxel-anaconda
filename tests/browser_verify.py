"""Cross-browser verification at 1440x960: stock Firefox file://, real GPU Chrome, and novice onboarding."""
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CAPTURAS = ROOT.parent / 'capturas'
CAPTURAS.mkdir(exist_ok=True)
JUGAR_URL = 'file:///' + str(ROOT / 'JUGAR.html').replace('\\', '/')
WEB_URL = 'file:///' + str(ROOT / 'web' / 'index.html').replace('\\', '/')


def run_firefox_checks(p):
    browser = p.firefox.launch(
        headless=True,
        firefox_user_prefs={'security.fileuri.strict_origin_policy': True}
    )
    results = {}
    for label, url in [('firefox_web_file', WEB_URL), ('firefox_jugar_file', JUGAR_URL)]:
        page = browser.new_page(viewport={'width': 1440, 'height': 960})
        errors = []
        warnings = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: (errors if m.type == 'error' else warnings).append(m.text) if m.type in ('error', 'warning') else None)

        page.goto(url, wait_until='load', timeout=15000)
        page.wait_for_selector('#play:not([disabled])', timeout=8000)

        page.click('#play')
        page.locator('#buttons button', has_text='Campaña').click()
        page.locator('#levels button:not([disabled])').first.click()
        page.locator('#buttons button', has_text='Entrar').click()
        time.sleep(0.15)
        page.keyboard.press('KeyD')
        time.sleep(3.2)

        perf = page.evaluate("""() => {
            const f = document.getElementById('world').contentWindow;
            return {
                state: f.VoxelAnaconda.state(),
                perf: f.VoxelAnaconda.perf(),
                hint: document.getElementById('runHint').textContent,
                canvasBox: document.getElementById('world').getBoundingClientRect()
            };
        }""")
        assert errors == [], f'{label} errors: {errors}'
        assert warnings == [], f'{label} warnings: {warnings}'
        assert perf['state']['started'] is True
        assert perf['state']['moves'] >= 3
        assert perf['perf']['renderer'] == 'webgl2'
        results[label] = perf
        page.close()
    browser.close()
    return results


def run_chrome_checks(p):
    browser = p.chromium.launch(
        channel='chrome',
        headless=True,
        args=['--headless=new', '--ignore-gpu-blocklist', '--use-angle=d3d11']
    )
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    page.goto(JUGAR_URL, wait_until='load', timeout=15000)
    page.wait_for_selector('#play:not([disabled])', timeout=8000)
    time.sleep(0.5)
    page.screenshot(path=str(CAPTURAS / '1440x960-menu.png'))

    # 1. Level 1 novice start & active movement
    page.click('#play')
    page.locator('#buttons button', has_text='Campaña').click()
    page.locator('#levels button:not([disabled])').first.click()
    page.locator('#buttons button', has_text='Entrar').click()
    time.sleep(0.2)
    assert page.is_visible('#firstMove'), 'First-move prompt should be visible before moving'
    page.click('#firstMove')
    time.sleep(0.45)
    page.keyboard.press('KeyD')
    time.sleep(0.65)
    page.screenshot(path=str(CAPTURAS / '1440x960-nivel1.png'))
    page.keyboard.press('KeyS')
    time.sleep(1.2)

    chrome_perf = page.evaluate("""() => {
        const f = document.getElementById('world').contentWindow;
        return {
            perf: f.VoxelAnaconda.perf(),
            state: f.VoxelAnaconda.state(),
            worldRect: document.getElementById('world').getBoundingClientRect(),
            hintRect: document.getElementById('runHint').getBoundingClientRect(),
            hintText: document.getElementById('runHint').textContent
        };
    }""")
    assert chrome_perf['state']['over'] is False, 'Snake should remain alive in active play'

    # 2. Training Chamber: Dosel (verify live altitude coaching toast when passing under fruit 2 [6,6,4] at [6,4,4])
    page.keyboard.press('Escape')
    page.locator('#buttons button', has_text='Menú').click()
    page.click('#play')
    page.locator('#buttons button', has_text='Cámaras de entrenamiento').click()
    page.locator('#buttons button', has_text='Dosel').click()
    page.locator('#buttons button', has_text='Entrar').click()
    time.sleep(0.2)
    # Press KeyD (+X at default camera yaw) to step [4,4,4] -> [5,4,4] -> [6,4,4] directly under fruit 2 [6,6,4].
    page.keyboard.press('KeyD')
    time.sleep(1.25)
    toast_text = page.evaluate("() => document.getElementById('world').contentDocument.getElementById('eventToast').textContent")
    assert 'Pulsa J' in toast_text or 'Objetivo arriba' in toast_text, f'Expected height coaching toast, got: {toast_text!r}'
    page.screenshot(path=str(CAPTURAS / '1440x960-dosel.png'))

    # 3. Training Chamber: Contrapeso (plates + fruit/portal)
    page.keyboard.press('Escape')
    page.locator('#buttons button', has_text='Menú').click()
    page.click('#play')
    page.locator('#buttons button', has_text='Cámaras de entrenamiento').click()
    page.locator('#buttons button', has_text='Contrapeso').click()
    page.locator('#buttons button', has_text='Entrar').click()
    time.sleep(0.3)
    page.keyboard.press('KeyD')
    time.sleep(0.7)
    page.screenshot(path=str(CAPTURAS / '1440x960-contrapeso.png'))

    # 4. Verify diagnostics modal reports real GPU & FPS
    page.keyboard.press('Escape')
    page.locator('#buttons button', has_text='Ajustes').click()
    page.locator('#buttons button', has_text='Información técnica').click()
    diag_text = page.locator('#content').text_content()
    assert 'FPS' in diag_text and 'WebGL 2' in diag_text, f'Unexpected diag text: {diag_text}'

    assert errors == [], f'Chrome errors: {errors}'
    browser.close()
    return {
        'chrome': chrome_perf,
        'dosel_toast': toast_text,
        'diag_text': diag_text
    }


def main():
    with sync_playwright() as p:
        ff = run_firefox_checks(p)
        ch = run_chrome_checks(p)
    print(json.dumps({'firefox': ff, 'chrome': ch}, indent=2, default=lambda o: dict(o) if hasattr(o, '__dict__') else str(o)))


if __name__ == '__main__':
    main()
