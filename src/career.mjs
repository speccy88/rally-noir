import {CARS,UPGRADES} from './sim.mjs';
import {TRACKS,RING} from './tracks.mjs';
import {freshLeague,validateLeague,rankedFinals,recordLap} from './league.mjs';
export const KEY='rally-noir-career-v1';
const allTracks=[...TRACKS,RING];
const validTime=n=>Number.isFinite(n)&&n>0&&n<=600;
function validLaps(records){
 return Object.fromEntries(allTracks.filter(t=>validTime(records?.[t.id])).map(t=>[t.id,records[t.id]]));
}
// Passing the prior career starts another championship while retaining
// device records. With no argument a brand-new profile is created.
export const fresh=previous=>({version:2,cash:495,owned:['marten'],selected:'marten',garage:{marten:{damage:0,upgrades:{}}},completed:{},best:{},lapRecords:validLaps(previous?.lapRecords),hallOfFame:rankedFinals(previous?.hallOfFame),races:0,wins:0,league:freshLeague()});
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
export function validateCareer(x){
 if(!x||![1,2].includes(x.version)||!int(x.cash,0,99999999)||!Array.isArray(x.owned)||!x.owned.includes('marten')||!x.owned.includes(x.selected)||new Set(x.owned).size!==x.owned.length||!int(x.races,0,999999)||!int(x.wins,0,x.races))return fresh();
 const s=fresh(x);s.league=x.version===2?validateLeague(x.league):freshLeague();s.cash=x.cash;s.races=x.races;s.wins=x.wins;s.owned=x.owned.filter(id=>CARS.some(c=>c.id===id));s.selected=s.owned.includes(x.selected)?x.selected:'marten';s.garage={};
 for(const id of s.owned){const g=x.garage?.[id];s.garage[id]={damage:Number.isFinite(g?.damage)?Math.max(0,Math.min(g.damage,100)):0,upgrades:Object.fromEntries(UPGRADES.map(u=>[u.id,int(g?.upgrades?.[u.id],0,4)?g.upgrades[u.id]:0]))}}
 for(const t of allTracks){if(int(x.completed?.[t.id],1,t===RING?2:6))s.completed[t.id]=x.completed[t.id];if(validTime(x.best?.[t.id]))s.best[t.id]=x.best[t.id]}
 return s;
}
export function loadCareer(storage=globalThis.localStorage){try{return validateCareer(JSON.parse(storage.getItem(KEY)))}catch{return fresh()}}
export function saveCareer(state,storage=globalThis.localStorage){try{storage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
export function unlocked(state,track){return track.unlock===0||TRACKS.slice(0,track.unlock).every(t=>state.completed[t.id]&&state.completed[t.id]<=3)}
const caps=[[1,2,2,1],[2,2,2,2],[2,3,3,2],[3,3,3,3],[3,4,4,3],[4,4,4,4]];
export function upgradeLimit(state,id){return Math.max(state.garage[state.selected].upgrades[id]??0,caps[Math.max(0,CARS.findIndex(c=>c.id===state.selected))][UPGRADES.findIndex(u=>u.id===id)]??0)}
export function upgradeCost(state,id){const u=UPGRADES.find(c=>c.id===id),level=state.garage[state.selected].upgrades[id]??0,tier=Math.max(0,CARS.findIndex(c=>c.id===state.selected));return u&&level<upgradeLimit(state,id)?Math.round(u.base*(1+tier*.24)*(1+level*.75)):null}
export function buyUpgrade(state,id){const cost=upgradeCost(state,id);if(cost===null||state.cash<cost)return false;state.cash-=cost;state.garage[state.selected].upgrades[id]=(state.garage[state.selected].upgrades[id]||0)+1;return true}
export function buyCar(state,id){const c=CARS.find(x=>x.id===id);if(!c)return false;if(state.owned.includes(id)){state.selected=id;return true}if(state.cash<c.price)return false;state.cash-=c.price;state.owned.push(id);state.garage[id]={damage:0,upgrades:{}};state.selected=id;return true}
export const repairCost=state=>Math.ceil(state.garage[state.selected].damage*7);
export function repair(state){const c=repairCost(state);if(state.cash<c)return false;state.cash-=c;state.garage[state.selected].damage=0;return true}
export function raceReward(track,rank,finished){return finished?Math.round(track.purse*[1,.68,.46,.30,.18,.12][rank-1]):0}
export function settleRace(state,race){
 if(!race.ended||race.settled)return null;race.settled=true;
 const rank=race.rank,finished=race.player.finish!==null,amount=race.mode==='career'?raceReward(race.track,rank,finished):0;
 if(finished)recordLap(state,race);
 if(race.mode==='career'){
  state.cash+=amount;state.races++;if(rank===1&&finished)state.wins++;
  state.garage[state.selected].damage=Math.round(race.player.damage);
  if(finished){state.completed[race.track.id]=Math.min(state.completed[race.track.id]??6,rank);if(race.endReason!=='elimination')state.best[race.track.id]=Math.min(state.best[race.track.id]??Infinity,race.player.finish)}
 }
 return {rank,finished,amount,damage:Math.round(race.player.damage),time:race.player.finish};
}

// A trade is optional. The starter stays available as an unmodified fallback.
export function tradeValue(state){
 const tier=CARS.findIndex(x=>x.id===state.selected),g=state.garage[state.selected];
 let value=CARS[tier].price;
 for(const u of UPGRADES)for(let i=0;i<(g.upgrades[u.id]||0);i++)
  value+=Math.round(u.base*(1+tier*.24)*(1+i*.75));
 return Math.round(value*.25)
}
export function exchange(state,id){
 const desired=CARS.find(c=>c.id===id),old=state.selected,credit=tradeValue(state);
 if(!desired||state.owned.includes(id)||!credit||state.cash+credit<desired.price)return false;
 state.cash+=credit;
 if(old==='marten')state.garage[old].upgrades={};
 else{delete state.garage[old];state.owned=state.owned.filter(x=>x!==old)}
 return buyCar(state,id)
}
export function sellValue(state,id){const c=CARS.find(x=>x.id===id);if(!c||id==='marten'||!state.owned.includes(id))return 0;return tradeValue({...state,selected:id})}
export function tradeIn(state,id){const value=sellValue(state,id);if(!value)return false;state.cash+=value;state.owned=state.owned.filter(x=>x!==id);delete state.garage[id];if(state.selected===id)state.selected='marten';return true}
export function partialRepair(state,points=20){const g=state.garage[state.selected],n=Math.min(g.damage,points),cost=Math.ceil(n*7);if(!n||state.cash<cost)return false;state.cash-=cost;g.damage-=n;return true}
export function emergencyRepair(state){const g=state.garage[state.selected];if(g.damage<80||state.cash>=Math.ceil(Math.min(g.damage,20)*7))return false;g.damage=65;return true}
