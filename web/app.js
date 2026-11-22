'use strict';
const $=id=>document.getElementById(id), frame=$('world');
let game, mode='menu', settingsReturn='menu';
let prefs={sound:true,music:true,zoom:1.45};
try{prefs={...prefs,...JSON.parse(localStorage.getItem('va-pc-settings')||'{}')}}catch{}
function save(){try{localStorage.setItem('va-pc-settings',JSON.stringify(prefs))}catch{}}
function apply(){game.setSoundEnabled(prefs.sound);game.setMusicEnabled(prefs.music);game.setZoom(prefs.zoom);game.setLanguage('es');game.setGuideEnabled(false)}
function dialog(title,html,actions){
 document.body.classList.add('modal');$('menu').hidden=true;$('dialog').hidden=false;$('title').textContent=title;$('content').innerHTML=html;$('buttons').replaceChildren();
 for(const [label,fn,primary] of actions){const b=document.createElement('button');b.textContent=label;if(primary)b.className='primary';b.onclick=fn;$('buttons').append(b)}
 $('buttons').querySelector('button')?.focus();
}
function menu(){game.setPreview(true);mode='menu';game.reset();apply();game.setPaused(true);document.body.className='';$('menu').hidden=false;$('dialog').hidden=true;$('pause').hidden=true;$('play').focus()}
function play(){game.setPreview(false);game.reset();game.setSpeed(Number($('difficulty').value));apply();game.setPaused(false);mode='playing';document.body.className='playing';$('pause').hidden=false;$('pause').focus()}
function resume(){mode='playing';document.body.className='playing';game.setPaused(false);$('pause').focus()}
function pause(){if(mode!=='playing')return;game.setPaused(true);mode='paused';dialog('Un respiro.', '<p>La arena espera. Planea tu siguiente movimiento.</p>',[['Continuar',resume,true],['Ajustes',settings],['Menú',menu]])}
function help(){mode='help';dialog('Piensa en volumen.', '<p>Recoge los orbes ámbar para crecer y sumar puntos. Evita las paredes, los obstáculos y tu propio cuerpo.</p><p><kbd>W A S D</kbd> cambia de dirección en el plano según la cámara. <kbd>J</kbd> sube y <kbd>K</kbd> baja. Las flechas también sirven para el plano.</p><p>La serpiente comienza a avanzar al elegir una dirección. No puedes girar directamente hacia atrás. El indicador de altura te ayuda a encontrar el orbe.</p><p>◆ Las bendiciones ayudan. ▲ Las maldiciones pueden dar puntos, crecimiento o terminar tu partida. Los obstáculos parpadean antes de hacerse sólidos.</p>',[['Entendido',menu,true]])}
function settings(){settingsReturn=mode;mode='settings';dialog('A tu manera.',`<label class="setting">Efectos de sonido<input type="checkbox" id="sound" ${prefs.sound?'checked':''}></label><label class="setting">Música<input type="checkbox" id="music" ${prefs.music?'checked':''}></label><label class="setting">Zoom de la arena<input type="range" id="zoom" min="0.6" max="2.2" step="0.05" value="${prefs.zoom}"></label><p>Los ajustes se guardan en este dispositivo. Los récords se separan por velocidad inicial.</p>`,[['Listo',()=>{if(settingsReturn==='paused'){mode='playing';pause()}else menu()},true]]);for(const key of ['sound','music','zoom'])$(key).oninput=()=>{prefs[key]=key==='zoom'?Number($(key).value):$(key).checked;apply();save()}}
frame.addEventListener('load',()=>{game=frame.contentWindow.VoxelAnaconda;if(!game){$('play').textContent='No se pudo cargar el motor';return}game.setPaused(true);game.setPreview(true);apply();$('play').disabled=false;$('play').textContent='Comenzar expedición ↗';
 const style=frame.contentDocument.createElement('style');style.textContent='#center{display:none!important}#stats{left:24px;top:12px;max-width:90%;gap:10px;font-size:13px}.pill{background:#091c24dd;border-color:#7bc6ad33;padding:9px 13px;border-radius:8px}#pauseMark{display:none}#stats{gap:8px;text-shadow:none}.pill{background:linear-gradient(145deg,#142e35ee,#081820ee);border:1px solid #7bc6ad33;border-radius:10px;box-shadow:0 5px 20px #0003;font-size:11px;text-transform:uppercase;letter-spacing:1px;padding:10px 16px}.pill b{font-size:19px;display:block;color:#ffd38e;letter-spacing:0}#heightInfo{color:#9ad5c3;font-size:11px;display:flex;align-items:center}#eventToast{background:#102c2eee;border-color:#73cbb466;padding:14px 24px;box-shadow:0 12px 40px #0005}';frame.contentDocument.head.append(style);
 frame.contentWindow.FlutterGame={postMessage(raw){const e=JSON.parse(raw);if(e.type==='gameOver'&&mode==='playing'){mode='over';setTimeout(()=>{if(mode!=='over')return;dialog(e.newRecord?'Nuevo récord.':'Una vuelta más.',`<p id="reason"></p><div class="result">Puntos <b>${e.score}</b></div><div class="result">Longitud <b>${e.length}</b></div><div class="result">Mejor marca <b>${e.best}</b></div><p>Tiempo: ${e.time} s · Orbes: ${e.orbs}</p>`,[['Reintentar',play,true],['Menú',menu]]);$('reason').textContent=e.message},650)}}};
});
$('play').onclick=play;$('pause').onclick=pause;$('help').onclick=help;$('settings').onclick=settings;
document.addEventListener('keydown',e=>{if(e.target.matches('input,select'))return;if(e.code==='Escape'){e.preventDefault();if(mode==='playing')pause();else if(mode==='paused')resume();return}if(e.code==='KeyF'){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});return}if(mode!=='playing'||e.repeat)return;const key={ArrowUp:'W',ArrowDown:'S',ArrowLeft:'A',ArrowRight:'D',KeyW:'W',KeyA:'A',KeyS:'S',KeyD:'D',KeyJ:'J',KeyK:'K'}[e.code];if(key){e.preventDefault();game.move(key)}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});window.addEventListener('blur',pause);

// One menu cue per confirmed interaction, including keyboard activation.
document.addEventListener('click',e=>{if(e.target.closest('button')&&game)game.playEffect('menu')});
$('difficulty').addEventListener('change',()=>game?.playEffect('menu'));
