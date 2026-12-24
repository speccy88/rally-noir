import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,step,formatTime,orderCars} from '../src/sim.mjs';
import {TRACKS} from '../src/tracks.mjs';
import {followCamera} from '../src/render.mjs';
test('camera lead depends on time, stays bounded and recedes at rest',()=>{
 const measure=hz=>{
  let state={u:0,v:0},p={x:600,y:300,vx:288,vy:216};
  for(let i=0;i<hz;i++)state=followCamera(state,p,1/hz);
  const length=Math.hypot(state.u,state.v);
  assert(length>47&&length<=48);
  p.vx=p.vy=0;
  for(let i=0;i<hz;i++)state=followCamera(state,p,1/hz);
  assert(Math.hypot(state.u,state.v)<.1);return length;
 };
 assert(Math.abs(measure(30)-measure(120))<1e-9)
});
test('rotating grid preserves player controls and order on a tied row',()=>{
 for(let slot=0;slot<4;slot++){
  const race=createRace(TRACKS[0],{opponents:Array(3).fill({car:'marten'}),gridSlot:slot});
  assert.equal(race.rank,slot+1);assert.equal(orderCars(race)[slot],race.player);
  assert.equal(race.player.ai,false);assert.equal(new Set(race.cars.map(c=>c.x)).size,4)
 }
});
test('timed laps start after green, are distinct and stop on the finish step',()=>{
 const r=createRace(TRACKS[0],{mode:'time-trial',laps:2}),p=r.player;p.ai=true;
 for(let i=0;i<60*120&&!r.ended;i++)step(r,{},1/120);
 assert(p.finish&&r.ended);assert.equal(p.splits.length,2);assert(p.splits.every(s=>s>9));
 assert.equal(p.bestLap,Math.min(...p.splits));assert(Math.abs(p.splits[0]+p.splits[1]-p.finish)<.00001);
 assert(r.elapsed>=p.finish&&r.elapsed-p.finish<=1/120);assert.equal(r.results[0].time,p.finish);
 assert.equal(formatTime(59.999),'1:00.00')
});
test('pickup feedback reports actual repair and coins once per collection',()=>{
 const race=createRace(TRACKS[0],{arcade:true,damage:1,opponents:[]});race.countdown=0;
 const p=race.player;race.pickups=['repair','cash'].map((type,id)=>({type,id,x:p.x,y:p.y,active:true}));
 for(let i=0;i<5;i++)step(race,{},1/120);
 assert.equal(p.damage,0);assert.equal(p.combat.cash,50);assert.deepEqual(race.events.map(e=>e.label),['−1 %','+50 $']);
 for(let i=0;i<120;i++)step(race,{},1/120);assert.equal(race.events.length,0)
});
test('large pickups grant 150 and up to 25 points and mushrooms induce a skid',()=>{
 for(const damage of [14,41]){
  const r=createRace(TRACKS[0],{arcade:true,damage,opponents:[]});r.countdown=0;
  const p=r.player;r.hazards=[];r.pickups=['bigCash','bigRepair','hazard'].map((type,id)=>({type,id,x:p.x,y:p.y,active:true}));
  step(r,{},1/120);
  assert.equal(p.damage,Math.max(0,damage-25));assert.equal(p.combat.cash,150);
  assert(p.slip>.9);assert.deepEqual(r.events.map(e=>e.label),['+150 $','−'+Math.min(25,damage)+' %','GLISSADE'])
 }
});
