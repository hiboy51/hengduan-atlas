// Virtual frame timestamps make the GPU-stall regression independent of the runner's speed.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');

const clock = readFileSync(join(__dirname, '../src/map/motion-clock.js'), 'utf8');
const advance = runInNewContext(clock + '\nadvanceMapTween');
for (const [duration, cap] of [[1050, 82], [320, 96], [420, 80]]) {
  const start = 500;
  const normal = {start};
  assert.equal(advance(normal, start - 1, duration, cap), 0);
  assert.equal(advance(normal, start + 16, duration, cap), 16 / duration);
  for (let t = 32; t < duration; t += 16) advance(normal, start + t, duration, cap);
  assert.equal(advance(normal, start + duration, duration, cap), 1);

  const slow = {start};
  assert.equal(advance(slow, start + 1600, duration, cap), .25);
  assert.equal(advance(slow, start + 3200, duration, cap), 1);

  const uneven = {start};
  let last = 0;
  for (const t of [16, 40, 180, 400, 920, 1450, 2100, 3200]) {
    const progress = advance(uneven, start + t, duration, cap);
    assert.ok(progress >= last && progress <= 1);
    last = progress;
  }
  assert.equal(last, 1);
}
const flight = {start: 0, checkpoints: [.25, .5, .75]};
assert.deepEqual([1600, 3200, 4800, 6400].map(now => advance(flight, now, 1050, 82)), [.25, .5, .75, 1],
  'A stalled long-distance flight must still render departure, widest view, and arrival approach');
const firstVisit={start:0,geographic:true,from:{zoom:1.11},to:{zoom:180}};
let lastVisit=0;
for(const now of [16,32,2326,2342,2374,2410,2520,2600,2750,2860,2960,3100]){
  const t=advance(firstVisit,now,1100,82);
  assert.ok(t>=lastVisit&&t-lastVisit<=.100001,'Cold satellite entry skipped a zoom phase');
  lastVisit=t;
}
assert.equal(lastVisit,1);
// A new range tile can miss several frames just as the camera accelerates.
// Even the time catch-up branch must leave intermediate views in both directions.
for(const returning of [false,true]){
  const duration=returning?1050:900;
  const travel={start:0,regionalApproach:true,returning};
  let previous=0;
  for(const now of [16,98,180,262,1600,2100,2600,3100,3600,4100,4600,5100,5600]){
    const t=advance(travel,now,duration,82);
    assert.ok(t>=previous&&t-previous<=.100001,'A regional zoom skipped a phase after a slow render');
    previous=t;
  }
  assert.equal(previous,1);
}

const approach={start:0,localApproach:true};
let prior=0;
for(let frame=1;frame<=10;frame++){
  const value=advance(approach,frame*510,1100,82);
  assert.ok(value>prior&&value-prior<=.100001,'A stalled lake approach skipped an intermediate pose');
  prior=value;
}
assert.equal(prior,1);

const pullback={start:0,localApproach:true,returning:true,checkpoints:[.0625,.25,.5,.75]};
assert.deepEqual([2000,4000,6000,8000,10000].map(now=>advance(pullback,now,1050,82)),
  [.0625,.25,.5,.75,1],'A severely delayed return should keep the outgoing frame and settle in five frames');
const regularReturn={start:0,localApproach:true,returning:true};
const regularEntry={start:0,localApproach:true};
for(let t=0;t<=1104;t+=16)assert.equal(advance(regularReturn,t,1100,82),advance(regularEntry,t,1100,82));
console.log('Regional and local map motion keep intermediate frames under sustained frame stalls.');
