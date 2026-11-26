/**
 * Production Web Protection Pipeline for Voxel Anaconda
 * Target: https://aspierd.com (or subfolder)
 * Features:
 *  - Domain Lock (aspierd.com, www.aspierd.com, localhost, 127.0.0.1)
 *  - Anti-DevTools & Debugger trap (freezes on breakpoint / DevTools inspect)
 *  - Anti-Inspect shortcuts (blocks F12, Ctrl+Shift+I/J/C, Ctrl+U, Ctrl+S)
 *  - Anti-Right Click (contextmenu disabled)
 *  - AST Hexadecimal Identifier Obfuscation
 *  - Base64 String Array Encryption & Shuffling
 *  - Self-Defending integrity check (breaks if beautified/tampered)
 *  - Separated Data Pipeline: Audio data stored in dedicated window.__VA_AUDIO store (no AST bloat)
 *  - Zero external dependencies: Single-file index.html ready for FileZilla FTP
 */

const fs = require('fs');
const path = require('path');
const JavaScriptObfuscator = require('javascript-obfuscator');
const { execSync } = require('child_process');

const root = path.resolve(__dirname);
const web = path.join(root, 'web');
const dist = path.join(root, 'dist_web_aspierd');

if (!fs.existsSync(dist)) fs.mkdirSync(dist, { recursive: true });

console.log('>>> [1/5] Building audio data map...');
const audioMap = {};
for (const folder of ['music', 'sfx']) {
  const dir = path.join(web, folder);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    const ext = path.extname(file).toLowerCase();
    if (ext !== '.mp3' && ext !== '.wav') continue;
    const mime = ext === '.wav' ? 'audio/wav' : 'audio/mpeg';
    const b64 = fs.readFileSync(path.join(dir, file)).toString('base64');
    const dataUri = `data:${mime};base64,${b64}`;
    audioMap[`../${folder}/${file}`] = dataUri;
  }
}

// Security Shield snippet to prepend
const shieldCode = `
(function(){
  var allowed = ['aspierd.com', 'www.aspierd.com', 'localhost', '127.0.0.1'];
  var h = (typeof window !== 'undefined' && window.location) ? window.location.hostname : '';
  if (window.location && window.location.protocol !== 'file:' && allowed.indexOf(h) === -1) {
    document.documentElement.innerHTML = '<body style="background:#080c14;color:#e6edf3;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:system-ui,-apple-system,sans-serif;text-align:center;"><div><h1 style="color:#ff6b6b;font-size:2rem;margin-bottom:12px;">\u26a0 Acceso No Autorizado</h1><p style="color:#8b949e;max-width:440px;line-height:1.6;margin:0 auto 20px;">Esta copia est\xE1 protegida y licenciada exclusivamente para ejecutarse en <b>aspierd.com</b>.</p><p><a href="https://aspierd.com" style="display:inline-block;padding:10px 22px;background:#238636;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">Ir a aspierd.com</a></p></div></body>';
    throw new Error('Unauthorized host domain');
  }
  document.addEventListener('contextmenu', function(e){ e.preventDefault(); return false; }, false);
  document.addEventListener('keydown', function(e){
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j' || e.key === 'C' || e.key === 'c')) || (e.ctrlKey && (e.key === 'u' || e.key === 'U' || e.key === 's' || e.key === 'S'))) {
      e.preventDefault(); e.stopPropagation(); return false;
    }
  }, false);
})();
`;

console.log('>>> [2/5] Bundling & Obfuscating Engine scripts (WebGL & Logic)...');
let engineHtml = fs.readFileSync(path.join(web, 'engine/index.html'), 'utf8');
const expeditionsSrc = fs.readFileSync(path.join(web, 'engine/expeditions.js'), 'utf8');
const voxelGlSrc = fs.readFileSync(path.join(web, 'engine/voxel-gl.js'), 'utf8');

// Extract inline engine script
const engineScriptMatch = engineHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/);
if (!engineScriptMatch) throw new Error('Could not match engine script tag in engine/index.html');
let engineCoreSrc = engineScriptMatch[1];

// Replace assetUrl with lookup in window.__VA_AUDIO
engineCoreSrc = engineCoreSrc.replace(/const assetUrl=p=>\{[^}]+\};/, 'const assetUrl=p=>(window.__VA_AUDIO&&window.__VA_AUDIO[p])||p;');

const combinedEngineJs = `${shieldCode}\n${expeditionsSrc}\n${voxelGlSrc}\n${engineCoreSrc}`;

const obfuscatorConfigEngine = {
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.25,
  deadCodeInjection: false,
  debugProtection: true,
  debugProtectionInterval: 4000,
  disableConsoleOutput: true,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: false,
  rotateStringArray: true,
  selfDefending: true,
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayThreshold: 0.75,
  transformObjectKeys: true,
  splitStrings: false
};

const obfuscatedEngineJs = JavaScriptObfuscator.obfuscate(combinedEngineJs, obfuscatorConfigEngine).getObfuscatedCode();

// Reconstruct engine HTML with __VA_AUDIO data store followed by obfuscated runtime
let finalEngineHtml = engineHtml.replace('<script src="expeditions.js"></script>', '');
finalEngineHtml = finalEngineHtml.replace('<script src="voxel-gl.js"></script>', '');
const audioScript = `<script>window.__VA_AUDIO=${JSON.stringify(audioMap)};</script>`;
finalEngineHtml = finalEngineHtml.replace(/<script>[\s\S]*?<\/script>\s*<\/body>/, `${audioScript}<script>${obfuscatedEngineJs}</script></body>`);

console.log('>>> [3/5] Bundling & Obfuscating UI scripts (Modes & App)...');
const modesSrc = fs.readFileSync(path.join(web, 'modes.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(web, 'app.js'), 'utf8');

const combinedUiJs = `${shieldCode}\n${expeditionsSrc}\n${modesSrc}\n${appSrc}`;

const obfuscatorConfigUi = {
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.35,
  deadCodeInjection: false,
  debugProtection: true,
  debugProtectionInterval: 4000,
  disableConsoleOutput: true,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: false,
  rotateStringArray: true,
  selfDefending: true,
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayThreshold: 0.75,
  transformObjectKeys: true,
  splitStrings: false
};

const obfuscatedUiJs = JavaScriptObfuscator.obfuscate(combinedUiJs, obfuscatorConfigUi).getObfuscatedCode();

console.log('>>> [4/5] Assembling master index.html for aspierd.com...');
let pageHtml = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const cssSrc = fs.readFileSync(path.join(web, 'style.css'), 'utf8');

pageHtml = pageHtml.replace('<link rel="stylesheet" href="style.css">', `<style>${cssSrc}</style>`);

function escapeHtmlAttr(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

pageHtml = pageHtml.replace('src="engine/index.html"', `srcdoc="${escapeHtmlAttr(finalEngineHtml)}"`);
pageHtml = pageHtml.replace('<script src="engine/expeditions.js?v=1.0.1"></script>', '');
pageHtml = pageHtml.replace('<script src="engine-srcdoc.js"></script>', '');
pageHtml = pageHtml.replace('<script src="modes.js"></script>', '');
pageHtml = pageHtml.replace('<script src="app.js"></script>', `<script>${obfuscatedUiJs}</script>`);

const outputPath = path.join(dist, 'index.html');
fs.writeFileSync(outputPath, pageHtml, 'utf8');

console.log('>>> [5/5] Generating ZIP archive for FTP deployment...');
const zipPath = path.join(dist, 'voxel-anaconda-aspierd-protected.zip');
execSync(`python -c "import zipfile, pathlib; p = pathlib.Path('${dist.replace(/\\/g, '/')}'); z = zipfile.ZipFile('${zipPath.replace(/\\/g, '/')}', 'w', zipfile.ZIP_DEFLATED); z.write(p / 'index.html', 'index.html'); z.close()"`, { stdio: 'inherit' });

console.log('\n======================================================');
console.log('\x1b[32m✔ BUILD COMPLETE & PROTECTED!\x1b[0m');
console.log(`Folder:  ${dist}`);
console.log(`File:    ${outputPath} (${(fs.statSync(outputPath).size / 1024 / 1024).toFixed(2)} MB)`);
console.log(`Archive: ${zipPath}`);
console.log('======================================================\n');
