import test from 'node:test';import assert from 'node:assert/strict';
import {fresh,validateCareer,buyCar,buyUpgrade,upgradeLimit,tradeIn,sellValue,partialRepair,emergencyRepair,saveCareer,loadCareer} from '../src/career.mjs';
import {boards,standings,playerRank,finalBoard,settleLeague,MARKET,marketBuy,sponsorAdvance} from '../src/league.mjs';
import {CARS,createRace,step,clamp,wrapAngle} from '../src/sim.mjs';
import {nearest,positionAt} from '../src/tracks.mjs';
function results(state,board,rank=1,options={}){
 const r=createRace(board.track,{opponents:board.drivers.slice(0,board.tier.id==='final'?1:3)});r.ended=true;r.rank=rank;r.player.finish=rank?40:null;r.player.damage=options.damage??0;r.contractCollected=options.tokens??0;
 const entrants=[{id:0,rank,name:'YOU'},...board.drivers.slice(0,board.tier.id==='final'?1:3).map((d,i)=>({id:i+1,rank:i+1>=rank?i+2:i+1,name:d.name,leagueId:d.id,time:41,wrecked:false}))];r.results=entrants.sort((a,b)=>a.rank-b.rank);return r
}
test('exact 20 drivers, rotating three disjoint four-driver boards and player rank20',()=>{
 const s=fresh();assert.equal(standings(s.league).length,20);assert.equal(playerRank(s.league),20);const b=boards(s);
 assert.equal(b.length,3);assert(b.every(x=>x.drivers.length===4));assert.equal(new Set(b.flatMap(x=>x.drivers.map(d=>d.id))).size,12);assert.deepEqual(b.map(x=>x.enabled),[true,false,false]);assert.deepEqual(b,boards(s));
 s.league.round++;assert.notEqual(boards(s)[0].track.id,b[0].track.id);
});
test('actual selected field points + offscreen sim points are awarded once and rank is reachable',()=>{
 const s=fresh();for(let i=0;i<35&&!finalBoard(s);i++){const schedule=boards(s),board=schedule.filter(x=>x.enabled).at(-1),r=results(s,board);
  const result=settleLeague(s,r,{board,schedule,sponsor:true,startDamage:0});assert.equal(result.points,board.tier.points[0]);assert.equal(result.other.length,2);assert.equal(settleLeague(s,r,{board,schedule}),null)}
 assert.equal(playerRank(s.league),1);const board=finalBoard(s);assert(board);assert.equal(board.drivers.length,1);
 const actual=results(s,board);assert.equal(settleLeague(s,actual,{board}).champion,true);assert.equal(s.league.champion,true);assert.equal(finalBoard(s),null)
});
test('v1 migration preserves cash, cars, condition and old trophies; independent serialized league state',()=>{
 const old={version:1,cash:2200,owned:['marten','viper'],selected:'viper',garage:{marten:{damage:10,upgrades:{engine:3}},viper:{damage:12,upgrades:{engine:2}}},completed:{cinder:2},best:{cinder:45.5},races:4,wins:1};
 const s=validateCareer(old);assert.equal(s.version,2);assert.equal(s.cash,2200);assert.equal(s.selected,'viper');assert.equal(s.garage.marten.upgrades.engine,3);assert.equal(s.garage.viper.damage,12);assert.equal(s.completed.cinder,2);assert.equal(s.league.points,0);
 const b=boards(s)[0];settleLeague(s,results(s,b),{board:b,schedule:boards(s)});const storage={v:null,getItem(){return this.v},setItem(k,v){this.v=v}};assert(saveCareer(s,storage));const restored=loadCareer(storage);assert.equal(restored.league.points,s.league.points);assert.deepEqual(restored.league.rivals,s.league.rivals)
});
test('six-car economy, vehicle-specific upgrade caps, partial repairs, recovery and consumables',()=>{
 const s=fresh();assert.equal(CARS.length,6);assert.equal(upgradeLimit(s,'engine'),2);s.cash=50000;assert(buyCar(s,'spectre'));assert.equal(upgradeLimit(s,'engine'),4);
 assert(buyUpgrade(s,'engine'));s.garage.spectre.damage=30;assert(partialRepair(s));assert.equal(s.garage.spectre.damage,10);
 assert(sellValue(s,'spectre')>0);assert(tradeIn(s,'spectre'));assert.equal(s.selected,'marten');assert(marketBuy(s,MARKET[0].id));assert(!marketBuy(s,MARKET[0].id));assert(marketBuy(s,MARKET[1].id));
 s.cash=0;s.garage.marten.damage=100;assert(emergencyRepair(s));assert.equal(s.garage.marten.damage,65);assert(sponsorAdvance(s));assert.equal(s.cash,750);assert(!sponsorAdvance(s));
});
test('sponsor markers and arcade impulse use real world-positioned collision, not scripted rewards',()=>{
 const s=fresh(),board=boards(s)[0];let r=createRace(board.track,{mode:'league',opponents:board.drivers.slice(0,3),arcade:true,contract:{id:'tokens'},market:'cell'});assert.equal(r.cars.length,4);assert.equal(r.contractTokens.length,3);assert.equal(r.player.boostCapacity,145);
 r.countdown=0;const token=r.contractTokens[0];r.player.x=token.x;r.player.y=token.y;const rival=r.cars[1];rival.x=r.player.x+40;rival.y=r.player.y;const before=rival.damage;step(r,{pulse:true},1/120);assert.equal(r.contractCollected,1);assert(r.player.pulseCharges<3);assert(rival.damage>before);
 // Award only when the actual contract completion criterion was met.
 const b=boards(s)[0];b.sponsor={id:'tokens',reward:300};const done=results(s,b,1,{tokens:2});assert.equal(settleLeague(s,done,{board:b,sponsor:true,startDamage:0}).sponsor,0);
 const b2=boards(s)[0];b2.sponsor={id:'tokens',reward:300};assert.equal(settleLeague(s,results(s,b2,1,{tokens:3}),{board:b2,sponsor:true,startDamage:0}).sponsor,300)
});
test('league rivals actually complete selected tier circuit under same physics',()=>{
 const s=fresh();for(const board of boards(s)){const r=createRace(board.track,{mode:'league',opponents:board.drivers.slice(0,3),laps:board.tier.laps,difficulty:'casual'});
  for(let i=0;i<120*120&&!r.ended;i++)step(r,{gas:0},1/120);
  assert.equal(r.cars.length,4);assert(r.cars.slice(1).every(c=>c.finish!==null),board.tier.id)}
});
test('fourth place and abandonment: no player prize/points, exact rivals, recovery, durable one-time payout',()=>{
 const storage={data:null,getItem(){return this.data},setItem(k,v){this.data=v}};
 let s=validateCareer(fresh());
 const schedule=boards(s),b=schedule[0],before=structuredClone(s),r=results(s,b,4,{damage:45});
 assert.equal(b.sponsor.id,'rival');
 const loss=settleLeague(s,r,{board:b,schedule,sponsor:true,startDamage:0});
 assert.deepEqual([loss.rank,loss.finished,loss.prize,loss.points,loss.sponsor,loss.amount],[4,true,0,0,0,0]);
 assert.equal(loss.sponsorAccepted,true);
 assert.deepEqual([s.cash,s.wins,s.league.points,s.league.round,s.races,s.garage.marten.damage],[before.cash,0,0,1,1,45]);
 assert.equal(loss.other.length,2);
 for(let i=0;i<3;i++){
  const id=b.drivers[i].id,old=before.league.rivals[id],now=s.league.rivals[id];
  assert.deepEqual(now,{points:old.points+b.tier.points[i],wins:old.wins+(i===0?1:0),races:old.races+1});
 }
 for(const board of schedule.slice(1)){
  assert.equal(board.drivers.reduce((sum,d)=>sum+s.league.rivals[d.id].points-before.league.rivals[d.id].points,0),board.tier.points.reduce((a,b)=>a+b,0));
  assert.equal(board.drivers.reduce((sum,d)=>sum+s.league.rivals[d.id].wins-before.league.rivals[d.id].wins,0),1);
  assert(board.drivers.every(d=>s.league.rivals[d.id].races===1));
 }
 assert.equal(settleLeague(s,r,{board:b,schedule}),null);
 assert(saveCareer(s,storage));assert.deepEqual(loadCareer(storage),s);
 s=loadCareer(storage);
 const second=boards(s),b2=second[0],prior=structuredClone(s);assert(b2.enabled);
 const abandon=results(s,b2,4,{damage:94});abandon.player.finish=null;
 const quit=settleLeague(s,abandon,{board:b2,schedule:second,abandoned:true,sponsor:true,startDamage:45});
 assert.deepEqual([quit.finished,quit.prize,quit.points,quit.sponsor,quit.amount],[false,0,0,0,0]);
 assert.deepEqual([s.cash,s.wins,s.league.points,s.league.round,s.races,s.garage.marten.damage],[prior.cash,0,0,2,2,94]);
 assert.deepEqual(s.completed,prior.completed);assert.deepEqual(s.best,prior.best);
 assert(b2.drivers.every(d=>JSON.stringify(s.league.rivals[d.id])===JSON.stringify(prior.league.rivals[d.id])));
 assert.equal(quit.other.length,2);
 assert(saveCareer(s,storage));assert.deepEqual(loadCareer(storage),s);
 assert.equal(settleLeague(s,abandon,{board:b2,schedule:second,abandoned:true}),null);
 assert(partialRepair(s));assert.equal(s.garage.marten.damage,74);assert.equal(s.cash,prior.cash-140);
 assert(boards(s)[0].enabled);
 const recovery=boards(s),b3=recovery[0],win=results(s,b3,1,{damage:74});
 assert.equal(settleLeague(s,win,{board:b3,schedule:recovery}).prize,b3.tier.purse);
 assert.equal(s.wins,1);assert.equal(s.league.points,b3.tier.points[0]);
 assert(buyUpgrade(s,'engine'));assert.equal(s.garage.marten.upgrades.engine,1);
 assert(saveCareer(s,storage));const restored=loadCareer(storage);assert.deepEqual(restored,s);
 assert.equal(settleLeague(restored,win,{board:b3,schedule:recovery}),null);
 assert.equal(restored.cash,s.cash);
});
test('final qualification is rank 1 alone; no elite podium prerequisite',()=>{
 const s=fresh();s.league.points=1000;assert.equal(playerRank(s.league),1);assert.equal(s.league.elitePodiums,0);assert(finalBoard(s));
 s.league.champion=true;assert.equal(finalBoard(s),null);
});
