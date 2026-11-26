function expeditionCatalog(){
 const catalog=window.Expeditions||frame.contentWindow.Expeditions;
 if(!catalog||typeof catalog.dailyInfo!=='function'){
   throw new Error('El catálogo de niveles está incompleto. Recarga esta edición del juego.');
 }
 return catalog;
}
let session=null;
const modeNames={campaign:'La expedición',rogue:'Las mutaciones',tower:'Torre infinita',daily:'Expedición diaria',puzzle:'Cuerpo y espacio'};
function selectMode(){
 mode='selection';
 const exp=expeditionCatalog(),en=prefs.lang==='en';
 const daily=exp.dailyInfo();
 const dailyBest=prefs.dailyBest?.[daily.date];
 const bestTower=prefs.stats?.bestTowerFloor;
 const cMedals=exp.countMedals?.(prefs,'campaign')||0, pMedals=exp.countMedals?.(prefs,'puzzle')||0;
 dialog(en?'Choose how to play':'Elige cómo jugar',
  en?'<p>Explore the 36-chamber campaign, climb the Infinite Tower, compete in the Daily Run or solve spatial puzzles at your own pace.</p>'
    :'<p>Explora la campaña, asciende la Torre infinita, compite en la diaria o resuelve puzles a tu ritmo.</p>',[
 ...(prefs.checkpoint?[[(en?'Continue saved run':'Continuar partida guardada')+(prefs.checkpoint.savedAt?' · '+new Date(prefs.checkpoint.savedAt).toLocaleTimeString(en?'en':'es',{hour:'2-digit',minute:'2-digit'}):''),continueRun,true]]:[]),
 [(en?'Campaign · ':'Campaña · ')+exp.chambers.length+(en?' chambers':' niveles')+(cMedals?' · ★'+cMedals:''),()=>levelMap('campaign'),true],
 [(en?'Infinite Tower':'Torre infinita')+(bestTower?(en?' · best F':' · récord P')+bestTower:(en?' · endless':' · sin límite')),()=>startMission('tower',0)],
 [(en?'Mutations · five rooms':'Mutaciones · cinco salas'),()=>startMission('rogue',0)],
 [(en?'Daily Expedition · ':'Expedición diaria · ')+daily.date+(dailyBest?' ('+dailyBest+' pts)':''),startDaily],
 [(en?'Puzzles · ':'Puzles · ')+exp.puzzles.length+(en?' turn-based':' por turnos')+(pMedals?' · ★'+pMedals:''),()=>levelMap('puzzle')],
 [(en?'Survival · endless arena':'Supervivencia · sin salida'),()=>{session=null;play()}],
 [(en?'Profile · Scales & achievements':'Perfil · Escamas y logros'),profileMenu],
 [(en?'Training chambers':'Cámaras de entrenamiento'),trainingRooms],
 [(en?'Practice':'Práctica'),()=>{session=null;play(true)}],
 [(en?'Back':'Volver'),menu]]);
}
function trainingRooms(){
 mode='selection';
 dialog('Cámaras de entrenamiento','<p>Practica cualquier mecánica libremente. Las cámaras de entrenamiento y el modo Práctica no alteran tus estadísticas ni logros.</p>',
 [[1,'Altura · Dosel'],[3,'Compuertas · Las esclusas'],[7,'Presión · Contrapeso'],[14,'Memoria · Eclipse'],[19,'Gran muda · El vivero']].map(([i,label])=>[label,()=>startMission('campaign',i,true)]).concat([['Volver',selectMode]]));
}
function levelMap(kind){
 mode='selection';
 const data=expeditionCatalog();
 const levels=kind==='puzzle'?data.puzzles:data.chambers;
 const limit=Math.min(Number(prefs[kind+'Unlocked'])||0,levels.length-1);
 dialog(isEn()?(kind==='puzzle'?'Spatial puzzles':'Campaign'):modeNames[kind],'<div id="levels"></div>',[[isEn()?'Back':'Volver',selectMode]]);
 const list=$('levels');
 levels.forEach(([name,,brief],i)=>{
   if(kind==='campaign'&&i%6===0){const h=document.createElement('h3');h.textContent=data.sectors[i/6];list.append(h)}
   if(kind==='puzzle'&&i%5===0){const h=document.createElement('h3');h.textContent=data.puzzleChapters[i/5];list.append(h)}
   const b=document.createElement('button');b.textContent=(i+1)+'. '+name;b.title=brief;
   if(prefs.medals?.[kind+'-'+i])b.textContent+=' ★';
   const best=prefs.levelBest?.[kind+'-'+i];
   if(best)b.textContent+=' · '+(kind==='puzzle'?best.moves+' pasos':best.time+' s');
   b.disabled=i>limit;b.onclick=()=>startMission(kind,i);list.append(b);
 });
 list.querySelector('button:not(:disabled)')?.focus();
}
function startMission(kind,index,trainingRoom=false,ascension=0){
 session={kind,index,trainingRoom,seed:Number($('seed').value)>>>0||Math.floor(Math.random()*0xffffffff),route:0,traits:[],total:0,ascension};
 briefing();
}
function startDaily(){
 const info=expeditionCatalog().dailyInfo();
 session={kind:'daily',date:info.date,index:0,trainingRoom:false,seed:info.seed,route:0,traits:[],total:0,ascension:0};
 briefing();
}
function blueprint(){return expeditionCatalog().room(session.kind,session.index,session.route,session.seed,session.traits||[],session.ascension||0)}
function briefing(){
 mode='briefing';const data=blueprint(),exp=expeditionCatalog(),asc=session.ascension||0,diff=data.difficulty;
 const extra=session.kind==='puzzle'?'Modo por turnos: cada tecla avanza 1 casilla y Z deshace el último paso. Medalla en '+data.par+' pasos o menos.':
 session.kind==='tower'?'Piso '+(session.index+1)+(data.guardian?' (Guardián · ×2 pts)':data.riskBonus>1?' (Ruta de riesgo · ×1.5 pts)':'')+' · '+session.total+' pts acumulados.':
 (session.kind==='rogue'||session.kind==='daily')?'Sala '+(session.index+1)+' de 5 · '+session.total+' puntos acumulados.'+(session.kind==='daily'?' · Semilla '+session.date:''):
 'Nivel '+(session.index+1)+' de '+exp.chambers.length+'.';
 const scaleParts=diff&&session.kind!=='puzzle'?[
   'Rango '+diff.tierLabel,
   diff.speedScale!==1?'ritmo '+(diff.speedScale>1?'+':'')+Math.round((diff.speedScale-1)*100)+'%':'',
   diff.scoreScale>1?'bono ×'+diff.scoreScale.toFixed(2):''
 ].filter(Boolean):[];
 const scaleNote=scaleParts.length?'<p><strong>Escalado dinámico</strong> · '+scaleParts.join(' · ')+' · '+data.fruit.length+' frutos.</p>':'';
 const ascNote=asc>0?'<p><strong>Ascensión '+asc+'</strong> · +'+(asc*25)+'% puntos, +'+(asc*8)+'% velocidad'+(asc>=2?', pilares extra':'')+(asc>=3?', esclusas rápidas':'')+(asc>=4?', eclipses periódicos':'')+'.</p>':'';
 const mutations=session.traits.map(key=>exp.traits[key].split(' · ')[0]);
 const loadout=mutations.length?'<p>Mutaciones activas · '+mutations.join(', ')+'</p>':'';
 const mechanics=data.gates.length?'<p><strong>Compuertas 3×3</strong> · Cada pared divisoria tiene una amplia ventana central: <strong>verde</strong> = paso libre, <strong>ámbar</strong> = va a cerrarse, <strong>rojo</strong> = bloqueada.</p>':'';
 const membranes=data.barriers.length?'<p><strong>Membranas y Gran muda</strong> · Los frutos protegidos por una barrera roja cuestan 1 segmento de cola (pulsa <kbd>M</kbd> cerca o crúzalos con longitud ≥ 3). Cuando se ilumine Gran muda, pulsa <kbd>Y</kbd> para dejar tu piel sobre una placa.</p>':'';
 const switches=data.plates.length?'<p><strong>Placas de presión ('+data.plates.length+')</strong> · Al recoger todos los frutos aparece el portal bloqueado en violeta. Avanza en fila sobre '+(data.plates.length===1?'la placa violeta':'las '+data.plates.length+' placas violetas')+' para cubrirlas a la vez con tu cuerpo (o piel): el portal se pondrá <strong>verde</strong> y podrás entrar.</p>':'';
 const exitNote=data.plates.length?'<p>Entra en el portal cuando brille en verde para extraer toda la serpiente.</p>':'<p>Recoge los frutos ámbar uno a uno y entra en el portal verde que aparecerá al final.</p>';
 const actions=[[isEn()?'Enter · Q':'Entrar · Q',()=>play(),true,'Q'],[isEn()?'Back to modes':'Volver a los modos',selectMode]];
 if((session.kind==='rogue'||session.kind==='tower')&&session.index===0&&(prefs.maxAscensionUnlocked||0)>0){
   const maxA=prefs.maxAscensionUnlocked;
   actions.push(['Ascensión '+asc+' (cambiar)',()=>{session.ascension=(asc+1)%(maxA+1);briefing()}]);
 }
 if(isEn()){
   const objective='Collect '+data.fruit.length+' amber fruit, then enter the green exit.';
   const instructions=[objective];
   if(data.gates.length)instructions.push('Cross a gate while its frame is green.');
   if(data.plates.length)instructions.push('Keep '+data.plates.length+' purple pressure plates covered with your body as you enter the portal.');
   if(data.barriers.length)instructions.push('Break red membranes with M or cross them with at least three segments. Each costs one segment.');
   if(data.eclipse)instructions.push('Memorize the fruit before the eclipse hides your guides.');
   if(session.kind==='puzzle')instructions.push('Move one cell per keypress. Z undoes a move. Medal target: '+data.par+' moves.');
   const up=keyCaption('J'),down=keyCaption('K');
   return dialog(data.name,'<p>'+instructions.join(' ')+'</p><p>'+up+' to climb · '+down+' to descend.</p>',actions);
 }
 if(session.kind==='campaign'&&session.index===0){
   return dialog(data.name,'<p>Recoge los cuatro frutos ámbar. Están a tu misma altura. Al recoger el último, entra en el portal verde.</p><p>Muévete con '+['W','A','S','D'].map(keyCaption).join(' ')+' o las flechas. La serpiente sigue avanzando después del primer paso.</p>',actions);
 }
 dialog(data.name,loadout+scaleNote+ascNote+'<p>'+data.brief.replace(/\b[JK]\b/g,k=>keyCaption(k))+'</p>'+mechanics+membranes+switches+'<p>'+extra+'</p>'+exitNote,actions);
}
function showChoice(stage,unlockHtml=''){
 const exp=expeditionCatalog();
 const {kind,index,seed,traits}=session,asc=session.ascension||0;
 const tower=kind==='tower';
 mode='cleared';
 prefs.checkpoint={stage,id:activeId,session:{...session,traits:[...traits]},speed:$('difficulty').value,savedAt:Date.now()};
 save();
 if(stage==='mutation'){
   const choices=exp.offers(seed,tower?index:index-1,traits);
   dialog('Elige una mutación',unlockHtml+'<p>'+session.total+' puntos acumulados.</p>',
     choices.map(([key,label])=>[label,()=>{session.traits.push(key);showChoice('route')}]));
   return;
 }
 dialog(tower?'Elige ruta al piso '+(index+1):'Elige la siguiente sala',unlockHtml+'<p>Escoge por dónde continuar.</p>',[0,1].map(route=>{
   const room=exp.room(kind,index,route,seed,traits,asc);
   return [room.name+' · '+room.brief,()=>{
     session.route=route;
     prefs.checkpoint={...prefs.checkpoint,stage:'briefing',session:{...session}};
     save();
     briefing();
   }];
 }));
}
function finishRoom(event){
 if(!session||mode!=='playing')return;
 mode='cleared';session.total+=event.score;recordRun({...event,message:'Extracción completa'});
 const {kind,index}=session,exp=expeditionCatalog();
 const last=kind==='campaign'?exp.chambers.length-1:kind==='puzzle'?exp.puzzles.length-1:4;
 if(kind==='campaign'&&index===last&&!session.trainingRoom)prefs.campaignCompleted=1;
 if(kind==='puzzle'&&index===last&&!session.trainingRoom)prefs.puzzleCompleted=1;
 const unlockHtml=typeof recordProgress==='function'?recordProgress(event,true):'';

 if(kind==='tower'||((kind==='rogue'||kind==='daily')&&index<4)){
   session.index++;
   showChoice(kind==='tower'&&session.index%2===0?'route':'mutation',unlockHtml);
   return;
 }
 const finale=kind==='campaign'&&index===last?'<p>Las esclusas se abren. La última escama cruza la baliza y los seis sectores quedan conectados.</p>':'';
 if(kind!=='rogue'&&kind!=='daily'&&!session.trainingRoom){prefs[kind+'Unlocked']=Math.max(Number(prefs[kind+'Unlocked'])||0,Math.min(index+1,last));save()}
 const medal=kind==='puzzle'?event.moves<=blueprint().par:kind==='campaign'&&event.savesUsed===0;
 const key=kind+'-'+index;
 if(kind!=='rogue'&&kind!=='daily'&&!session.trainingRoom){
   const previous=prefs.levelBest?.[key]||{};
   prefs.levelBest={...prefs.levelBest,[key]:{time:Math.min(previous.time??Infinity,event.time),moves:Math.min(previous.moves??Infinity,event.moves)}};
   save();
 }
 if(medal&&!session.trainingRoom){prefs.medals={...prefs.medals,[kind+'-'+index]:true};save();}
 const finalUnlock=typeof recordProgress==='function'?recordProgress(event,true,true):'';
 const actions=[];
 if(session.trainingRoom)actions.push([isEn()?'Another training chamber':'Otra cámara',trainingRooms,true]);
 if(index<last&&!session.trainingRoom){
   const nextSession={...session,index:index+1,total:0,traits:[...session.traits]};
   prefs.checkpoint={stage:'briefing',id:activeId,session:nextSession,speed:$('difficulty').value,savedAt:Date.now()};
   save();
   actions.push([isEn()?'Next level · Q':'Siguiente nivel · Q',()=>{session=nextSession;briefing()},true,'Q']);
 }
 if(kind==='campaign'||kind==='puzzle')actions.push([isEn()?'Level map':'Mapa',()=>levelMap(kind)]);
 actions.push([isEn()?'Game modes':'Modos',selectMode]);
 if(isEn()){
   return dialog(index===last?'Expedition complete':'Extraction complete','<p>'+event.length+' segments rescued · '+event.moves+' moves · '+event.score+' points.</p>'+routeMap(event.trail),actions);
 }
 dialog(kind==='campaign'&&index===last?'El Trono de Ámbar despierta':index===last?modeNames[kind]+' · completado':'Extracción completa',
 finale+(unlockHtml||finalUnlock)+'<p>'+event.length+' segmentos a salvo · '+event.moves+' movimientos · '+(kind==='rogue'||kind==='daily'?session.total:event.score)+' puntos.</p>'+(medal?'<p>★ '+(kind==='puzzle'?'Ruta eficiente':'Extracción sin rescate')+'</p>':'')+routeMap(event.trail),actions);
}
function profileMenu(){
 mode='selection';
 const exp=expeditionCatalog();
 exp.evaluateUnlocks(prefs.stats||{},prefs);
 const s=prefs.stats||{}, equipped=prefs.skin||'jade';
 const cMedals=exp.countMedals(prefs,'campaign'), pMedals=exp.countMedals(prefs,'puzzle');
 const achDone=Object.keys(prefs.achievements||{}).length;
 const statsHtml=`<div class="stats-grid">
   <div class="stat-card"><small>Campaña ★</small><b>${cMedals}/${exp.chambers.length}</b></div>
   <div class="stat-card"><small>Puzles ★</small><b>${pMedals}/${exp.puzzles.length}</b></div>
   <div class="stat-card"><small>Torre récord</small><b>P${s.bestTowerFloor||0}</b></div>
   <div class="stat-card"><small>Mejor racha</small><b>×${s.bestCombo||0}</b></div>
   <div class="stat-card"><small>Ascensión</small><b>${s.maxAscensionWon||0}/5</b></div>
   <div class="stat-card"><small>Orbes totales</small><b>${s.totalOrbs||0}</b></div>
 </div>`;
 const skinsHtml='<h3>Escamas de la Anaconda</h3><div class="skin-grid" id="skinGrid"></div>';
 const achHtml=`<h3>Logros (${achDone}/${exp.achievements.length})</h3><div class="ach-list">`+
   exp.achievements.map(([id,title,desc])=>{
     const ok=!!prefs.achievements?.[id];
     return `<div class="ach-row ${ok?'unlocked':''}"><span>${ok?'★':'○'}</span><div><strong>${title}</strong><small>${desc}</small></div></div>`;
   }).join('')+'</div>';
 dialog('Perfil del explorador',statsHtml+skinsHtml+achHtml,[['Modos',selectMode,true],['Menú',menu]]);
 const grid=$('skinGrid');
 exp.skins.forEach(([id,name,desc,colors])=>{
   const unlocked=!!prefs.unlockedSkins?.[id];
   const btn=document.createElement('button');
   btn.className='skin-card'+(equipped===id?' equipped':'');
   btn.disabled=!unlocked;
   const swatch=document.createElement('div');
   swatch.className='skin-swatch';
   swatch.style.background=`linear-gradient(90deg,${colors.c2d[0]},${colors.c2d[1]})`;
   const title=document.createElement('strong');
   title.textContent=name+(equipped===id?' · Equipada':'');
   const info=document.createElement('small');
   info.textContent=unlocked?desc:'Bloqueada · '+desc;
   btn.append(swatch,title,info);
   btn.onclick=()=>{prefs.skin=id;apply();save();profileMenu()};
   grid.append(btn);
 });
}
function retryMode(){
 if(session?.kind==='rogue')startMission('rogue',0,false,session.ascension||0);
 else if(session?.kind==='tower')startMission('tower',0,false,session.ascension||0);
 else if(session?.kind==='daily')startDaily();
 else play(!session&&lastTraining);
}
