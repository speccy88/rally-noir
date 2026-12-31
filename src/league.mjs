// Twenty drivers compete across three simultaneous four-car races.
import {TRACKS,RING} from './tracks.mjs';
import {CARS} from './sim.mjs';
export const TIERS=[
 {id:'bronze',name:'BRONZE',label:'Facile',points:[3,2,1,0],purse:750,laps:4,fee:0,trackIds:['cinder','harbor']},
 {id:'silver',name:'ARGENT',label:'Intermédiaire',points:[5,3,1,0],purse:3000,laps:5,fee:0,trackIds:['pine','salt']},
 {id:'gold',name:'OR',label:'Difficile',points:[8,7,4,0],purse:12000,laps:6,fee:0,trackIds:['night','ice']}
];
const names=['RAVEN','SOLSTICE','MAGMA','ONYX','SABLE','COBALT','DUSK','GALE','MIRAGE','EMBER','VANTA','TUNDRA','CIRRUS','ORBIT','ECHO','QUARTZ','FERN','BLAZE','RUNE'];
export const RIVALS=names.map((name,i)=>({id:'r'+i,name,car:CARS[Math.min(5,Math.floor((18-i)/3.8))].id,skill:.82+(18-i)*.008,initial:58-3*i}));
export const MARKET=[
 {id:'cell',name:'Cellule turbo',desc:'Réserve supplémentaire pour une course.',cost:250},
 {id:'shield',name:'Bouclier énergétique',desc:'Réduit les dégâts de cette course.',cost:310},
 {id:'kit',name:'Kit de secours',desc:'Restaure 25 points de condition au départ.',cost:230},
 {id:'spikes',name:'Pointes renforcées',desc:'Les impacts frontaux infligent plus de dégâts pendant une course.',cost:500,combat:true},
 {id:'mines',name:'Mines',desc:'Huit mines à utiliser pendant la prochaine course. Les mines restantes sont perdues après l’arrivée.',cost:450,combat:true},
 {id:'oil',name:'Réserve d’huile',desc:'Six flaques glissantes pour perturber la course.',cost:220,combat:true},
 {id:'rocket',name:'Carburant fusée',desc:'Turbo plus puissant et réserve de 175. Chaque seconde de turbo ajoute 1,5 point de dégâts.',cost:675,combat:true},
 {id:'ammo',name:'Caisse de munitions',desc:'Réserve de tir arcade supplémentaire.',cost:250,combat:true},
 {id:'sabotage',name:'Sabotage',desc:'L’adversaire le plus fort commence la prochaine course avec 18 % de dégâts.',cost:550,combat:true},
];
export function freshLeague(){return {round:0,points:0,rivals:Object.fromEntries(RIVALS.map(r=>[r.id,{points:r.initial,wins:0,races:0}])),elitePodiums:0,champion:false,debt:0,debtDue:null,market:null,marketItems:[],last:null}}
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
function receipt(raw,round){
 if(!raw||raw.round!==round||round===0||!integer(raw.points,0,11)||!integer(raw.rankAfter,1,20)||!Array.isArray(raw.other)||raw.other.length!==2)return null;
 if(new Set(raw.other.map(x=>x?.tier)).size!==2||raw.other.some(x=>!TIERS.some(t=>t.name===x?.tier)||!RIVALS.some(r=>r.name===x?.winner)))return null;
 return {round,points:raw.points,rankAfter:raw.rankAfter,other:raw.other.map(x=>({tier:x.tier,winner:x.winner}))};
}
export function validateLeague(raw){
 const s=freshLeague();if(!raw||typeof raw!=='object')return s;
 for(const key of ['round','points','elitePodiums','debt'])if(integer(raw[key],0,1000000))s[key]=raw[key];
 s.champion=raw.champion===true;s.debtDue=integer(raw.debtDue,0,1000000)?raw.debtDue:null;
 const rawItems=Array.isArray(raw.marketItems)?raw.marketItems:[raw.market];s.marketItems=[];
 for(const id of rawItems){if(canReserve(s.marketItems,id))s.marketItems.push(id)}s.market=s.marketItems[0]??null;
 for(const r of RIVALS){const item=raw.rivals?.[r.id];if(item&&integer(item.points,0,1000000)&&integer(item.wins,0,1000000)&&integer(item.races,item.wins,1000000))s.rivals[r.id]={points:item.points,wins:item.wins,races:item.races}}
 s.last=receipt(raw.last,s.round);
 return s;
}
export function standings(s){
 return [{id:'you',name:'VOUS',points:s.points,wins:0,races:s.round},...RIVALS.map(r=>({...r,...s.rivals[r.id]}))].sort((a,b)=>b.points-a.points||(a.id==='you'?1:b.id==='you'?-1:a.id.localeCompare(b.id))).map((r,i)=>({...r,rank:i+1}));
}
export const playerRank=s=>standings(s).find(r=>r.id==='you').rank;
function seeded(seed){let x=seed|0;return()=>{x=Math.imul(x,1664525)+1013904223|0;return(x>>>0)/4294967296}}
function permute(items,seed){const rnd=seeded(seed),a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function boards(state){
 const l=state.league,rank=playerRank(l),carTier=CARS.findIndex(c=>c.id===state.selected),groups=[RIVALS.slice(12),RIVALS.slice(6,12),RIVALS.slice(0,6)];
 return TIERS.map((tier,i)=>{
  const drivers=permute(groups[i],l.round*7919+i*137+41).slice(0,4),track=TRACKS.find(x=>x.id===tier.trackIds[l.round%tier.trackIds.length]);
  const recommended=i===0||i===1&&(rank<=15||carTier>=2)||i===2&&(rank<=9||carTier>=4);
  const sponsor=[
   {id:'rival',name:'Duel privé',desc:'Terminer devant '+drivers[0].name+'.',rival:drivers[0].id,reward:Math.round(tier.purse*.25)},
   {id:'clean',name:'Contrat propre',desc:'Finir dans le top 2 avec au plus 18 points de dégâts supplémentaires.',reward:Math.round(tier.purse*.30)},
   {id:'tokens',name:'Balises du sponsor',desc:'Collecter les 3 balises dorées et monter sur le podium.',reward:Math.round(tier.purse*.40)},
   {id:'knockout',name:'Règlement de compte',desc:'Mettre un rival hors course puis terminer sur le podium (combat activé).',reward:Math.round(tier.purse*.35)}
  ][(l.round+i)%4];
  return {tier,track,drivers,enabled:true,recommended,sponsor,qualification:i===1?'Rang 15 ou voiture niveau 3':i===2?'Rang 9 ou voiture niveau 5':'Ouvert à tous'};
 });
}
export function finalBoard(state){
 if(playerRank(state.league)!==1||state.league.champion)return null;
 const rival={id:'boss',name:'NOCTURNE',car:CARS.at(-1).id,skill:1.02};
 return {tier:{id:'final',name:'FINALE NOIRE',label:'Duel de clôture',purse:RING.purse,points:[0,0],laps:RING.laps,fee:0},track:RING,drivers:[rival],enabled:true,sponsor:null,qualification:'Rang 1'};
}
export function canReserve(items,id){return MARKET.some(x=>x.id===id)&&items.length<4&&!items.includes(id)&&!(id==='cell'&&items.includes('rocket')||id==='rocket'&&items.includes('cell'))}
export function marketSelection(state){return state.league.marketItems??(state.league.market?[state.league.market]:[])}
export function marketBuy(state,id){const item=MARKET.find(x=>x.id===id),items=marketSelection(state);if(!item||!canReserve(items,id)||state.cash<item.cost)return false;state.cash-=item.cost;state.league.marketItems=[...items,id];state.league.market=state.league.marketItems[0];return true}
export function marketReturn(state,id){const item=MARKET.find(x=>x.id===id),items=marketSelection(state);if(!item||!items.includes(id))return false;state.cash+=item.cost;state.league.marketItems=items.filter(x=>x!==id);state.league.market=state.league.marketItems[0]??null;return true}
export function consumeMarket(state){state.league.marketItems=[];state.league.market=null}

export function sponsorAdvance(state){if(state.league.debt||!state.owned.some(id=>id!=='marten'))return false;state.cash+=750;state.league.debt=1000;state.league.debtDue=state.league.round+3;return true}
export function repayAdvance(state){
 const l=state.league;if(!l.debt||state.cash<l.debt)return false;
 state.cash-=l.debt;l.debt=0;l.debtDue=null;return true
}
function award(l,id,rank,points){const r=l.rivals[id];if(!r)return;r.points+=points;r.races++;if(rank===1)r.wins++}
// A driver's championship result counts the final itself. Equal race
// counts are resolved by the quicker duel. Keep the list safe to reload.
export function rankedFinals(entries){
 if(!Array.isArray(entries))return [];
 return entries.filter(row=>integer(row?.races,1,999999)&&Number.isFinite(row.time)&&row.time>0&&row.time<=600&&
  CARS.some(c=>c.id===row.car)&&['casual','standard','hard'].includes(row.difficulty))
 .map(({name,races,difficulty,time,car})=>({
  name:typeof name==='string'&&name.trim()?name.trim().slice(0,24):'VOUS',races,difficulty,time,car
 })).sort((a,b)=>a.races-b.races||a.time-b.time).slice(0,10);
}
export function recordLap(state,race){
 const best=race.player.bestLap,id=race.track.id;
 if(!Number.isFinite(best)||best<=0||best>600)return;
 state.lapRecords??={};
 state.lapRecords[id]=Math.min(state.lapRecords[id]??Infinity,best);
}
export function tierPrize(tier,rank){
 if(tier.id==='final')return rank===1?tier.purse:0;
 return Math.round(tier.purse*([1,.5,tier.id==='bronze'?.25:.125,0][rank-1]??0));
}
export function settleLeague(state,race,setup){
 if(!race.ended||race.leagueSettled||!setup?.board)return null;race.leagueSettled=true;
 const l=state.league,b=setup.board,rank=race.rank,finished=!setup.abandoned&&race.player.finish!==null&&!race.player.wrecked;
 const isFinal=b.tier.id==='final',champion=isFinal&&finished&&rank===1;
 // The final is a separate event. It has no simultaneous races or points.
 const schedule=isFinal?[]:(setup.schedule??boards(state));
 const points=finished?(b.tier.points[rank-1]??0):0;
 const prize=finished?tierPrize(b.tier,rank):0;
 l.points+=points;if(b.tier.id==='gold'&&finished&&rank<=3)l.elitePodiums++;
 // Actual race ordering updates actual present rivals; never invent their result.
 if(!isFinal&&!setup.abandoned)for(const r of race.results){if(r.id===0)continue;if(r.leagueId)award(l,r.leagueId,r.rank,r.wrecked?0:b.tier.points[r.rank-1]??0)}
 const groups={};
 if(!isFinal)for(const r of race.results)groups[r.id===0?'you':r.leagueId]=b.tier.id;
 const other=[];for(const board of schedule){if(board.tier.id===b.tier.id)continue;
  const rnd=seeded(l.round*3149+board.tier.purse),order=board.drivers.map(d=>({d,score:d.skill+rnd()*.24})).sort((a,b)=>b.score-a.score).map(x=>x.d);
  order.forEach((d,i)=>{groups[d.id]=board.tier.id;award(l,d.id,i+1,board.tier.points[i]??0)});
  other.push({tier:board.tier.name,winner:order[0].name,rows:order.map((d,i)=>({name:d.name,rank:i+1,points:board.tier.points[i],prize:tierPrize(board.tier,i+1)}))});
 }
 let bonus=0;const sponsor=setup.sponsor?b.sponsor:null;
 if(finished&&rank<=3&&sponsor){
  const rival=race.results.find(x=>x.leagueId===sponsor.rival);
  if(sponsor.id==='rival'&&rival&&rank<rival.rank||sponsor.id==='clean'&&rank<=2&&race.player.damage-(setup.startDamage??0)<=18||sponsor.id==='tokens'&&rank<=3&&race.contractCollected>=3||sponsor.id==='knockout'&&rank<=3&&(race.player.combat?.knockouts??0)>0)bonus=sponsor.reward;
 }
 l.round++;state.races++;if(finished&&rank===1)state.wins++;
 const pickupBonus=finished&&rank<=3?(race.player.combat?.cash??0):0;
 let amount=prize+bonus+pickupBonus,paid=0;
 state.cash+=amount;
 if(l.debt&&l.debtDue!==null&&l.round>=l.debtDue){paid=Math.min(l.debt,Math.max(0,state.cash-300));state.cash-=paid;l.debt-=paid;if(!l.debt)l.debtDue=null}
 state.garage[state.selected].damage=Math.round(race.player.damage);
 if(finished){
  recordLap(state,race);
  state.completed[race.track.id]=Math.min(state.completed[race.track.id]??6,rank);
  if(race.endReason!=='elimination')state.best[race.track.id]=Math.min(state.best[race.track.id]??Infinity,race.player.finish);
 }
 if(champion){
  l.champion=true;
  state.hallOfFame=rankedFinals([...(state.hallOfFame??[]),{
   name:setup.driverName??(race.player.name==='YOU'?'VOUS':race.player.name),
   races:state.races,difficulty:race.difficulty??setup.difficulty??'standard',
   time:race.player.finish,car:state.selected
  }]);
 }
 const result={rank,finished,amount,prize,points,pickupBonus,sponsor:bonus,sponsorAccepted:!!sponsor,debtPaid:paid,damage:Math.round(race.player.damage),time:race.player.finish,rankAfter:playerRank(l),other,groups,champion};
 l.last=isFinal?null:{round:l.round,points,rankAfter:result.rankAfter,other:other.map(({tier,winner})=>({tier,winner}))};return result;
}
