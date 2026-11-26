const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../web',name),'utf8');
function page(saved=new Map()){
  const byId=new Map(),calls={};
  const node=()=>({children:[],listeners:{},value:'',style:{},classList:{add(){}},
    addEventListener(k,f){this.listeners[k]=f},append(el){this.children.push(el)},replaceChildren(){this.children=[]},
    querySelector(){return this.children.find(el=>!el.disabled)},click(){this.onclick?.()},focus(){}});
  const id=k=>{if(!byId.has(k))byId.set(k,node());return byId.get(k)};
  const engine=vm.createContext({window:{}});
  vm.runInContext(source('engine/expeditions.js'),engine);
  id('world').contentWindow=engine.window;
  id('world').contentDocument={createElement:node,head:node()};
  id('world').contentWindow.VoxelAnaconda=new Proxy({}, {get:(_,k)=>(...args)=>{calls[k]=args;
    if(k==='state')return {normalOrbs:3,seedRanking:false};
    if(k==='checkpoint')return {version:1,proof:'paused'};
    if(k==='restoreCheckpoint')return args[0].proof==='paused';
  }});
  const handlers={};
  const document={getElementById:id,createElement:node,body:node(),addEventListener(k,f){handlers[k]=f}};
  const ctx=vm.createContext({document,window:{Expeditions:engine.window.Expeditions,addEventListener(){}},requestAnimationFrame(){},setTimeout:f=>f(),
    localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}});
  vm.runInContext(source('modes.js'),ctx);vm.runInContext(source('app.js'),ctx);
  id('world').listeners.load();id('play').onclick();
  const click=label=>{const b=id('buttons').children.find(el=>el.textContent.startsWith(label));assert.ok(b,label);b.onclick()};
  const win=()=>id('world').contentWindow.FlutterGame.postMessage(JSON.stringify({type:'roomWon',score:10,moves:11,time:4,orbs:3,length:5}));
  const key=(code,options={})=>handlers.keydown({code,repeat:false,target:{matches:()=>false},preventDefault(){},...options});
  return {id,click,win,calls,saved,key};
}
for(const [label,kind] of [['Campaña','campaign'],['Puzles','puzzle']])test(label+' unlocks next level through menu and result',()=>{
  const p=page();p.click(label);const levels=p.id('levels').children.filter(b=>b.onclick);
  assert.ok(levels[1].disabled);levels[0].onclick();p.click('Entrar');assert.equal(p.calls.setMission[0].kind,kind);
  p.win();assert.equal(JSON.parse(p.saved.get('va-pc-settings'))[kind+'Unlocked'],1);
  p.click('Siguiente nivel');p.click('Entrar');assert.equal(p.calls.setMission[0].index,1);
});
test('rogue carries chosen traits and score through five rooms',()=>{
  const p=page();p.click('Mutaciones');
  for(let i=0;i<5;i++){
    p.click('Entrar');assert.equal(p.calls.setMission[0].index,i);assert.equal(p.calls.setMission[0].traits.length,i);
    p.win();if(i<4){p.id('buttons').children[0].onclick();p.id('buttons').children[1].onclick()}
  }
  assert.match(p.id('content').innerHTML,/50 puntos/);
});
test('practice and survival start from the same local entry point',()=>{
  for(const practice of [false,true]){
    const p=page();p.click(practice?'Práctica':'Supervivencia');
    assert.equal(p.calls.configureRun[1],practice);assert.equal(p.calls.setMission[0],null);
  }
});


test('pause, reload and resume returns the player to the saved mission',()=>{
  const initial=page();initial.click('Campaña');initial.id('levels').children.find(b=>b.onclick).onclick();
  initial.click('Entrar');initial.id('pause').onclick();
  const saved=JSON.parse(initial.saved.get('va-pc-settings')).checkpoint;
  assert.equal(saved.session.kind,'campaign');assert.equal(saved.data.proof,'paused');
  const reloaded=page(initial.saved);reloaded.click('Continuar partida guardada');
  assert.equal(reloaded.calls.restoreCheckpoint[0].proof,'paused');assert.equal(reloaded.id('pause').hidden,false);
  assert.deepEqual(reloaded.calls.setPaused,[false]);
});
test('a malformed preferences file falls back to the previous valid save',()=>{
  const saved=new Map([['va-pc-settings','{'],['va-pc-settings-backup',JSON.stringify({campaignUnlocked:1})]]);
  const p=page(saved);p.click('Campaña');assert.equal(p.id('levels').children.filter(b=>b.onclick)[1].disabled,false);
});
test('infinite tower, daily run and profile screen work through UI flows',()=>{
  const p=page();
  p.click('Torre infinita');p.click('Entrar');assert.equal(p.calls.setMission[0].kind,'tower');
  p.win();p.id('buttons').children[0].onclick();p.id('buttons').children[1].onclick();
  assert.equal(p.calls.setMission[0].route,1);p.click('Entrar');assert.equal(p.calls.setMission[0].index,1);

  p.click('Volver a los modos');
  p.click('Expedición diaria');p.click('Entrar');
  assert.equal(p.calls.setMission[0].kind,'daily');
  assert.equal(p.calls.setSpeed[0],2);

  p.click('Volver a los modos');
  p.click('Perfil');
  assert.match(p.id('content').innerHTML,/Escamas de la Anaconda/);
  assert.match(p.id('content').innerHTML,/Logros/);
});
test('reloading each daily choice preserves its stage and counts the room once',()=>{
  let p=page();
  p.click('Expedición diaria');
  p.click('Entrar');
  p.win();
  const saved=()=>JSON.parse(p.saved.get('va-pc-settings'));
  assert.deepEqual(Object.values(saved().dailyBest),[10]);
  for(const stage of ['mutation','route']){
    assert.equal(saved().checkpoint.stage,stage);
    p=page(p.saved);
    p.click('Continuar partida guardada');
    p.id('buttons').children[0].onclick();
  }
  p=page(p.saved);
  p.click('Continuar partida guardada');
  p.click('Entrar');
  assert.equal(p.calls.setMission[0].traits.length,1);
  assert.equal(p.calls.setMission[0].index,1);
  p.win();
  assert.deepEqual(Object.values(saved().dailyBest),[20]);
});
test('practice and training chambers do not modify career stats or unlock achievements',()=>{
  const p=page();
  p.click('Práctica');
  p.id('world').contentWindow.FlutterGame.postMessage(JSON.stringify({type:'gameOver',message:'wall',score:5000,best:5000,newRecord:true,length:20,moves:50,orbs:40,time:60,maxCombo:6,trail:[]}));
  p.click('Menú');p.id('play').onclick();
  p.click('Cámaras de entrenamiento');
  p.id('buttons').children[0].onclick();
  p.click('Entrar');
  p.win();
  const saved=JSON.parse(p.saved.get('va-pc-settings'));
  assert.equal(saved.stats,undefined);
  assert.equal(saved.achievements,undefined);
});

test('mode selector uses the current parent catalog when the frame catalog lacks dailyInfo',()=>{
 const p=page();
 p.id('world').contentWindow.Expeditions={...p.id('world').contentWindow.Expeditions,dailyInfo:undefined};
 p.click('Volver');
 p.id('play').onclick();
 p.click('Campaña');
 p.id('levels').children.find(b=>b.onclick).onclick();
 p.click('Entrar');
 assert.equal(p.calls.setMission[0].kind,'campaign');
 p.click('Volver a los modos');
 p.click('Expedición diaria');
 p.click('Entrar');
 assert.equal(p.calls.setMission[0].kind,'daily');
});

for(const [label,kind] of [['Campaña','campaign'],['Puzles','puzzle']])test('Q advances the cleared '+kind+' level only once',()=>{
  const p=page();p.click(label);p.id('levels').children.find(b=>b.onclick).onclick();p.click('Entrar');
  p.key('KeyQ');assert.equal(p.calls.setMission[0].index,0);
  p.win();
  p.key('KeyQ',{repeat:true});assert.match(p.id('title').textContent,/Extracción completa/);
  p.key('KeyQ');assert.ok(p.id('buttons').children.some(b=>b.textContent.startsWith('Entrar')));
  p.key('KeyQ',{repeat:true});assert.equal(p.calls.setMission[0].index,0);
  p.key('KeyQ');assert.equal(p.calls.setMission[0].index,1);
});

test('Steam PC polish: bilingual EN/ES switch, camera shake toggle and unlock toast',()=>{
  const p=page();
  p.click('Volver');
  p.id('settings').onclick();
  p.id('lang').value='en';
  p.id('lang').onchange();
  assert.deepEqual(p.calls.setLanguage,['en']);
  assert.equal(p.id('play').textContent,'Choose game mode');
  p.id('shake').checked=false;
  p.id('shake').oninput();
  assert.deepEqual(p.calls.setShake,[false]);

  // Switch back to ES and verify achievement unlock triggers toast
  p.id('lang').value='es';
  p.id('lang').onchange();
  p.click('Listo');
  p.id('play').onclick();
  p.click('Expedición diaria');
  for(let i=0;i<5;i++){
    p.click('Entrar');
    p.win();
    if(i<4){p.id('buttons').children[0].onclick();p.id('buttons').children[0].onclick();}
  }
  assert.match(p.id('unlockToast').innerHTML,/Expedicionario del día/);
});

test('closing on the campaign result preserves the next briefing and keyboard entry',()=>{
 const p=page();p.id('quickPlay').onclick();p.key('KeyQ');p.win();
 const reload=page(p.saved);reload.id('quickPlay').onclick();reload.key('KeyQ');
 assert.equal(reload.calls.setMission[0].kind,'campaign');
 assert.equal(reload.calls.setMission[0].index,1);
});
