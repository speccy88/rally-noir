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
 assert(sellValue(s,'spectre')>0);assert(tradeIn(s,'spectre'));assert.equal(s.selected,'marten');assert(marketBuy(s,MARKET[0].id));assert(!marketBuy(s,MARKET[1].id));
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
