'use strict';
const $=id=>document.getElementById(id), frame=$('world');
let game, mode='menu', settingsReturn='menu';
const reviewLanguage=document.documentElement?.dataset?.reviewLanguage;
const storageKey=reviewLanguage?'va-review-'+reviewLanguage:'va-pc-settings';
const defaults={sound:true,music:true,shake:true,lang:reviewLanguage||'es',zoom:1.45,autoZoom:true,sfxVolume:1,musicVolume:.68,guidesVolume:true,vibration:true,economy:false,snap:false};
let prefs={...defaults},storageOk=true,activeId='',guideText='',runSeedValue='';
for(const key of [storageKey,storageKey+'-backup']){
 try{const stored=JSON.parse(localStorage.getItem(key));if(stored&&typeof stored==='object'&&!Array.isArray(stored)){Object.assign(prefs,stored);if(!Object.hasOwn(stored,"autoZoom")&&Object.hasOwn(stored,"zoom"))prefs.autoZoom=false;break}}catch{}
}
function save(){
 try{
   const previous=localStorage.getItem(storageKey);
   if(previous){try{JSON.parse(previous);localStorage.setItem(storageKey+'-backup',previous)}catch{}}
   localStorage.setItem(storageKey,JSON.stringify(prefs));storageOk=true;
 }catch{storageOk=false}
}
function isEn(){return prefs.lang==='en';}
function applyUiLanguage(){
 const en=isEn();
 document.documentElement?.setAttribute?.('lang',en?'en':'es');
 const quick=$('quickPlay');
 if(quick){
   quick.disabled=!game;
   quick.textContent=prefs.checkpoint?(en?'Resume expedition':'Continuar partida'):(en?'Play campaign':'Jugar campaña');
 }
 if(game&&!$('play').disabled)$('play').textContent=en?'Choose game mode':'Elegir modo de juego';
 if($('profile'))$('profile').textContent=en?'Profile & achievements':'Perfil y logros';
 if($('help'))$('help').textContent=en?'How to play':'Cómo jugar';
 if($('settings'))$('settings').textContent=en?'Settings':'Ajustes';
 if($('quitApp'))$('quitApp').textContent=en?'Quit':'Salir';
 if($('history'))$('history').textContent=en?'Run history':'Historial';
 if($('seedSummary'))$('seedSummary').textContent=en?'Expedition options':'Opciones de expedición';
 if($('seedLabel'))$('seedLabel').textContent=en?'Optional seed':'Semilla opcional';
 if($('saveFootnote'))$('saveFootnote').textContent=en?'PC Edition 1.0 · Progress, scales and achievements saved locally.':'Edición PC 1.0 · Progreso, escamas y logros guardados en este equipo.';
 if($('pause'))$('pause').textContent=en?'Pause · Esc':'Pausa · Esc';
 if($('undo'))$('undo').textContent=en?'Undo · Z':'Deshacer · Z';
 if($('shed'))$('shed').textContent=en?'Shed · M':'Mudar · M';
 const labels=[
   ['#menu .eyebrow','ARCADE · SPATIAL PUZZLE','ARCADE · PUZLE ESPACIAL'],
   ['label[for=difficulty]','Game pace','Ritmo de partida'],
   ['#difficulty option[value="1"]','Exploration · slow','Exploración · lento'],
   ['#difficulty option[value="2"]','Normal','Normal'],
   ['#difficulty option[value="4"]','Intense · fast','Intenso · rápido']
 ];
 for(const [selector,english,spanish] of labels){
   const el=document.querySelector?.(selector);
   if(el)el.textContent=en?english:spanish;
 }
 const aside=document.querySelector?.('aside');
 if(aside)aside.innerHTML=en?'<p class="eyebrow">IN THE ARENA</p><p><i class="orb">●</i> Amber fruit <small>Collect it to grow</small></p><p><i class="blue">◆</i> Blessing <small>A temporary advantage</small></p><p><i class="red">▲</i> Curse <small>Points at a price</small></p><hr><small>Leave room for your next turn.</small>':'<p class="eyebrow">CONOCE LA ARENA</p><p><i class="orb">●</i> Fruto ámbar <small>Recoge y crece</small></p><p><i class="blue">◆</i> Bendición <small>Una ventaja temporal</small></p><p><i class="red">▲</i> Maldición <small>Puntos a cambio de riesgo</small></p><hr><small>Deja espacio para el siguiente giro.</small>';
 const footerLabels=en?['Steer','Climb / descend','Pause','Fullscreen']:['Plano','Subir / bajar','Pausa','Pantalla completa'];
 document.querySelectorAll?.('footer span > kbd').forEach((key,i)=>{if(key.nextSibling)key.nextSibling.textContent=' '+footerLabels[i]});
 const h1=document.querySelector?.('#menu h1');
 if(h1)h1.innerHTML='Voxel<br><em>Anaconda</em>';
 const intro=document.querySelector?.('#menu .intro');
 if(intro)intro.textContent=en?'Collect suspended fruit. Use your growing body to hold the exits open.':'Recoge los frutos suspendidos. Usa tu propio cuerpo para mantener abiertas las salidas.';
 const feat=document.querySelector?.('#menu .features');
 if(feat)feat.textContent=en?'36 CAMPAIGN · 30 PUZZLES · INFINITE TOWER · ACHIEVEMENTS':'36 CAMPAÑA · 30 PUZLES · TORRE INFINITA · LOGROS';
}
function apply(){game.setGraphics(prefs.economy,prefs.snap,prefs.guidesVolume);game.setShake?.(prefs.shake!==false);game.setVolume(prefs.sfxVolume,prefs.musicVolume);game.setSoundEnabled(prefs.sound);game.setMusicEnabled(prefs.music);game.setZoom(prefs.zoom);game.setAutoZoom(prefs.autoZoom);game.setSkin?.(prefs.skin||'jade');game.setControlLabels?.(Object.fromEntries(Object.keys(movement).map(k=>[k,keyCaption(k)])));game.setLanguage(prefs.lang||'es');applyUiLanguage();}
function hint(orbs=0){return session?game.missionLabel():[guideText,lastTraining?'Práctica':orbs<3?'Extracción · '+orbs+'/3 orbes':'Extracción disponible · Pausa · bonus +'+(orbs*25)].filter(Boolean).join(' · ');}
function saveCheckpoint(){
 const data=game.checkpoint();if(!data)return false;
 prefs.checkpoint={savedAt:Date.now(),id:activeId,session,seed:runSeedValue,speed:$('difficulty').value,training:lastTraining,seedRanking:game.state().seedRanking,data};save();return storageOk;
}
function continueRun(){
 const saved=prefs.checkpoint;if(!saved)return;
 if(saved.session){
   const exp=expeditionCatalog();
   const {kind,index,traits,route}=saved.session,limits={campaign:exp.chambers.length,puzzle:exp.puzzles.length,rogue:5,daily:5,tower:9999};
   if(!Object.hasOwn(limits,kind)||!Number.isInteger(index)||index<0||index>=limits[kind]||!Array.isArray(traits)||
      traits.some(t=>!Object.hasOwn(exp.traits,t))||![0,1].includes(route)){
     dialog('Guardado ilegible','<p>Los datos de la sala están incompletos.</p>',[['Volver',menu,true]]);return;
   }
 }
 session=saved.session;$('difficulty').value=saved.speed;
 activeId=saved.id;
 if(session&&['mutation','route'].includes(saved.stage)){showChoice(saved.stage);return}
 if(saved.stage==='briefing'&&session){briefing();return}
 play(saved.training,saved);
 if(!game.restoreCheckpoint(saved.data)){menu();dialog('Guardado ilegible','<p>Elige un modo para empezar otra partida.</p>',[['Modos',selectMode,true]]);return}
 activeId=saved.id;guideText='';$('runHint').textContent=hint(game.state().normalOrbs);resume();showFirstMove();
}
function showActionError(error){
 console.error('No se pudo abrir la partida',error);
 let notice=$('actionError');
 if(!notice){
   notice=document.createElement('p');
   notice.id='actionError';
   notice.setAttribute('role','alert');
   $('dialog').append(notice);
 }
 notice.textContent='No se pudo abrir la partida. '+(error?.message||String(error));
 game?.setPaused(true);
 document.body.className='modal';
 $('menu').hidden=true;
 $('dialog').hidden=false;
}
window.addEventListener('error',event=>{
 if(event.error)showActionError(event.error);
});
function dialog(title,html,actions){
 $('actionError')?.remove?.();
 document.body.className='modal';$('menu').hidden=true;$('dialog').hidden=false;$('title').textContent=title;$('content').innerHTML=html;$('buttons').replaceChildren();
 for(const [label,fn,primary,shortcut] of actions){const b=document.createElement('button');b.textContent=label;if(shortcut)b.ariaKeyShortcuts=shortcut;if(primary)b.className='primary';b.onclick=()=>{
   try{fn()}catch(error){showActionError(error)}
 };$('buttons').append(b)}
 $('buttons').querySelector('button')?.focus();
}
function menu(){session=null;game.setMission(null);game.setPreview(true);mode='menu';game.reset();apply();game.setPaused(true);document.body.className='';$('menu').hidden=false;$('dialog').hidden=true;$('pause').hidden=true;$('quickPlay').focus()}
let lastTraining=false;
function play(training=false,saved=null){
 activeId=Date.now().toString(36)+Math.random().toString(36).slice(2);guideText='';
 lastTraining=training===true;
 runSeedValue=saved?.seed??(session?.seed||$('seed').value||String(1+Math.floor(Math.random()*4294967294)));
 game.configureRun(runSeedValue,lastTraining,!!(saved?saved.seedRanking:$('seed').value));
 game.setMission(session);
 game.setPreview(false);game.reset();game.setSpeed(session?.kind==='daily'?2:Number($('difficulty').value));
 apply();updateKeyLabels();mode='playing';game.setGuideEnabled(!session&&(!prefs.trained||lastTraining));game.setPaused(false);
 $('runHint').textContent=hint();
 $('undo').hidden=session?.kind!=='puzzle';$('shed').hidden=!session||!blueprint().barriers.length;
 document.body.className='playing';$('pause').hidden=false;$('pause').focus();showFirstMove();
}
function showFirstMove(){
 const prompt=$('firstMove');
 prompt.hidden=!!game.state().started;
}
$('firstMove').onclick=()=>{
 if(mode==='playing'&&!game.state().started){
   game.move('W');
   showFirstMove();
   $('pause').focus();
 }
};
function resume(){mode='playing';document.body.className='playing';game.setPaused(false);$('pause').focus()}
function pause(){if(mode!=='playing')return;game.setPaused(true);mode='paused';const saved=saveCheckpoint();dialog(isEn()?'Paused':'Un respiro.', isEn()?(saved?'<p>Your run is saved on this device.</p>':'<p>Local saving is unavailable. You can resume here.</p>'):saved?'<p>Tu partida queda guardada en este dispositivo.</p>':'<p>El navegador no pudo guardar la partida. Puedes continuar aquí.</p>',[[isEn()?'Resume':'Continuar',resume,true],[isEn()?'Settings':'Ajustes',settings],...(!session&&game.state().normalOrbs>=3?[['Cerrar expedición',extractRun]]:[]),[isEn()?'Main menu':'Menú',menu]])}
const movement={W:'Avanzar',S:'Retroceder',A:'Izquierda',D:'Derecha',J:'Subir',K:'Bajar'};
let bindingTarget=null;
function keyFor(action){return prefs.keys?.[action]||'Key'+action;}
function keyCaption(action){return keyFor(action).replace(/^Key|^Digit/,'');}
function bindingMenu(){
 mode='bindings';bindingTarget=null;
 dialog('Teclado','<p id="keyHint">Elige una acción y pulsa su nueva tecla.</p>',[
 ...Object.entries(movement).map(([action,label])=>[label+' · '+keyCaption(action),()=>{
   bindingTarget=action;$('keyHint').textContent='Pulsa una letra o un número para '+label.toLowerCase()+'. Esc cancela.';
 }]),['Restablecer',()=>{delete prefs.keys;save();bindingMenu()}],['Volver',settings]]);
}
function diagnostics(){
 mode='bindings';
 const perf=game?.perf?.()||{};
 let engine=perf.renderer||'desconocido';
 try{engine=frame.contentDocument?.documentElement?.dataset?.renderer||engine;}catch{}
 const info={version:'1.0',renderer:engine,gpu:perf.gpu||'—',fps:perf.fps||0,p50Ms:perf.p50Ms||0,p95Ms:perf.p95Ms||0,
   instances:perf.instances||0,viewport:[window.innerWidth,window.innerHeight],
   graphics:prefs.economy?'ligeros':'completos',localSave:storageOk};
 const perfText=perf.fps?`${perf.fps} FPS · p50 ${perf.p50Ms} ms / p95 ${perf.p95Ms} ms (${perf.instances} instancias)`:'Mueve o inicia una partida para medir fotogramas.';
 dialog('Información técnica',`<p>Voxel Anaconda 1.0 · ${engine==='webgl2'?'WebGL 2':'Canvas 2D'} · ${storageOk?'Guardado local disponible':'Guardado local bloqueado'}</p><p>GPU: ${info.gpu}<br>Rendimiento: ${perfText}</p><p>Desarrollo · bluefang05. Música y efectos locales. Modelos y materiales generados por el motor voxel.</p>`,
 [['Exportar diagnóstico',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(info,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='voxel-anaconda-diagnostico.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }],['Volver',settings,true]]);
}
function updateKeyLabels(){
 $('firstMove').textContent=(isEn()?'Start moving':'Empezar a avanzar')+' · '+keyCaption('W')+' / ↑';
 $('planarKeys').textContent=['W','A','S','D'].map(keyCaption).join(' ');
 $('verticalKeys').textContent=['J','K'].map(keyCaption).join(' / ');
}
function help(){
 const en=isEn(), planar=['W','A','S','D'].map(keyCaption).join(' ');
 const movementText=en?'Move with '+planar+' or the arrow keys. Use '+keyCaption('J')+' to climb and '+keyCaption('K')+' to descend.':'Muévete con '+planar+' o las flechas. Usa '+keyCaption('J')+' para subir y '+keyCaption('K')+' para bajar.';
 const goal=en?'Collect each amber fruit at its height. Your body grows with each one. After the last fruit, enter the green portal.':'Recoge cada fruto ámbar a su misma altura. Tu cuerpo crece con cada fruto. Tras el último, entra en el portal verde.';
 const plates=en?'If the portal is purple, keep your body across the pressure plates as you enter. The shadows show the cells below you.':'Si el portal está violeta, mantén el cuerpo sobre las placas mientras entras. Las sombras muestran las casillas que tienes debajo.';
 mode='help';dialog(en?'How to play':'Cómo jugar','<p>'+goal+'</p><p>'+movementText+'</p><p>'+plates+'</p>',[[en?'Back':'Volver',menu,true]]);
}
function settings(){if(mode!=='bindings'&&mode!=='settings')settingsReturn=mode;mode='settings';const en=isEn();dialog(en?'Your way.':'A tu manera.',`<label class="setting">${en?'Language / Idioma':'Idioma / Language'}<select id="lang" style="width:auto;margin:0;padding:7px 12px"><option value="es" ${!en?'selected':''}>Español</option><option value="en" ${en?'selected':''}>English (preview)</option></select></label><label class="setting">${en?'Sound effects':'Efectos de sonido'}<input type="checkbox" id="sound" ${prefs.sound?'checked':''}></label><label class="setting">${en?'Music':'Música'}<input type="checkbox" id="music" ${prefs.music?'checked':''}></label><label class="setting">${en?'Impact camera shake':'Sacudida de impacto'}<input type="checkbox" id="shake" ${prefs.shake!==false?'checked':''}></label><label class="setting">${en?'Auto-frame arena':'Encuadrar arena automáticamente'}<input type="checkbox" id="autoZoom" ${prefs.autoZoom?'checked':''}></label><label class="setting">${en?'Manual arena zoom':'Zoom manual de la arena'}<input type="range" id="zoom" min="0.6" max="2.2" step="0.05" value="${prefs.zoom}"></label><label class="setting">${en?'Controller rumble':'Vibración del mando'}<input type="checkbox" id="vibration" ${prefs.vibration?'checked':''}></label><label class="setting">${en?'Lightweight graphics':'Gráficos ligeros'}<input type="checkbox" id="economy" ${prefs.economy?'checked':''}></label><label class="setting">${en?'Grid-snap motion':'Movimiento por casillas'}<input type="checkbox" id="snap" ${prefs.snap?'checked':''}></label><label class="setting">${en?'SFX volume':'Volumen de efectos'}<input type="range" id="sfxVolume" min="0" max="1" step=".05" value="${prefs.sfxVolume}"></label><label class="setting">${en?'Music volume':'Volumen de música'}<input type="range" id="musicVolume" min="0" max="1" step=".05" value="${prefs.musicVolume}"></label><label class="setting">${en?'Highlight tail cell':'Marcar casilla de la cola'}<input type="checkbox" id="guidesVolume" ${prefs.guidesVolume?'checked':''}></label><p>${en?'Settings are saved locally. Leaderboards are separated by starting speed.':'Los ajustes se guardan en este dispositivo. Los récords se separan por velocidad inicial.'}</p>`,[[en?'Done':'Listo',()=>{if(settingsReturn==='paused'){mode='playing';pause()}else menu()},true],[en?'Test audio':'Probar efectos',()=>game.playEffect('orb')],[en?'Keyboard controls':'Configurar teclado',bindingMenu],[en?'Technical info':'Información técnica',diagnostics]]);$('lang').onchange=()=>{prefs.lang=$('lang').value;apply();save();settings()};for(const key of ['sound','music','shake','autoZoom','zoom','vibration','economy','snap','sfxVolume','musicVolume','guidesVolume'])$(key).oninput=()=>{prefs[key]=$(key).type==='range'?Number($(key).value):$(key).checked;if(key==='zoom'){prefs.autoZoom=false;$('autoZoom').checked=false;}apply();save()}}
frame.addEventListener('load',()=>{
 try{game=frame.contentWindow.VoxelAnaconda;}catch{game=null;}
 if(!game&&window.__VA_ENGINE_SRCDOC&&!frame.srcdoc){frame.removeAttribute('src');frame.srcdoc=window.__VA_ENGINE_SRCDOC;return;}
 if(!game){$('play').textContent='No se pudo cargar el motor';return}
 frame.contentWindow.Expeditions=expeditionCatalog();
 game.setPaused(true);game.setPreview(true);$('play').disabled=false;apply();
 if($('quitApp')&&typeof navigator!=='undefined'&&/Electron/i.test(navigator.userAgent||'')){
   $('quitApp').hidden=false;$('quitApp').onclick=()=>window.close?.();
 }
 const style=frame.contentDocument.createElement('style');style.textContent='#center{display:none!important}#stats{left:16px;top:8px;max-width:56%;gap:6px;font-size:11px;text-shadow:none}#pauseMark{display:none}.pill{background:linear-gradient(145deg,#142e35ee,#081820ee);border:1px solid #7bc6ad33;border-radius:9px;box-shadow:0 4px 16px #0003;font-size:10px;text-transform:uppercase;letter-spacing:.9px;padding:6px 11px}.pill b{font-size:16px;display:block;color:#ffd38e;letter-spacing:0}#heightInfo{color:#9ad5c3;font-size:10px;display:flex;align-items:center}#eventToast{background:#102c2eee;border-color:#73cbb466;padding:10px 18px;box-shadow:0 12px 40px #0005}';frame.contentDocument.head.append(style);
 frame.contentWindow.FlutterGame={postMessage(raw){const e=JSON.parse(raw);if(e.type==='checkpointDue'&&mode==='playing'){saveCheckpoint();return}
 if(e.type==='turns'){showFirstMove();$('turnHint').textContent=e.text?(isEn()?'Turn · ':'Giro · ')+e.text:'';return}
 if(e.type==='moltStatus'){
 $('skinHint').textContent=e.skins?.length?'Piel · '+e.skins.map(n=>n?n+' frutos':'hasta la salida').join(' / '):'';
 const button=$('grandMolt');button.hidden=!e.enabled||(!e.ready&&session?.kind==='campaign'&&session.index<19);
 button.disabled=!e.ready;const moltName=isEn()?'Great shed':'Gran muda';button.textContent=e.ready?moltName+' · Y':(moltName+' · '+e.length+'/'+e.threshold+' · Y');
 button.title=isEn()?'Return to two segments and leave your skin behind':'Volver a 2 segmentos y dejar la piel como obstáculo';
 return;
 }if(e.type==='autoPause'){pause();return}if(e.type==='progress'){rumble(.2,65);$('runHint').textContent=hint(e.orbs);return}if(e.type==='arenaWon'){mode='over';recordRun(e);const unlockHtml=recordProgress(e,true);dialog('Dominaste el cubo',unlockHtml+'<p>Ocupaste todas las casillas donde puede aparecer un fruto.</p>',[['Volver a jugar',retryMode,true],['Menú',menu]]);return}if(e.type==='roomWon'){finishRoom(e);return}if(e.type==='objective'&&mode==='playing'){$('runHint').textContent=e.text;return}if(e.type==='guide'&&mode==='playing'){
 const hints=[['W','A','S','D'].map(keyCaption).join(' ')+' · Elige un rumbo',keyCaption('J')+' para subir · '+keyCaption('K')+' para bajar','Alcanza el orbe ámbar a su misma altura'];
 if(e.stage===3){prefs.trained=true;save()}
 guideText=hints[e.stage]||'';$('runHint').textContent=hint(game.state()?.normalOrbs||0);
 }
 if(e.type==='gameOver'&&mode==='playing'){rumble(.8,220);recordRun(e);const unlockHtml=recordProgress(e,false);mode='over';setTimeout(()=>{if(mode!=='over')return;dialog(isEn()?(e.newRecord?'New record':'Run complete'):(e.newRecord?'Nuevo récord.':'Una vuelta más.'),`${unlockHtml}<p id="reason"></p>${routeMap(e.trail)}<div class="result">${isEn()?'Score':'Puntos'} <b>${e.score}</b></div><div class="result">${isEn()?'Length':'Longitud'} <b>${e.length}</b></div><div class="result">${isEn()?'Personal best':'Mejor marca'} <b>${e.best}</b></div><p>${isEn()?'Time':'Tiempo'}: ${e.time} s · ${isEn()?'Fruit':'Orbes'}: ${e.orbs}</p>`,[[session?.kind==='rogue'?'Nueva expedición':session?.kind==='tower'?'Nueva ascensión':(isEn()?'Retry · R':'Reintentar · R'),retryMode,true],['Menú',menu]]);$('reason').textContent=e.message+(Array.isArray(e.attempted)?(isEn()?' · Cell (':' · Casilla (')+e.attempted.slice(0,3).map(n=>n+1).join(', ')+')':'')},650)}}};
});
$('quickPlay').onclick=()=>prefs.checkpoint?continueRun():startMission('campaign',Math.min(prefs.campaignUnlocked||0,expeditionCatalog().chambers.length-1));
$('grandMolt').onclick=()=>game.grandMolt();$('undo').onclick=()=>game.undoPuzzle();$('shed').onclick=()=>game.shed();$('play').onclick=selectMode;$('pause').onclick=pause;$('help').onclick=help;$('settings').onclick=settings;if($('profile'))$('profile').onclick=profileMenu;
document.addEventListener('keydown',e=>{
 if(bindingTarget){
   e.preventDefault();if(e.code==='Escape'){bindingMenu();return}
   if(!/^(Key[A-Z]|Digit[0-9])$/.test(e.code)||['KeyF','KeyM','KeyZ','KeyY'].includes(e.code)){
     $('keyHint').textContent='Elige otra tecla. F, M, Y y Z tienen funciones de juego.';return;
   }
   const other=Object.keys(movement).find(a=>a!==bindingTarget&&keyFor(a)===e.code);
   const keys={...prefs.keys};if(other)keys[other]=keyFor(bindingTarget);keys[bindingTarget]=e.code;prefs.keys=keys;save();updateKeyLabels();bindingMenu();return;
 }
 if((mode==='cleared'||mode==='briefing')&&e.code==='KeyQ'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.matches('input,select,textarea')){
   const next=Array.from($('buttons').children).find(button=>button.ariaKeyShortcuts==='Q');
   if(next){e.preventDefault();next.click();return}
 }
 if(mode==='over'&&e.code==='KeyR'&&!e.repeat){retryMode();return}
 if(e.target.matches('input,select'))return;if(e.code==='Escape'){e.preventDefault();if(mode==='playing')pause();else if(mode==='paused')resume();return}if(e.code==='KeyF'||e.code==='F11'){if(e.code==='F11')e.preventDefault();if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});return}if(mode!=='playing'||e.repeat)return;if(e.code==='KeyZ'){game.undoPuzzle();return}if(e.code==='KeyY'){e.preventDefault();game.grandMolt();return}if(e.code==='KeyM'){game.shed();return}const key={ArrowUp:'W',ArrowDown:'S',ArrowLeft:'A',ArrowRight:'D',}[e.code]||Object.keys(movement).find(a=>keyFor(a)===e.code);if(key){e.preventDefault();game.move(key);showFirstMove()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});window.addEventListener('blur',pause);

let unlockToastTimer=null;
function showUnlockToast(lines){
 const box=$('unlockToast');
 if(!box||!lines.length)return;
 box.innerHTML='<strong>'+(isEn()?'Achievement Unlocked':'Desbloqueo obtenido')+'</strong>'+lines.join('<br>');
 box.hidden=false;
 game?.playEffect?.('record');
 if(typeof clearTimeout==='function'&&unlockToastTimer)clearTimeout(unlockToastTimer);
 unlockToastTimer=setTimeout(()=>{box.hidden=true;},4200);
}
let idleCursorTimer=null;
document.addEventListener('mousemove',()=>{
 document.body.classList?.remove?.('idle-cursor');
 if(typeof clearTimeout==='function'&&idleCursorTimer)clearTimeout(idleCursorTimer);
 if(mode==='playing')idleCursorTimer=setTimeout(()=>{if(mode==='playing')document.body.classList?.add?.('idle-cursor');},2600);
});
document.addEventListener('click',e=>{if(e.target.closest('button')&&game)game.playEffect('menu')});
$('difficulty').addEventListener('change',()=>game?.playEffect('menu'));

function routeMap(cells){
 if(!Array.isArray(cells)||!cells.length)return '';
 const vertices=cells.filter(n=>Number.isInteger(n)&&n>=0&&n<729).slice(-64).map(n=>{
   const x=n%9,y=Math.floor(n/9)%9,z=Math.floor(n/81);return (55+5*(x-z))+','+(54+2*(x+z)-5*y);
 });
 return '<svg width="110" height="90" viewBox="0 0 110 90" role="img" aria-label="Últimos pasos de la anaconda"><polyline fill="none" stroke="#99dcbf" stroke-width="2" points="'+vertices.join(' ')+'"/></svg>';
}
function recordProgress(event,cleared=false,recheckOnly=false){
 if(lastTraining||session?.trainingRoom)return '';
 const exp=expeditionCatalog();
 const stats=prefs.stats=prefs.stats||{};
 if(!recheckOnly){
   const kind=session?.kind;
   if(!cleared||kind==='campaign'||kind==='puzzle'||((kind==='rogue'||kind==='daily')&&session.index===4))stats.totalRuns=(stats.totalRuns||0)+1;
   stats.totalOrbs=(stats.totalOrbs||0)+(Number(event.orbs)||0);
   stats.totalScore=(stats.totalScore||0)+(Number(event.score)||0);
   stats.totalTime=(stats.totalTime||0)+(Number(event.time)||0);
   stats.totalMolts=(stats.totalMolts||0)+(Number(event.moltsUsed)||0);
   stats.bestCombo=Math.max(stats.bestCombo||0,Number(event.maxCombo)||0);
   if(!session&&!lastTraining)stats.bestSurvivalOrbs=Math.max(stats.bestSurvivalOrbs||0,Number(event.orbs)||0);
   if(kind==='tower'&&cleared)stats.bestTowerFloor=Math.max(stats.bestTowerFloor||0,session.index+1);
   if(kind==='rogue'&&cleared&&session.index===4){
     stats.rogueWins=(stats.rogueWins||0)+1;
     const asc=session.ascension||0;
     stats.maxAscensionWon=Math.max(stats.maxAscensionWon||0,asc);
     if(asc>=(prefs.maxAscensionUnlocked||0)&&asc<5)prefs.maxAscensionUnlocked=asc+1;
   }
   if(kind==='daily'){
     prefs.dailyBest=prefs.dailyBest||{};
     const total=cleared?(session.total||0):(session.total||0)+(Number(event.score)||0);
     prefs.dailyBest[session.date]=Math.max(prefs.dailyBest[session.date]||0,total);
     if(cleared&&session.index===4)stats.dailiesCompleted=(stats.dailiesCompleted||0)+1;
   }
   if(event.extracted)stats.extractions=(stats.extractions||0)+1;
 }
 const {newAchievements,newSkins}=exp.evaluateUnlocks(stats,prefs);
 save();
 const lines=[...newAchievements.map(([,t])=>'★ Logro desbloqueado: '+t),...newSkins.map(([,n])=>'◈ Escama desbloqueada: '+n)];
 if(lines.length)showUnlockToast(lines);
 return lines.length?'<div class="badge-unlock">'+lines.join('<br>')+'</div>':'';
}
function recordRun(event){
 if(prefs.checkpoint?.id===activeId)delete prefs.checkpoint;
 const entry={score:event.score,orbs:event.orbs,length:event.length,time:event.time,reason:event.message,trail:event.trail,
 kind:session?.kind||'survival',level:session?.index,version:'1.0',training:lastTraining||!!session?.trainingRoom,seed:runSeedValue,speed:$('difficulty').value};
 prefs.history=[entry,...(Array.isArray(prefs.history)?prefs.history:[])].slice(0,25);
 save();
}
function extractRun(){
 const state=game.state();
 if(mode!=='paused'||state.normalOrbs<3)return;
 const result=game.extract();
 recordRun(result);
 const unlockHtml=recordProgress({...result,extracted:true},false);
 mode='over';
 dialog('Expedición completada',unlockHtml+'<p>Orbes recogidos: '+result.orbs+' · Bono de extracción: +'+result.bonus+' · Puntos asegurados: '+result.score+'</p>',
 [['Otra expedición',retryMode,true],['Menú',menu]]);
}
$('history').onclick=()=>{
 const rows=(Array.isArray(prefs.history)?prefs.history:[]).map(r=>{
 const tag=r.training?'Práctica':modeNames[r.kind]||'Supervivencia';
 const escape=value=>String(value??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 return '<li><strong>'+escape(tag)+(Number.isInteger(r.level)?' · '+(r.level+1):'')+'</strong> · '+Number(r.score)+' puntos · '+Number(r.time)+' s<br>'+escape(r.reason)+' · '+Number(r.orbs)+' orbes · longitud '+Number(r.length)+' · ritmo '+escape(r.speed)+' · semilla '+escape(r.seed||'—')+' · v'+escape(r.version||'anterior')+routeMap(r.trail)+'</li>';
 });
 dialog('Tus expediciones',rows.length?'<ol>'+rows.join('')+'</ol>':'<p>Aquí aparecerán tus partidas terminadas.</p>',[['Volver',menu,true]]);
};
window.addEventListener('gamepaddisconnected',pause);
let padHeld=[],currentPad=null;
function rumble(force,time){
 if(!prefs.vibration)return;
 try{currentPad?.vibrationActuator?.playEffect('dual-rumble',{duration:time,strongMagnitude:force,weakMagnitude:force*.5})?.catch(()=>{});}catch{}
}
function readPad(){
 let pad;
 try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{pad=null}
 if(Boolean(currentPad)!==Boolean(pad)){
   document.body.dataset.controller=pad?'pad':'keyboard';
   $('padHelp').hidden=!pad;
 }
 currentPad=pad;
 if(pad){
 const down=pad.buttons.map(b=>b.pressed);
 const ax=pad.axes?.[0]||0,ay=pad.axes?.[1]||0;
 if(Math.max(Math.abs(ax),Math.abs(ay))>.55)down[Math.abs(ax)>Math.abs(ay)?(ax<0?14:15):(ay<0?12:13)]=true;
 const press=i=>down[i]&&!padHeld[i];
 if(mode==='playing'){
 for(const [button,key] of [[12,'W'],[13,'S'],[14,'A'],[15,'D'],[4,'K'],[5,'J']])if(press(button)){game.move(key);showFirstMove();}
 if(press(2))game.undoPuzzle();if(press(3))game.shed();if(press(8))game.grandMolt();if(press(9))pause();
 }else{
 const items=[...document.querySelectorAll('button,select,input,summary')].filter(el=>el.offsetParent!==null&&!el.disabled);
 const idx=items.indexOf(document.activeElement);
 if(press(1)&&mode!=='paused'){
   if(mode==='settings')$('buttons').querySelector('button')?.click();
   else if(mode==='bindings')settings();
   else if(mode==='briefing'||mode==='cleared')selectMode();
   else menu();
 }
 if(items.length&&(press(12)||press(13)))items[(idx+(press(13)?1:-1)+items.length)%items.length].focus();
 const selected=document.activeElement,delta=Number(press(15))-Number(press(14));
 if(delta&&selected?.tagName==='SELECT'){
   selected.selectedIndex=Math.max(0,Math.min(selected.options.length-1,selected.selectedIndex+delta));selected.dispatchEvent(new Event('change'));
 }else if(delta&&selected?.matches('input[type=range],input[type=number]')){
   if(delta>0)selected.stepUp();else selected.stepDown();selected.dispatchEvent(new Event('input'));
 }
 if(press(0))selected?.click();
 if(mode==='paused'&&(press(1)||press(9)))resume();
 }
 padHeld=down;
 }else padHeld=[];
 requestAnimationFrame(readPad);
}
requestAnimationFrame(readPad);
