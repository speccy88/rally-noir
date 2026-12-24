import test from 'node:test';import assert from 'node:assert/strict';
import {TRACKS,nearest,positionAt} from '../src/tracks.mjs';
import {createRace,step,CARS,orderCars} from '../src/sim.mjs';
import {fresh,unlocked,buyCar,buyUpgrade,repair,settleRace,validateCareer} from '../src/career.mjs';
test('authored closed tracks have consistent projected positions and lengths',()=>{
 assert.equal(TRACKS.length,6);
 for(const t of TRACKS){for(const s of [1,t.length*.3,t.length*.8])assert.ok(Math.abs(nearest(t,positionAt(t,s).x,positionAt(t,s).y).s-s)<1e-5);assert.ok(t.length>2500)}
});
test('all AI competitors complete circuits under shared physics',()=>{
 for(const t of TRACKS){let r=createRace(t);for(let i=0;i<120*120;i++)step(r,{gas:0},1/120);assert(r.cars.slice(1).every(c=>c.finish!==null),t.id);}
});
test('countdown blocks movement, controls accelerate and steer, offroad barrier bounded',()=>{
 const r=createRace(TRACKS[0]);const start=r.player.x;for(let i=0;i<120;i++)step(r,{gas:1},1/120);assert.equal(r.player.x,start);r.countdown=0;r.cars=r.cars.slice(0,1);
 for(let i=0;i<120;i++)step(r,{gas:1,steer:.2},1/120);
 assert(Math.hypot(r.player.vx,r.player.vy)>20);assert.notEqual(r.player.angle,positionAt(r.track,-38,-r.track.width*.19).angle);
 for(let i=0;i<1800;i++)step(r,{gas:1},1/120);
 assert(nearest(r.track,r.player.x,r.player.y).distance<=r.track.width/2+92.01);
});
test('race economy unlocks only podiums, upgrades and repairs are bounded, settle once',()=>{
 const s=fresh();assert(unlocked(s,TRACKS[0]));assert(!unlocked(s,TRACKS[1]));assert(!buyCar(s,CARS[3].id));s.cash=850;assert(buyUpgrade(s,'engine'));assert.equal(s.garage.marten.upgrades.engine,1);s.garage.marten.damage=20;assert(repair(s));
 const r=createRace(TRACKS[0]);r.ended=true;r.player.finish=44;r.rank=2;assert(settleRace(s,r).amount>0);assert(unlocked(s,TRACKS[1]));assert.equal(settleRace(s,r),null);assert.equal(validateCareer(s).cash,s.cash);
});
import {wrapAngle,clamp} from '../src/sim.mjs';
test('player-input driving aid can finish every circuit with a podium on discovery difficulty',()=>{
 for(const track of TRACKS){const r=createRace(track,{difficulty:'casual'});for(let i=0;i<120*130&&!r.ended;i++){
  const p=r.player,speed=Math.hypot(p.vx,p.vy),q=nearest(track,p.x,p.y),look=clamp(60+speed*.28,60,156),t=positionAt(track,q.s+look);
  const error=wrapAngle(Math.atan2(t.y-p.y,t.x-p.x)-p.angle),bend=Math.abs(wrapAngle(positionAt(track,q.s+look+55).angle-q.angle));
  const target=p.spec.top*(1-clamp(bend*.7,.02,.55));step(r,{steer:clamp(error*2.6,-1,1),gas:speed<target?1:.28,brake:speed>target+25||Math.abs(error)>1.1?.7:0,boost:bend<.1&&speed>170&&p.boost>30},1/120);
 }assert(r.ended&&r.player.finish!==null&&r.rank<=3,track.id);}
});
