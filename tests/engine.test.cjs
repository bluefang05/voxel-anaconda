const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

// Run the actual bundled game with only its browser/audio surface stubbed.
const html = fs.readFileSync(path.join(__dirname, '../web/engine/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const noop = () => {};
function game(storage = new Map()) {
  const elements = new Map();
  const context2d = new Proxy({}, { get: (target, key) => target[key] || noop });
  context2d.createRadialGradient = context2d.createLinearGradient =
    () => ({ addColorStop: noop });
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      style: {}, classList: { add: noop, remove: noop },
      querySelector: element, getContext: () => context2d,
    });
    return elements.get(id);
  }
  const messages=[];
  const sandbox = {
    URL, performance:{now:()=>0}, innerWidth: 800, innerHeight: 360, devicePixelRatio: 1,
    document: { getElementById: element, documentElement: {dataset:{}} },
    window: { FlutterGame:{postMessage:raw=>messages.push(JSON.parse(raw))}, location: { href: 'https://game.test/assets/web/index.html' } },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    addEventListener: noop, requestAnimationFrame: noop,
    setTimeout: () => 1, clearTimeout: noop,
  };
  // Expose internals only inside the test VM, never in the shipped game.
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/engine/expeditions.js'),'utf8'),sandbox);
  vm.runInNewContext(script.replace(/\}\)\(\);\s*$/, `
    window.testGame={S,step,update,queue,flood,loop,directionIsSafe,headFrame,headPoint,headModel,camera,draw,updateTargetLocator,
      captureParts(direction){
        S.dir=direction;
        const parts=[];
        const oldCube=cube,oldSphere=sphere;
        cube=(p,C,size,fill)=>parts.push({kind:'block',p,size,fill});
        sphere=(p,C,size)=>parts.push({kind:'eye',p,size});
        try{headModel([4,4,4],camera());}
        finally{cube=oldCube;sphere=oldSphere;}
        const side=headFrame(direction).side;
        return parts.filter(part=>part.kind==='block').concat(
          parts.filter(part=>part.kind==='eye')
            .sort((a,b)=>dot(vsub(a.p,b.p),side)));
      }};
  })();`), sandbox);
  return { messages, elements, designs:sandbox.window.Expeditions, api: sandbox.window.VoxelAnaconda, ...sandbox.window.testGame };
}
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const sub = (a, b) => a.map((value, i) => value - b[i]);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('records are separated by starting speed and legacy record is preserved', () => {
  const storage = new Map([['voxel_anaconda_best', '900']]);
  const g = game(storage);
  assert.equal(g.S.legacyBest, 900);
  assert.equal(g.S.best, 0);
  g.api.setSpeed(1, 'Calm');
  g.S.score = 100;
  g.S.body = [[0,4,4],[1,4,4]];
  g.S.dir = [-1,0,0];
  g.step();
  assert.equal(storage.get('voxel_anaconda_08_best_speed_1.00'), '100');
  assert.equal(storage.get('voxel_anaconda_best'), '900');
  g.api.reset();
  g.api.setSpeed(2, 'Normal');
  assert.equal(g.S.best, 0);
  g.api.setSpeed(1, 'Calm');
  assert.equal(g.S.best, 100);
  g.queue([1,0,0]);
  g.api.setSpeed(8, 'Custom');
  assert.equal(g.api.state().baseSpeed, 1);
});

test('guide advances only after actual actions, can be dismissed and replayed', () => {
  const g = game();
  g.api.setGuideEnabled(true);
  assert.equal(g.S.guideStep, 0);
  g.queue([1,0,0]);
  assert.equal(g.S.guideStep, 0);
  g.step();
  assert.equal(g.S.guideStep, 1);
  g.queue([0,1,0]);
  g.step();
  assert.equal(g.S.guideStep, 2);
  const h=g.S.body[0];
  g.S.orb=[h[0],h[1]+1,h[2]];
  g.step();
  assert.equal(g.S.guideStep, 3);
  g.api.reset();
  assert.equal(g.S.guideStep, -1);
  g.api.setGuideEnabled(true);
  assert.equal(g.S.guideStep, 0);
  g.api.dismissGuide();
  assert.equal(g.S.guideStep, 3);
});

test('collision location is retained for feedback and cleared on restart', () => {
  const g=game();
  g.S.body=[[0,4,4],[1,4,4]];
  g.S.dir=[-1,0,0];
  g.step();
  assert.deepEqual(Array.from(g.S.impact),[-1,4,4]);
  assert.doesNotThrow(()=>g.draw());
  g.api.reset();
  assert.equal(g.S.impact,null);
  for(const kind of ['blessing','curse']){
    g.S.special={kind,p:[3,3,3],expiresAt:5};
    assert.doesNotThrow(()=>g.draw());
  }
});

test('tail collision respects pending growth and extra-life safe directions', () => {
  for (const growth of [0, 1]) {
    const g = game();
    g.S.body = [[4,4,4],[4,4,3],[5,4,3],[5,4,4]];
    g.S.dir = [1,0,0];
    g.S.orb = [2,2,2];
    g.S.pendingGrowth = growth;
    assert.equal(g.directionIsSafe([1,0,0]), growth === 0);
    g.step();
    assert.equal(g.S.over, growth > 0);
    assert.equal(new Set(g.S.body.map(p => p.join(','))).size, g.S.body.length);
  }
});

test('pause freezes movement, time and input; resume advances; reset clears state', () => {
  const g = game();
  g.queue([1,0,0]);
  g.api.setPaused(true);
  const before = JSON.stringify(g.api.state());
  g.queue([0,1,0]);
  g.update(1);
  assert.equal(g.S.t, 0);
  assert.equal(g.S.queued, null);
  assert.equal(JSON.stringify(g.api.state()), before);
  g.api.setPaused(false);
  g.update(.5);
  assert.equal(g.S.moves, 1);
  g.api.reset();
  assert.equal(g.S.moves, 0);
  assert.equal(g.S.score, 0);
  assert.equal(g.S.body.length, 2);
  assert.equal(g.S.started, false);
});

test('orb grows body and scores; wall ends game; extra life prevents death once', () => {
  const g = game();
  g.S.body = [[4,4,4],[3,4,4]];
  g.S.dir = [1,0,0];
  g.S.orb = [5,4,4];
  g.step();
  assert.equal(g.S.body.length, 3);
  assert.equal(g.S.normalOrbs, 1);
  assert.ok(g.S.score > 100);
  g.S.body = [[0,4,4],[1,4,4]];
  g.S.dir = [-1,0,0];
  g.S.extraLife = 1;
  g.step();
  assert.equal(g.S.over, false);
  assert.equal(g.S.extraLife, 0);
  assert.equal(g.S.awaitingLifeDirection, true);
  g.queue([-1,0,0]);
  assert.equal(g.S.awaitingLifeDirection, true);
  g.queue([0,1,0]);
  assert.equal(g.S.awaitingLifeDirection, false);
  g.S.dir = [-1,0,0];
  g.step();
  assert.equal(g.S.over, true);
});

for (const direction of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
  test(`head points along movement and keeps its shape: ${direction}`, () => {
    const g = game();
    const frame = g.headFrame(direction);
    const parts = g.captureParts(direction);
    const nose = parts.find(part => part.fill === '#e85b16');
    close(dot(sub(nose.p, [4,4,4]), direction), .38);
    for (const axis of [frame.forward, frame.side, frame.up]) close(dot(axis,axis), 1);
    close(dot(frame.forward,frame.side), 0);
    close(dot(frame.forward,frame.up), 0);
    close(dot(frame.up,frame.side), 0);
    const eyes = parts.filter(part => part.kind === 'eye');
    assert.equal(eyes.length, 2);
    close(Math.hypot(...sub(eyes[0].p, eyes[1].p)), .60);
    const jaw = parts.find(part => part.fill === '#f0d18a');
    close(dot(sub(jaw.p, [4,4,4]), frame.up), -.42);
    const baseline = g.captureParts([0,0,1]);
    parts.forEach((part, i) => parts.forEach((other, j) =>
      close(Math.hypot(...sub(part.p, other.p)),
        Math.hypot(...sub(baseline[i].p, baseline[j].p)))));
    g.S.dir = direction;
    assert.doesNotThrow(() => g.draw());
  });
}

test('queued horizontal and vertical turns track the actual movement, not the next key', () => {
  const g = game();
  g.S.orb = [1,1,1];
  g.api.move('D');
  for (const key of ['W','J','A','K','S','D']) {
    const beforeDirection = Array.from(g.S.dir.slice(0,3));
    const beforePosition = Array.from(g.S.body[0]);
    g.api.move(key);
    assert.deepEqual(Array.from(g.S.dir.slice(0,3)), beforeDirection);
    g.step();
    assert.equal(g.S.over, false);
    const movement = sub(Array.from(g.S.body[0]), beforePosition);
    g.headFrame(g.S.dir).forward.forEach((value, i) => close(value, movement[i]));
    const nose = g.captureParts(g.S.dir).find(part => part.fill === '#e85b16');
    close(dot(sub(nose.p, [4,4,4]), movement), .38);
  }
});

const directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
function missionGame(kind,index,route=0,traits=[],seed=3){
  const g=game();
  const config={kind,index,route,traits,seed};
  g.api.configureRun(config.seed,false);
  g.api.setMission(config);g.api.reset();
  return {...g,traits,design:g.designs.room(kind,index,route,config.seed,traits)};
}
test('Bosque mineral locates the fourth fruit through a pillar and clears the cue when visible',()=>{
  const g=missionGame('campaign',8);
  g.api.setPreview(false);
  g.S.orb=g.design.fruit[3];
  const marker=g.elements.get('hiddenTarget');
  function locate(){g.updateTargetLocator(g.camera());return !marker.hidden;}
  assert.ok(locate());
  assert.ok(Number.parseFloat(marker.style.left)>0 && Number.parseFloat(marker.style.left)<100);
  g.S.effect={kind:'blind',until:g.S.t+1};
  assert.equal(locate(),false);
  g.S.effect=null;
  g.S.portal=true;
  assert.ok(locate());
  g.S.obstacles=[];g.S.body=[[0,0,0]];
  assert.equal(locate(),false);
});
// Walk every objective with real inputs, growth, collision and exit rules.
// Aim for the plate farthest from the door first so the tail holds both.
function solveRoom(g,manual,useSkin=false){
  const goals=[...g.design.fruit,g.design.exit];
  for(const [index,target] of goals.entries()){
    const final=index===goals.length-1;
    const approach=g.design.approach||g.design.plates.slice().reverse();
    const waypoints=final?[...approach,target]:[target];
    const blocked=new Set(g.S.obstacles.filter(o=>!o.gate).map(o=>String(o.p)));
    const distance=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0);
    const seen=new Map();
    function search(body,dir,depth,moves){
      const head=body[0],goal=waypoints[0];
      if(distance(head,goal)>depth)return null;
      if(String(head)===String(goal)){
        let tail=body.slice(),path=moves.slice();
        for(const p of waypoints.slice(1)){
          if(tail.slice(0,-1).some(q=>String(q)===String(p)))return null;
          path.push(p.map((x,j)=>x-tail[0][j]));tail=[p,...tail.slice(0,-1)];
        }
        return path;
      }
      const key=(g.design.gates.length?moves.length+':':'')+body.join(';')+':'+dir;
      if(depth<=0||(seen.get(key)??-1)>=depth)return null;
      seen.set(key,depth);
      const options=directions.map(d=>({d,p:head.map((n,j)=>n+d[j])}))
        .sort((a,b)=>distance(a.p,goal)-distance(b.p,goal));
      for(const {d,p} of options){
        if(g.design.gates.some(q=>String(q)===String(p))){
          const speed=g.api.state().effectiveSpeed;
          const time=g.S.t+(moves.length+1)/speed;
          const period=g.designs.gatePeriodAt(g.design,index,0);
          const phase=(Math.floor(time/period)+(p[0]===2?1:3))%4;
          if(phase===0)continue;
        }
        if(g.design.bounds&&p.some((n,i)=>n<g.design.bounds[0][i]||n>g.design.bounds[1][i]))continue;
        if(dir&&d.every((x,j)=>x===-dir[j])||p.some(x=>x<0||x>8)||blocked.has(String(p)))continue;
        if(g.S.membranes.some(q=>String(q)===String(p)&&String(q)!==String(target)))continue;
        const growing=!final&&String(p)===String(target)&&!(g.traits||[]).includes('lean');
        if((growing?body:body.slice(0,-1)).some(q=>String(q)===String(p)))continue;
        const route=search([p,...body.slice(0,-1)],d,depth-1,[...moves,d]);if(route)return route;
      }
      return null;
    }
    let route=null;
    for(let limit=distance(g.S.body[0],waypoints[0]);limit<40&&!route;limit+=2){
      seen.clear();route=search(g.S.body,g.S.started?g.S.dir:null,limit,[]);
    }
    assert.ok(route,'no route to '+target);
    for(const [stepIndex,d] of route.entries()){
      if(useSkin&&final&&stepIndex===route.length-1){
        assert.ok(g.S.body.length>=8);assert.ok(g.api.grandMolt());
      }
      g.api.shed();g.queue(d);if(!manual)g.update((1-g.S.clock)/g.api.state().effectiveSpeed+1e-8);
      assert.equal(g.S.over,false,'collision going to '+target);
    }


  }
  const extractionFrames=Math.ceil(g.S.body.length*.12/.1)+2;
  for(let i=0;i<extractionFrames;i++)g.update(.1);
  const wins=g.messages.filter(e=>e.type==='roomWon');
  assert.equal(wins.length,1);assert.equal(wins[0].orbs,g.design.fruit.length);
  if(manual)assert.ok(wins[0].moves<=g.design.par,'moves '+wins[0].moves+' exceeded par '+g.design.par);
}
const catalog=game().designs;
test('campaign and puzzle catalogs provide Steam-scale counts',()=>{
  assert.equal(catalog.chambers.length,36);
  assert.equal(catalog.puzzles.length,30);
});
for(const [kind,count] of [['campaign',catalog.chambers.length],['puzzle',catalog.puzzles.length],['rogue',5]]){
  for(let i=0;i<count;i++)test(kind+' room '+(i+1)+' can be extracted',()=>{
    solveRoom(missionGame(kind,i,i%2),kind==='puzzle');
  });
}
test('puzzle waits for input and undo restores a collected objective',()=>{
  const g=missionGame('puzzle',0);g.queue([1,0,0]);g.update(3);
  assert.equal(g.S.moves,1);assert.equal(g.S.normalOrbs,1);
  assert.equal(g.api.undoPuzzle(),true);assert.equal(g.S.normalOrbs,0);
  assert.deepEqual(Array.from(g.S.orb),[5,4,4]);assert.equal(g.S.moves,0);
});
test('timed gate opens initially and closes on cycle, rogue mutations change play',()=>{
  const g=missionGame('campaign',3);g.queue([0,1,0]);g.update(.01);
  const gate=g.S.obstacles.find(o=>o.gate&&o.p[0]===2);
  assert.equal(gate.activeAt,Infinity);g.S.t=7.6;g.update(.01);assert.ok(gate.activeAt<=g.S.t);
  const r=missionGame('rogue',0,0,['shell','slow','lean']);assert.equal(r.S.extraLife,1);
  assert.ok(r.api.state().effectiveSpeed<r.api.state().baseSpeed);
  r.S.orb=[5,4,4];r.queue([1,0,0]);r.step();assert.equal(r.S.body.length,2);
});

test('two legal buffered turns survive a checkpoint and execute on consecutive steps',()=>{
  const g=game();g.api.configureRun(77,false);g.api.reset();
  g.queue([1,0,0]);g.queue([0,1,0]);g.queue([-1,0,0]);
  const snapshot=JSON.parse(JSON.stringify(g.api.checkpoint()));
  const restored=game();restored.api.configureRun(77,false);restored.api.reset();
  assert.equal(restored.api.restoreCheckpoint(snapshot),true);
  for(const engine of [g,restored]){
    engine.step();assert.deepEqual(Array.from(engine.S.dir),[0,1,0]);
    engine.step();assert.deepEqual(Array.from(engine.S.dir),[-1,0,0]);
  }
  assert.equal(JSON.stringify(g.api.checkpoint()),JSON.stringify(restored.api.checkpoint()));
});
test('checkpoint keeps timeless walls and puzzle undo after JSON round trip',()=>{
  for(const kind of ['campaign','puzzle']){
    const i=kind==='campaign'?3:0;
    const g=missionGame(kind,i);g.queue([1,0,0]);
    const saved=JSON.parse(JSON.stringify(g.api.checkpoint()));const r=missionGame(kind,i);
    assert.ok(r.api.restoreCheckpoint(saved));
    if(kind==='campaign')assert.ok(r.S.obstacles.every(o=>o.expiresAt===Infinity));
    else{assert.ok(r.api.undoPuzzle());assert.equal(r.S.moves,0)}
    saved.state.orb=[-1,4,4];assert.equal(r.api.restoreCheckpoint(saved),false);
  }
});
test('only pickups score and voluntary extraction grants its bonus exactly once',()=>{
  const g=game();g.S.orb=[1,1,1];g.queue([1,0,0]);g.step();assert.equal(g.S.score,0);
  g.S.normalOrbs=3;g.S.score=300;g.api.setPaused(true);
  assert.equal(g.api.extract().score,375);assert.equal(g.api.extract(),null);
});
test('spawn reachability respects a sealed corridor and recovers after the obstacle expires',()=>{
  const g=game();g.S.body=[[4,4,4]];const goal=[4,4,6];
  g.S.obstacles=directions.map(d=>({p:d.map((v,j)=>v+goal[j]),activeAt:0,expiresAt:1}));
  assert.equal(g.flood(0,goal),false);g.S.obstacles.pop();assert.equal(g.flood(0,goal),true);
});
test('the last interior fruit completes survival and sends one victory',()=>{
  const g=game(),last=[5,4,4];g.S.body=[[4,4,4]];
  for(let x=1;x<8;x++)for(let y=1;y<8;y++)for(let z=1;z<8;z++){
    const p=[x,y,z];if(String(p)!==String(last)&&String(p)!=='4,4,4')g.S.body.push(p);
  }
  g.S.dir=[1,0,0];g.S.orb=last;g.step();
  assert.ok(g.S.over);assert.equal(g.messages.filter(e=>e.type==='arenaWon').length,1);
});
test('tutorial suppresses random hazards, then enables them after dismissal',()=>{
  const g=game();g.api.setGuideEnabled(true);g.queue([1,0,0]);
  g.S.nextSpecialAt=g.S.nextObstacleAt=0;g.update(.1);assert.equal(g.S.special,null);
  g.api.dismissGuide();g.update(.1);assert.ok(g.S.special);
});
test('legacy records survive the scoring migration without entering the new board',()=>{
  const storage=new Map([['voxel_anaconda_best_speed_2.00','850']]);const g=game(storage);
  g.api.setSpeed(2);assert.equal(g.S.legacyBest,850);assert.equal(g.S.best,0);
  assert.equal(storage.get('voxel_anaconda_best_speed_2.00'),'850');
});

test('seeded simulation gives the same positions, time and scheduled events at 20 and 120 FPS',()=>{
  function run(fps){
    const g=game();g.api.configureRun(902,true);g.api.reset();g.queue([1,0,0]);
    for(let i=1;i<=fps;i++)g.loop(i*1000/fps);
    return g.api.checkpoint();
  }
  const slow=run(20),fast=run(120);
  assert.equal(slow.randomState,fast.randomState);
  assert.equal(slow.state.moves,fast.state.moves);
  assert.equal(JSON.stringify(slow.state.body),JSON.stringify(fast.state.body));
  close(slow.state.t,fast.state.t);
});

test('repeated growth and undo never alias a live body segment or exhaust the pool',()=>{
  const g=missionGame('puzzle',0);
  for(let i=0;i<850;i++){
    g.queue([1,0,0]);g.queue([0,0,1]);g.queue([1,0,0]);
    assert.equal(new Set(g.S.body).size,g.S.body.length);
    assert.equal(new Set(g.S.body.map(String)).size,g.S.body.length);
    assert.ok(g.api.undoPuzzle());assert.ok(g.api.undoPuzzle());assert.ok(g.api.undoPuzzle());
    assert.equal(g.S.moves,0);
    assert.deepEqual(Array.from(g.S.body[0]),[4,4,4]);
  }
});
test('extraction pulls every segment along the occupied route into the exit',()=>{
  const g=missionGame('puzzle',0);
  // A legitimate approach with the tail holding the plate next to the exit.
  const snapshot=g.api.checkpoint();
  snapshot.cursor=2;snapshot.state.normalOrbs=2;
  snapshot.state.body=[[6,4,5],[5,4,5],[5,4,4],[4,4,4]];
  snapshot.state.orb=[6,4,6];snapshot.state.dir=[0,0,1];snapshot.state.started=true;
  assert.ok(g.api.restoreCheckpoint(snapshot));
  g.queue([0,0,1]);assert.ok(g.S.evacuating);assert.ok(g.S.exitOpen);
  const before=g.S.body.map(p=>Array.from(p));
  g.update(.12);
  assert.equal(g.S.body.length,before.length-1);
  for(let i=0;i<g.S.body.length;i++)assert.deepEqual(Array.from(g.S.body[i]),before[i]);
  for(let i=0;i<20;i++)g.update(.12);
  assert.equal(g.messages.filter(e=>e.type==='roomWon').length,1);
  assert.ok(g.S.extracted);
});
test('mutation offers vary reproducibly and respect unique metabolism',()=>{
  const g=game();
  assert.equal(JSON.stringify(g.designs.offers(21,1,[])),JSON.stringify(g.designs.offers(21,1,[])));
  const sequences=new Set(Array.from({length:15},(_,seed)=>JSON.stringify(g.designs.offers(seed,1,[]))));
  assert.ok(sequences.size>2);
  assert.ok(g.designs.offers(21,1,['lean']).every(([key])=>key!=='lean'));
});

function longSnake(g){
 g.S.body=[[4,4,4],[3,4,4],[2,4,4],[2,4,3],[3,4,3],[4,4,3],[5,4,3],[6,4,3],[6,4,2],[5,4,2],[4,4,2]];
 g.S.prev=g.S.body.map(p=>p.slice());g.S.dir=[1,0,0];g.S.started=true;g.S.moltThreshold=11;
}
test('grand molt preserves head and neck, creates persistent collision and clears growth',()=>{
 const g=missionGame('campaign',0);longSnake(g);g.S.pendingGrowth=4;
 const head=String(g.S.body[0]),neck=String(g.S.body[1]);
 assert.ok(g.api.grandMolt());assert.equal(g.S.body.length,2);
 assert.equal(String(g.S.body[0]),head);assert.equal(String(g.S.body[1]),neck);
 assert.equal(g.S.pendingGrowth,0);assert.equal(g.S.obstacles.filter(o=>o.skin).length,9);
 assert.ok(g.S.obstacles.filter(o=>o.skin).every(o=>o.untilOrbs===Infinity));
 assert.equal(g.directionIsSafe([0,0,-1]),false);
 assert.ok(g.S.moltThreshold>=11&&g.S.moltThreshold<=25);
 assert.equal(g.api.grandMolt(),false);
 const r=missionGame('campaign',0);assert.ok(r.api.restoreCheckpoint(JSON.parse(JSON.stringify(g.api.checkpoint()))));
 assert.equal(r.S.obstacles.filter(o=>o.skin).length,9);
});
test('survival skin expires exactly after five new fruit pickups',()=>{
 const g=game();longSnake(g);g.S.normalOrbs=7;assert.ok(g.api.grandMolt());
 assert.ok(g.S.obstacles.every(o=>o.untilOrbs===12));
 g.S.body=[[4,4,4],[3,4,4]];g.S.dir=[1,0,0];g.S.orb=[5,4,4];
 g.S.normalOrbs=10;g.step();assert.equal(g.S.obstacles.filter(o=>o.skin).length,9);
 g.S.orb=[6,4,4];g.step();assert.equal(g.S.obstacles.filter(o=>o.skin).length,0);
});
test('molt threshold is seed reproducible and stays within 11 to 25',()=>{
 const thresholds=new Set();
 for(let seed=1;seed<=20;seed++){
   const g=game();g.api.configureRun(seed,false);g.api.reset();const threshold=g.S.moltThreshold;
   g.api.reset();assert.equal(g.S.moltThreshold,threshold);
   assert.ok(threshold>=11&&threshold<=25);thresholds.add(threshold);
 }
 assert.ok(thresholds.size>5);
});
test('grand molt is unavailable while paused, in puzzles, or without a safe next cell',()=>{
 const p=missionGame('puzzle',0);longSnake(p);assert.equal(p.api.grandMolt(),false);
 const g=game();longSnake(g);g.api.setPaused(true);assert.equal(g.api.grandMolt(),false);g.api.setPaused(false);
 g.S.obstacles=directions.filter(d=>String(d)!=='-1,0,0').map(d=>({p:d.map((v,i)=>v+g.S.body[0][i]),activeAt:0,expiresAt:Infinity}));
 assert.equal(g.api.grandMolt(),false);assert.equal(g.S.body.length,11);
});

test('vivero permits completing the chamber with a molt and auto-breaks membranes on contact',()=>{
  const g=missionGame('campaign',19);assert.equal(g.S.moltThreshold,8);solveRoom(g,false,true);
  assert.equal(g.S.moltsUsed,1);
  const m=missionGame('campaign',19);
  m.S.body=[[6,4,5],[6,4,4],[5,4,4]];m.S.dir=[0,0,1];m.S.started=true;m.S.orb=[6,4,6];
  m.step();assert.equal(m.S.over,false);assert.equal(m.S.membranes.length,1);
});

test('eclipse grants a sight window before hiding spatial guides',()=>{
  const g=missionGame('campaign',14);
  g.S.body=[[5,4,4],[4,4,4]];g.S.dir=[1,0,0];g.S.started=true;
  g.step();
  assert.equal(g.S.effect,null);
  assert.ok(g.S.pendingEclipseAt>0);
  g.update(2.6);
  assert.equal(g.S.effect?.kind,'blind');
});


test('automatic framing keeps all arena corners within tight margins and zooms in on puzzle bounds', () => {
  const g=game();g.api.setPreview(false);g.api.setAutoZoom(true);
  for(const yaw of [0,.7,1.5,3])for(const pitch of [.2,.6,1.1]){
    g.S.yaw=yaw;g.S.pitch=pitch;
    const C=g.camera();
    for(const x of [-.55,8.55])for(const y of [-.65,8.55])for(const z of [-.55,8.55]){
      const delta=sub([x,y,z],C.pos),depth=dot(delta,C.f);
      assert.ok(depth>0);
      assert.ok(Math.abs(dot(delta,C.r)*C.F/depth)<=800*.46+1e-6);
      assert.ok(Math.abs(dot(delta,C.u)*C.F/depth)<=360*.455+1e-6);
    }
  }
  const fullCam=g.camera();
  const pg=missionGame('puzzle',0);pg.api.setPreview(false);pg.api.setAutoZoom(true);
  assert.ok(pg.camera().dist<fullCam.dist);
  const before=g.camera().pos;g.api.setZoom(2.2);
  assert.deepEqual(g.camera().pos,before);
  g.api.setAutoZoom(false);assert.notDeepEqual(g.camera().pos,before);
});

test('in-play altitude coaching fires when aligning under an elevated target and perf telemetry responds',()=>{
  const g=game();g.api.setPreview(false);g.api.setLanguage('es');g.api.setControlLabels({J:'L'});
  g.S.body=[[5,4,4],[4,4,4]];g.S.dir=[1,0,0];g.S.started=true;g.S.orb=[6,6,4];
  g.step();
  assert.match(g.elements.get('eventToast').textContent,/Objetivo arriba.*L \(2\)/);
  const perf=g.api.perf();
  assert.equal(typeof perf.p50Ms,'number');
  assert.equal(typeof perf.fps,'number');
});

test('combo multiplier increases reward on consecutive pickups and expires after timeout',()=>{
  const g=game();g.S.body=[[4,4,4],[3,4,4]];g.S.dir=[1,0,0];g.S.started=true;
  g.S.orb=[5,4,4];g.step();
  assert.equal(g.S.combo,1);const first=g.S.score;
  g.S.orb=[6,4,4];g.step();
  assert.equal(g.S.combo,2);assert.ok(g.S.score-first>first);
  g.S.t=g.S.comboUntil+1;g.update(.05);
  assert.equal(g.S.combo,0);
});

test('new roguelite mutations alter alchemy, phasing, shedding, growth and unique offers',()=>{
  const a=missionGame('rogue',0,0,['alchemist']);
  a.S.special={kind:'curse',fate:1,p:[5,4,4],expiresAt:Infinity};
  a.S.body=[[4,4,4],[3,4,4]];a.S.dir=[1,0,0];a.S.started=true;a.step();
  assert.equal(a.S.score,300);assert.equal(a.S.effect,null);

  const p=missionGame('campaign',3,0,['phase']);
  p.S.body=[[1,4,4],[1,4,3],[1,4,2],[1,4,1]];p.S.dir=[1,0,0];p.S.started=true;
  for(const o of p.S.obstacles)if(o.gate&&o.p[0]===2)o.activeAt=0;
  p.step();assert.equal(p.S.over,false);assert.equal(p.S.body.length,2);

  const s=missionGame('rogue',0,0,['shedder']);
  assert.ok(s.S.moltThreshold<=21);
  longSnake(s);s.S.moltThreshold=7;assert.ok(s.api.grandMolt());assert.equal(s.S.score,250);

  const t=missionGame('rogue',0,0,['titan']);
  t.S.body=[[4,4,4],[3,4,4]];t.S.dir=[1,0,0];t.S.started=true;t.S.orb=[5,4,4];t.step();
  assert.equal(t.S.pendingGrowth,1);assert.ok(t.S.score>160);

  const owned=['lean','shedder','alchemist','phase'];
  assert.ok(s.designs.offers(17,2,owned).every(([k])=>!owned.includes(k)));
});

test('tower guardian, daily seed, skin switching and achievement unlocks work end to end',()=>{
  const g=game();
  const guardian=g.designs.room('tower',4,0,7);
  assert.equal(guardian.final,true);assert.equal(guardian.riskBonus,2);
  assert.match(guardian.name,/Guardián P5/);

  const d1=g.designs.dailyInfo('2026-11-25'), d2=g.designs.dailyInfo('2026-11-25'), d3=g.designs.dailyInfo('2026-11-26');
  assert.equal(d1.seed,d2.seed);assert.notEqual(d1.seed,d3.seed);

  g.api.setSkin('crimson');assert.doesNotThrow(()=>g.draw());

  const prefs={campaignUnlocked:6,puzzleUnlocked:10,medals:{}};
  const res=g.designs.evaluateUnlocks({totalScore:6000,bestCombo:5,bestTowerFloor:5,rogueWins:1},prefs);
  assert.ok(res.newAchievements.length>=3);
  assert.ok(prefs.unlockedSkins.amber&&prefs.unlockedSkins.amethyst&&prefs.unlockedSkins.crimson);
});

test('progressive difficulty curve scales tiers, speed, cadence, rewards and geometry by level',()=>{
  const exp=game().designs;
  // 1. Tower escalates progressively from Floor 1 through Floor 25 with sawtooth post-boss relief
  const p1=exp.difficulty('tower',0,0), p4=exp.difficulty('tower',3,0), p5=exp.difficulty('tower',4,0),
        p6=exp.difficulty('tower',5,0), p12=exp.difficulty('tower',11,0), p20=exp.difficulty('tower',19,0);
  assert.equal(p1.tier,1);
  assert.ok(p5.tier>p1.tier&&p20.tier===5);
  assert.ok(p1.speedScale<p4.speedScale&&p4.speedScale<p6.speedScale&&p6.speedScale<p12.speedScale&&p12.speedScale<p20.speedScale);
  // Guardian P5 surges above P4 and P6 gives slight post-boss relief before climbing higher
  assert.ok(p5.speedScale>p4.speedScale&&p5.speedScale>p6.speedScale);
  assert.ok(p20.gatePeriod<p1.gatePeriod&&p20.eclipseSight<p1.eclipseSight&&p20.eclipseBlind>p1.eclipseBlind);
  assert.ok(p20.scoreScale>p12.scoreScale&&p12.scoreScale>p1.scoreScale);
  assert.ok(p20.extraFruits>p1.extraFruits&&p20.targetPlates>p1.targetPlates);

  // 2. Rogue & Daily progress across all 5 tiers and guarantee distinct route options
  for(let i=0;i<5;i++){
    const d=exp.difficulty('rogue',i,0);
    assert.equal(d.tier,i+1);
    for(const seed of [1,7,42,99]){
      const r0=exp.room('rogue',i,0,seed), r1=exp.room('rogue',i,1,seed);
      assert.notEqual(r0.name,r1.name);
    }
  }

  // 3. Campaign applies sector sawtooth relief while increasing macro difficulty and runtime speed
  const c0=missionGame('campaign',0), c35=missionGame('campaign',35);
  assert.ok(c35.api.state().effectiveSpeed>c0.api.state().effectiveSpeed);
  assert.ok(exp.difficulty('campaign',5).intensity>exp.difficulty('campaign',6).intensity);
  assert.ok(exp.difficulty('campaign',35).intensity>exp.difficulty('campaign',5).intensity);

  // 4. Lean mutation safely caps plates and strips membranes even on high-tier rooms
  for(let floor=0;floor<18;floor++){
    const leanRoom=exp.room('tower',floor,floor%2,19,['lean']);
    assert.ok(leanRoom.plates.length<=1);
    assert.equal(leanRoom.barriers.length,0);
  }
});

test('dynamically scaled tower floors 1..18 and lean rogue runs remain 100% solvable and extractable',()=>{
  for(let floor=0;floor<18;floor++){
    solveRoom(missionGame('tower',floor,floor%2,[],11),false);
  }
  for(let roomIdx=0;roomIdx<5;roomIdx++){
    solveRoom(missionGame('rogue',roomIdx,roomIdx%2,['lean'],23),false);
  }
});
