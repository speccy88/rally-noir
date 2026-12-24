import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,step,CARS,wrapAngle} from '../src/sim.mjs';
import {TRACKS,RING,nearest,positionAt} from '../src/tracks.mjs';

const dt=1/120;
function straightRace(duel=false){
 const race=createRace(RING,{opponents:duel?[{car:'marten'}]:[]});
 race.countdown=0;
 for(const car of race.cars){
  const p=positionAt(RING,120);
  Object.assign(car,p,{ai:false,lastS:p.s,progress:p.s});
 }
 return race;
}

test('the same chassis can pass with a 24-unit lateral gap and collide at 40 units nose to tail',()=>{
 const race=straightRace(true),[a,b]=race.cars;
 const fx=Math.cos(a.angle),fy=Math.sin(a.angle);
 Object.assign(b,{x:a.x-24*fy,y:a.y+24*fx});
 step(race,{},dt);
 assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-24)<1e-6);
 Object.assign(b,{x:a.x+40*fx,y:a.y+40*fy});
 a.vx=fx*200;a.vy=fy*200;
 step(race,{},dt);
 assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-42)<1e-6);
 assert.ok(b.vx*fx+b.vy*fy>90);
 assert.ok(a.damage>0&&b.damage>0);
});

test('contact with a rail accounts for chassis orientation and a glancing impact retains forward speed',()=>{
 for(const yaw of [0,.7,Math.PI/2]){
  const race=straightRace(),car=race.player;
  const p=positionAt(RING,120,RING.width*.5+17),fx=Math.cos(p.angle),fy=Math.sin(p.angle);
  Object.assign(car,p,{angle:p.angle+yaw,vx:170*fx-135*fy,vy:170*fy+135*fx});
  step(race,{},dt);
  const q=nearest(RING,car.x,car.y);
  const extent=21*Math.abs(Math.sin(yaw))+11*Math.abs(Math.cos(yaw));
  assert.ok(q.distance+extent<=RING.width*.5+18.01);
  assert.ok(car.vx*fx+car.vy*fy>140);
  assert.ok(car.damage>0&&car.damage<4);
 }
});

test('boost, braking and sliding reflect the actual driving state, including recovery in reverse',()=>{
 const race=straightRace(),car=race.player;
 for(let i=0;i<95;i++)step(race,{gas:1,boost:true},dt);
 assert.equal(car.boosting,true);
 assert.equal(car.braking,false);
 assert.ok(car.boost<100&&Math.hypot(car.vx,car.vy)>200);
 const before=car.angle;
 for(let i=0;i<15;i++)step(race,{steer:1,brake:1,boost:true},dt);
 assert.ok(wrapAngle(car.angle-before)>.28);
 assert.equal(car.skidding,true);
 assert.equal(car.braking,true);
 assert.equal(car.boosting,false);
 for(let i=0;i<100;i++)step(race,{brake:1},dt);
 assert.ok(car.vx*Math.cos(car.angle)+car.vy*Math.sin(car.angle)<0);
 assert.equal(car.braking,false);
});

test('four drivers can stay in an armed race beyond the opening lap at a playable pace',()=>{
 const race=createRace(TRACKS[0],{arcade:true,opponents:CARS.slice(0,3).map(c=>({car:c.id}))});
 race.player.ai=true;
 race.countdown=0;
 for(let i=0;i<120*20&&!race.ended;i++)step(race,{},dt);
 assert.equal(race.ended,false);
 assert.ok(race.cars.every(c=>!c.wrecked&&c.splits.length>=1));
 assert.ok(race.cars.some(c=>c.combat.shots>0));
 assert.ok(race.cars.some(c=>c.damage>0));
 assert.ok(race.cars.some(c=>c.splits[0]>10&&c.splits[0]<17));
});
