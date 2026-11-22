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
  const sandbox = {
    URL, performance, innerWidth: 800, innerHeight: 360, devicePixelRatio: 1,
    document: { getElementById: element, documentElement: {dataset:{}} },
    window: { location: { href: 'https://game.test/assets/web/index.html' } },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    addEventListener: noop, requestAnimationFrame: noop,
    setTimeout: () => 1, clearTimeout: noop,
  };
  // Expose internals only inside the test VM, never in the shipped game.
  vm.runInNewContext(script.replace(/\}\)\(\);\s*$/, `
    window.testGame={S,step,update,queue,directionIsSafe,headFrame,headPoint,headModel,camera,draw,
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
  return { api: sandbox.window.VoxelAnaconda, ...sandbox.window.testGame };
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
  assert.equal(storage.get('voxel_anaconda_best_speed_1.00'), '100');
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
