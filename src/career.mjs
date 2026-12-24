import {CARS,UPGRADES} from './sim.mjs';
import {TRACKS} from './tracks.mjs';
export const KEY='rally-noir-career-v1';
export const fresh=()=>({version:1,cash:850,owned:['marten'],selected:'marten',garage:{marten:{damage:0,upgrades:{}}},completed:{},best:{},races:0,wins:0});
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
export function validateCareer(x){
 if(!x||x.version!==1||!int(x.cash,0,99999999)||!Array.isArray(x.owned)||!x.owned.includes('marten')||!x.owned.includes(x.selected)||new Set(x.owned).size!==x.owned.length||!int(x.races,0,999999)||!int(x.wins,0,x.races))return fresh();
 const s=fresh();s.cash=x.cash;s.races=x.races;s.wins=x.wins;s.owned=x.owned.filter(id=>CARS.some(c=>c.id===id));s.selected=s.owned.includes(x.selected)?x.selected:'marten';s.garage={};
 for(const id of s.owned){const g=x.garage?.[id];s.garage[id]={damage:Number.isFinite(g?.damage)?Math.max(0,Math.min(g.damage,100)):0,upgrades:Object.fromEntries(UPGRADES.map(u=>[u.id,int(g?.upgrades?.[u.id],0,3)?g.upgrades[u.id]:0]))}}
 for(const t of TRACKS){if(int(x.completed?.[t.id],1,6))s.completed[t.id]=x.completed[t.id];if(Number.isFinite(x.best?.[t.id])&&x.best[t.id]>0&&x.best[t.id]<=600)s.best[t.id]=x.best[t.id]}
 return s;
}
export function loadCareer(storage=globalThis.localStorage){try{return validateCareer(JSON.parse(storage.getItem(KEY)))}catch{return fresh()}}
export function saveCareer(state,storage=globalThis.localStorage){try{storage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
export function unlocked(state,track){return track.unlock===0||TRACKS.slice(0,track.unlock).every(t=>state.completed[t.id]&&state.completed[t.id]<=3)}
export function upgradeCost(state,id){const u=UPGRADES.find(c=>c.id===id),level=state.garage[state.selected].upgrades[id]??0;return u&&level<3?Math.round(u.base*(1+level*.75)):null}
export function buyUpgrade(state,id){const cost=upgradeCost(state,id);if(cost===null||state.cash<cost)return false;state.cash-=cost;state.garage[state.selected].upgrades[id]=(state.garage[state.selected].upgrades[id]||0)+1;return true}
export function buyCar(state,id){const c=CARS.find(x=>x.id===id);if(!c)return false;if(state.owned.includes(id)){state.selected=id;return true}if(state.cash<c.price)return false;state.cash-=c.price;state.owned.push(id);state.garage[id]={damage:0,upgrades:{}};state.selected=id;return true}
export const repairCost=state=>Math.ceil(state.garage[state.selected].damage*7);
export function repair(state){const c=repairCost(state);if(state.cash<c)return false;state.cash-=c;state.garage[state.selected].damage=0;return true}
export function raceReward(track,rank,finished){return finished?Math.round(track.purse*[1,.68,.46,.30,.18,.12][rank-1]):0}
export function settleRace(state,race){
 if(!race.ended||race.settled)return null;race.settled=true;
 const rank=race.rank,finished=race.player.finish!==null,amount=race.mode==='career'?raceReward(race.track,rank,finished):0;
 if(race.mode==='career'){
  state.cash+=amount;state.races++;if(rank===1&&finished)state.wins++;
  state.garage[state.selected].damage=Math.round(race.player.damage);
  if(finished){state.completed[race.track.id]=Math.min(state.completed[race.track.id]??6,rank);state.best[race.track.id]=Math.min(state.best[race.track.id]??Infinity,race.player.finish)}
 }
 return {rank,finished,amount,damage:Math.round(race.player.damage),time:race.player.finish};
}
