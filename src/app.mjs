import {Cadence} from './cadence.mjs';
import {installKeyboard} from './keyboard.mjs';
import {equipmentArt,model,turntable,buildGuides,finishBoard,gridColors,courseModel} from './console.mjs';
import {preparePanel,panel} from "./instruments.mjs";
import {TRACKS,RING,positionAt} from './tracks.mjs';
import {CARS,UPGRADES,createRace,step,speedKph,formatTime,orderCars} from './sim.mjs';
import {loadCareer,saveCareer,fresh,unlocked,buyCar,buyUpgrade,upgradeCost,upgradeLimit,repair,repairCost,settleRace,partialRepair,emergencyRepair,sellValue,tradeIn,tradeValue,exchange} from './career.mjs';
import {boards,finalBoard,standings,playerRank,MARKET,marketBuy,marketReturn,canReserve,marketSelection,consumeMarket,sponsorAdvance,repayAdvance,settleLeague} from './league.mjs';
import {Controls} from './controls.mjs';
import {Renderer,preloadArt} from './render.mjs';
// Suppress the browser menu inside the game, including non-control surfaces.
document.addEventListener('contextmenu',event=>event.preventDefault(),{capture:true});
const $=id=>document.getElementById(id);
let career=loadCareer(),selected=TRACKS[0],race=null,renderer=null,controls=null,paused=false,raf=0,last=0,acc=0,cadence,activeSetup=null,pendingSetup=null;
const settings={pixels:true,autoGas:false,touch:navigator.maxTouchPoints>0||matchMedia("(pointer: coarse)").matches,fps:false,arcade:true,...(()=>{try{return JSON.parse(localStorage.getItem('rally-noir-settings'))??{}}catch{return{}}})()};
// The expanded combat mode is enabled once on upgrade; future preferences are respected.
if(settings.combatRevision!==1){settings.arcade=true;settings.combatRevision=1;try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}}
const driverName=()=>String(settings.driverName||'').trim().toUpperCase().slice(0,10)||'VOUS';
$('driver-input').value=settings.driverName||'';
$('paint-input').value=/^#[a-f0-9]{6}$/i.test(settings.paint)?settings.paint:'#ee432f';
for(const [input,key] of [['driver-input','driverName'],['paint-input','paint']])$(input).oninput=e=>{
 settings[key]=e.target.value;
 try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}
};
const trackNames={cinder:'Cinder Valley',harbor:'Glass Harbor',pine:'Black Pine Pass',salt:'Saltline 9',night:'Neon Divide',ice:'Whiteout Basin'};
const envNames={cinder:'Désert · Aube',harbor:'Port industriel · Crépuscule',pine:'Forêt · Brume',salt:'Salines · Midi',night:'Corniche · Nuit',ice:'Plateau gelé · Neige'};
const surfaceNames={sand:'Sable',asphalt:'Asphalte',gravel:'Gravier',salt:'Sel',ice:'Glace'};
const upgrades={engine:'Moteur',tires:'Pneus rallye',handling:'Suspension',armor:'Carrosserie renforcée'};
const desc={engine:'Accélération et vitesse de pointe',tires:'Adhérence et stabilité sur terrain meuble',handling:'Direction plus réactive',armor:'Moins de dégâts lors des impacts'};
const cash=n=>Math.round(n).toLocaleString('fr-CA')+' $';
function notify(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(notify.t);notify.t=setTimeout(()=>$('toast').hidden=true,2200)}
function persist(){if(!saveCareer(career))notify('Stockage local indisponible : progression non sauvegardée.')}
function stats(){ $('money').textContent=cash(career.cash);$('pilot').textContent=career.league.champion?'CHAMPION':'#'+playerRank(career.league)+'/20';}
function setFace(el,i){
 el.classList.add('cast-photo');
 if(!i)el.style.backgroundImage='url(./assets/rival-19.webp)';
 else{
  el.style.backgroundImage='';el.style.backgroundPosition=((i-1)%3)*50+'% '+Math.floor((i-1)/3)*50+'%'
 }
 el.style.backgroundSize=i?'300% 300%':'cover'
}
const currentFace=()=>Number.isInteger(settings.face)&&settings.face>0&&settings.face<=8?settings.face:0;
for(let i=0;i<9;i++){
 const option=el('button');setFace(option,i);
 option.setAttribute('aria-label','Portrait '+(i+1));option.setAttribute('aria-pressed',String(i===currentFace()));
 option.onclick=()=>{
  settings.face=i;
  for(const btn of $('faces').children)btn.setAttribute('aria-pressed',String(btn===option));
  try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}
 };
 $('faces').append(option)
}
$('license').onclick=()=>{view('settings');$('driver-input').focus()};
$('wrench').append(equipmentArt('wrench'));
$('debt-status').before(equipmentArt('advance'));
function view(name){
 if(name==='market-page'&&!settings.arcade){notify('Active le combat arcade pour accéder au marché.');return}
 for(const id of ['menu','garage','career','settings','league','staging','market-page'])$(id).hidden=id!==name;
 window.scrollTo({top:0,behavior:'instant'});stats();
 const selectedCar=CARS.find(c=>c.id===career.selected)??CARS[0];
 const showcase={menu:'menu-car','market-page':'market-car'};
 turntable(showcase[name],selectedCar.id,()=>$('paint-input').value);
 if(name==='menu'){
  setFace($('license'),currentFace());$('menu-driver').textContent=driverName();
  $('menu-round').textContent='RONDE '+(career.league.round+1)+' · '+career.league.points+' PTS';
  $('menu-model').textContent=selectedCar.name.toUpperCase();
  $('menu-health').textContent='DÉGÂTS '+Math.round(career.garage[selectedCar.id].damage)+' %';
  const slots=$('kit-slots'),items=marketSelection(career);slots.replaceChildren();
  for(let i=0;i<4;i++){
   const btn=el('button','striped');btn.onclick=()=>view('market-page');
   const title=MARKET.find(m=>m.id===items[i])?.name??'Ajouter un équipement';
   btn.setAttribute('aria-label',title);btn.title=title;
   btn.append(items[i]?equipmentArt(items[i]):'+');slots.append(btn)
  }
  drawTracks()
 }
 if(name==='garage')drawGarage();
 if(name==='career')drawCareer();
 if(name==='league')drawLeague();
 if(name==='market-page')drawMarket()
}
function el(tag,classes,text){const e=document.createElement(tag);if(classes)e.className=classes;if(text!==undefined)e.textContent=text;return e}
function preview(canvas,t){const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,k=Math.min(w/1800,h/1000)*.92;
 c.clearRect(0,0,w,h);c.save();c.translate((w-1800*k)/2,(h-1000*k)/2);c.scale(k,k);c.lineJoin='round';c.lineCap='round';
 c.beginPath();t.pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.strokeStyle='#192421';c.lineWidth=t.width+32;c.stroke();c.strokeStyle=t.edge;c.lineWidth=t.width+9;c.stroke();c.strokeStyle=t.road;c.lineWidth=t.width;c.stroke();const p=positionAt(t,0);c.fillStyle='#fff3d7';c.beginPath();c.arc(p.x,p.y,35,0,Math.PI*2);c.fill();c.restore();}
function drawTracks(){
 const mode=$('mode').value;
 document.querySelector('.circuit-section').hidden=mode==='career';
 $('race-btn').textContent=mode==='career'?'INSCRIPTIONS':'DÉPART';
 if(mode==='career')return;
 document.querySelector('.circuit-section h2').textContent=mode==='career'?'CIRCUITS DE LIGUE':'CHOISIS TON CIRCUIT';const root=$('tracks');root.replaceChildren();
 TRACKS.forEach((t,i)=>{

  const locked=false,b=el('button','track'+(selected.id===t.id?' active':''));b.type='button';b.setAttribute('aria-pressed',String(selected.id===t.id));b.setAttribute('aria-disabled',String(locked));
  const picture=el('div','picture');picture.style.setProperty('--ground',t.ground);picture.style.backgroundImage='linear-gradient(90deg,#101820cc 0%,#10182099 48%,#10182022 100%),url(./assets/track-'+i+'.webp)';
  const cv=document.createElement('canvas');cv.width=240;cv.height=160;preview(cv,t);picture.append(cv,el('span','index',String(i+1).padStart(2,'0')));if(locked)picture.append(el('span','lock','VERROUILLÉ'));
  const info=el('div','track-info');info.append(el('h3','',trackNames[t.id]),el('small','',envNames[t.id]+' · '+surfaceNames[t.surface]));
  const meta=el('div','track-meta');meta.append(el('span','',(mode==='time-trial'?2:t.laps)+' TOURS'),el('span','',selected.id===t.id?'CHOISI':''));info.append(meta);b.append(picture,info);
  b.onclick=()=>{selected=t;drawTracks();$('tracks').children[i].focus({preventScroll:true})};root.append(b);
 });

}
function drawGarage(){
 const root=$('cars');root.replaceChildren();
 const selectedCar=CARS.find(c=>c.id===career.selected)??CARS[0],selectedGarage=career.garage[selectedCar.id];
 const level=selectedGarage.upgrades.engine||0;
 $('garage-power').textContent=Math.round(selectedCar.top*(1+level*.05)*.73)+' km/h · '+(CARS.indexOf(selectedCar)<3?'TIR SIMPLE':'TIR DOUBLE');
 $('garage-name').textContent=selectedCar.name.toUpperCase();$('garage-price').textContent=selectedCar.price?'VALEUR · '+cash(selectedCar.price):'MODÈLE DE DÉPART';$('garage-health').textContent='DÉGÂTS · '+Math.round(selectedGarage.damage)+' %';$('garage-paint').value=$('paint-input').value;
 turntable('garage-sprite',selectedCar.id,()=>$('paint-input').value);
 for(const t of CARS){
  const owned=career.owned.includes(t.id),chosen=career.selected===t.id,card=el('article','car-card'+(chosen?' selected':''));card.append(el('h3','',t.name));
  const image=el('div','garage-car striped');image.append(model(t.id,chosen?$('paint-input').value:undefined,184));card.append(image);
  const spec=el('div','spec');for(const [n,v] of [['Puissance',t.accel/315],['Vitesse',t.top/445],['Adhérence',t.grip/7.35]]){spec.append(el('span','',n));const bar=el('div','bar'),fill=el('i');fill.style.width=(v*100)+'%';bar.append(fill);spec.append(bar)}card.append(spec);
  const btn=el('button',chosen?'secondary':'cta',chosen?'ACTIF':owned?'CHOISIR':cash(t.price));btn.disabled=chosen||(!owned&&career.cash<t.price);btn.title=!owned&&career.cash<t.price?'Crédits insuffisants : '+cash(t.price-career.cash)+' manquants':'';btn.onclick=()=>{if(buyCar(career,t.id)){persist();stats();drawGarage()}};card.append(btn);
  const credit=tradeValue(career);
  if(!owned&&credit){
   const net=t.price-credit,swap=el('button','secondary sell-btn',net>=0?'AVEC REPRISE '+cash(net):'REPRISE +'+cash(-net));
   swap.disabled=career.cash<net;swap.title='Crédit de reprise de '+cash(credit)+' pour '+selectedCar.name+' et ses améliorations';
   swap.onclick=()=>{
    const detail=career.selected==='marten'?'La voiture de départ perd ses améliorations.':'Tu cèdes '+selectedCar.name+' et ses améliorations.';
    if(confirm('Acheter '+t.name+' avec un crédit de reprise de '+cash(credit)+' ? '+detail)&&exchange(career,t.id)){persist();stats();drawGarage()}
   };card.append(swap)
  }
  if(owned&&t.id!=='marten'){const sell=el('button','secondary sell-btn','VENDRE '+cash(sellValue(career,t.id)));sell.onclick=()=>{if(confirm('Vendre '+t.name+' et ses améliorations contre '+cash(sellValue(career,t.id))+' ?')&&tradeIn(career,t.id)){persist();stats();drawGarage()}};card.append(sell)}root.append(card);
 }
 const g=career.garage[career.selected],u=$('upgrades');u.replaceChildren();
 for(const item of UPGRADES){const level=g.upgrades[item.id]??0,limit=upgradeLimit(career,item.id),cost=upgradeCost(career,item.id),row=el('div','upgrade-row'),left=el('div');left.append(el('b','',upgrades[item.id]+' · NIV. '+level+'/'+limit),el('small','',desc[item.id]));const segments=el('div','upgrade-levels');for(let i=0;i<limit;i++)segments.append(el('i',i<level?'filled':''));left.append(segments);const b=el('button','secondary',cost===null?'MAXIMUM':cash(cost));b.disabled=cost===null||career.cash<cost;b.title=cost===null?'Niveau maximal de cette voiture':career.cash<cost?'Crédits insuffisants : '+cash(cost-career.cash)+' manquants':'Améliorer pour '+cash(cost);b.onclick=()=>{if(buyUpgrade(career,item.id)){persist();stats();drawGarage()}};row.append(equipmentArt(item.id),left,b);u.append(row)}
 $('damage').textContent=Math.round(g.damage)+' % de dégâts · '+(g.damage>30?'Dégâts à réparer':'Prêt pour la course');$('repair-btn').textContent='RÉPARER · '+cash(repairCost(career));$('repair-btn').disabled=!g.damage||career.cash<repairCost(career);$('partial-repair-btn').hidden=g.damage<=10;$('partial-repair-btn').textContent='10 % · '+cash(Math.ceil(Math.min(g.damage,10)*7));$('partial-repair-btn').disabled=!g.damage||career.cash<Math.ceil(Math.min(g.damage,10)*7);$('emergency-repair-btn').hidden=!(g.damage>=80&&career.cash<Math.ceil(Math.min(g.damage,10)*7));
}
function drawCareer(){
 const s=$('career-stats');s.replaceChildren();for(const [n,v] of [['RANG',playerRank(career.league)+'/20'],['POINTS',career.league.points],['VICTOIRES',career.wins],['COURSES',career.races]]){const a=el('article');a.append(el('small','',n),el('strong','',v));s.append(a)}
 const league=$('league-table');league.replaceChildren();const head=el('div','league-row league-head');head.append(el('b','','RANG / PILOTE'),el('span','','PTS'),el('span','','VICT.'),el('span','','COURSES'));league.append(head);
 for(const d of standings(career.league)){const row=el('div','league-row'+(d.id==='you'?' league-you':'')),who=el('div','league-who');who.append(el('b','','#'+d.rank),portrait(d),el('b','',d.id==='you'?driverName():d.name));row.append(who,el('b','',d.points),el('span','',d.id==='you'?career.wins:d.wins),el('span','',d.id==='you'?career.races:d.races));league.append(row)}
 const tbl=$('career-table');tbl.replaceChildren();
 const header=el('div');for(const text of ['Circuit','Rang','Meilleur tour'])header.append(el('b','',text));tbl.append(header);
 for(const t of [...TRACKS,RING]){const r=el('div');r.append(el('b','',t.name),el('span','',career.completed[t.id]?'#'+career.completed[t.id]:'—'),el('span','',formatTime(career.lapRecords[t.id])));tbl.append(r)}
 const hall=$('final-table');hall.replaceChildren();
 if(!career.hallOfFame.length)hall.append(el('p','','Atteins le premier rang de la ligue et remporte le duel de neuf tours sur l’Anneau du Fjord.'));
 for(const row of career.hallOfFame){
  const r=el('div'),level={casual:'Découverte',standard:'Sport',hard:'Expert'}[row.difficulty];
  r.append(el('b','',row.name+' · '+level),el('span','',row.races+' courses'),el('span','',formatTime(row.time)));hall.append(r)
 }
}
function portrait(d){if(d.id==='you'){const face=el('span','rival-portrait');setFace(face,currentFace());return face}const im=el('img','rival-portrait');const i=d.id==='you'?19:d.id==='boss'?0:Number(String(d.id).slice(1));im.src='./assets/rival-'+(Number.isFinite(i)?i:19)+'.webp';im.alt='';im.loading='lazy';return im}
function drawLeague(){
 const l=career.league,summary=$('league-summary');summary.replaceChildren();for(const [name,value] of [['RANG',playerRank(l)+'/20'],['POINTS',l.points],['RONDE',l.round+1]]){const a=el('article');a.append(el('small','',name),el('strong','',value));summary.append(a)}
 $('arcade-toggle').checked=!!settings.arcade;
 const colors=gridColors($('paint-input').value);
 const schedule=boards(career),final=finalBoard(career),root=$('league-boards');root.replaceChildren();
 if(l.champion){const win=el('article','league-board champion-board');win.append(el('h3','','CHAMPION DE LA LIGUE'),el('p','','Tu as remporté le duel final. Le championnat reste ouvert pour continuer à améliorer ton palmarès.'));root.append(win)}
 for(const board of [...(final?[final]:[]),...schedule]){
  const card=el('article','league-board tier-'+board.tier.id);if(!board.enabled)card.classList.add('locked');
  const hero=el('div','board-hero');hero.style.backgroundImage='linear-gradient(90deg,#101820dd,#10182055),url(./assets/track-'+(board.track.id==='ring'?4:TRACKS.indexOf(board.track))+'.webp)';hero.append(el('small','',board.tier.label),el('h3','',board.tier.name),el('b','',board.track.name));const detail=el('div','board-detail');detail.append(el('b','',cash(board.tier.purse)+' · PRIX MAX'),el('span','',board.tier.laps+' TOURS · '+(board.tier.id==='final'?'DUEL':'4 PILOTES')),el('span','',board.tier.id==='final'?'VICTOIRE POUR LE TITRE':board.tier.points.slice(0,3).join(' / ')+' PTS'));hero.append(detail);const layout=el('canvas','track-plan');layout.width=292;layout.height=162;preview(layout,board.track);hero.append(layout);card.append(hero);
  const list=el('div','board-drivers');for(const d of board.drivers.slice(0,board.tier.id==='final'?1:3)){const r=el('div','board-driver');const rank=standings(l).find(x=>x.id===d.id)?.rank;const info=el('div');info.append(el('b','',d.name),el('small','',(rank?'Rang '+rank+' · ':'')+(CARS.find(c=>c.id===d.car)?.name??'')));r.append(portrait(d),info,model(d.car,colors[board.drivers.indexOf(d)+1],110));list.append(r)}
  const you=el('div','board-driver board-you');const info=el('div');info.append(el('b','',driverName()),el('small','','Rang '+playerRank(l)+' · '+CARS.find(c=>c.id===career.selected).name));you.append(portrait({id:'you'}),info,model(career.selected,$('paint-input').value,110));list.append(you);card.append(list);
  let contract=null;if(board.sponsor){const label=el('label','contract');contract=el('input');contract.type='checkbox';if(board.sponsor.id==='knockout'&&!settings.arcade)contract.disabled=true;const body=el('span');body.append(el('b','',board.sponsor.name+' · +'+cash(board.sponsor.reward)),el('small','',board.sponsor.desc));label.append(contract,body);card.append(label)}
  const btn=el('button','cta','S’INSCRIRE');
  if(board.recommended===false)btn.title='Niveau conseillé · '+board.qualification;
  btn.onclick=()=>{const g=career.garage[career.selected];if(g.damage>=100){notify('Répare la voiture ou demande le secours au garage.');view('garage');return}
   const market=settings.arcade?[...marketSelection(career)]:[];
   pendingSetup={gridSlot:board.tier.id==='final'?1:career.league.round%4,track:board.track,mode:'league',difficulty:$('difficulty').value,board,schedule,sponsor:!!contract?.checked,market,startDamage:market.includes('kit')?Math.max(0,g.damage-25):g.damage,arcade:!!settings.arcade};drawStaging();view('staging')};card.append(btn);root.append(card);
 }
}
let product='mines';
const labels={cell:'TURBO',shield:'BOUCLIER',kit:'SECOURS',spikes:'POINTES',mines:'MINES',oil:'HUILE',rocket:'CARBURANT',ammo:'MUNITIONS',sabotage:'SABOTAGE'};
function drawMarket(){
 const market=$('market'),reserved=marketSelection(career),l=career.league;
 market.replaceChildren();
 $('market-car-name').textContent=CARS.find(c=>c.id===career.selected).name;
 $('market-driver').textContent=driverName();
 $('market-combat').checked=!!settings.arcade;
 const show=item=>{
  product=item.id;
  for(const b of market.querySelectorAll('[data-product]'))b.setAttribute('aria-pressed',String(b.dataset.product===product));
  const inside=reserved.includes(item.id);
  const reason=inside?'':item.combat&&!settings.arcade?'Activer le combat arcade':!canReserve(reserved,product)?(reserved.length>=4?'Quatre places occupées':'Turbo déjà équipé'):career.cash<item.cost?'Crédits insuffisants':'';
  $('product-title').textContent=item.name.toUpperCase()+' · '+cash(item.cost);
  $('product-text').textContent=item.desc;
  const act=$('reserve');act.disabled=!!reason;
  act.textContent=reason||(inside?'RETIRER ET RÉCUPÉRER '+cash(item.cost):'ÉQUIPER · '+cash(item.cost));
  act.onclick=()=>{
   if((inside?marketReturn:marketBuy)(career,item.id)){
    persist();stats();drawMarket();$('reserve').focus({preventScroll:true})
   }
  }
 };
 for(const item of MARKET){
  const added=reserved.includes(item.id);
  const row=el('button','market-item striped'+(added?' installed':''));
  row.dataset.product=item.id;row.title=item.name;
  row.append(el('span','strip',labels[item.id]),equipmentArt(item.id),el('b','',added?'ÉQUIPÉ':cash(item.cost)));
  row.onclick=()=>show(item);market.append(row)
 }
 const go=el('button','market-item striped proceed');
 go.append(el('span','strip','COURIR'),equipmentArt('finish'),el('b','','INSCRIPTIONS'));
 go.onclick=()=>{$('mode').value='career';view('league')};market.append(go);
 show(MARKET.find(item=>item.id===product));
 $('market-status').textContent='Équipement '+reserved.length+'/4 · '+(reserved.length?reserved.map(id=>MARKET.find(x=>x.id===id).name).join(' / '):'Choisis un accessoire, puis équipe-le pour la prochaine course de ligue.');
 const qualified=career.owned.some(id=>id!=='marten');
 $('advance-btn').disabled=l.debt?career.cash<l.debt:!qualified;
 $('advance-btn').textContent=l.debt?'REMBOURSER '+cash(l.debt):'EMPRUNTER 750 $';
 $('debt-status').textContent=l.debt?'Solde de '+cash(l.debt)+' · échéance à la ronde '+(l.debtDue??l.round)+'. Tu peux rembourser dès maintenant.':
  (qualified?'':'Il faut posséder au moins une deuxième voiture. ')+'Emprunt de 750 $ pour trois courses. Remboursement de 1 000 $ avec un minimum de 300 $ conservé pour l’atelier.';
}
function drawStaging(){
 const b=pendingSetup.board,t=b.track,canvas=$('stage-map');
 $('stage-title').textContent=b.tier.name+' · '+t.name.toUpperCase();$('stage-track-name').textContent=t.name.toUpperCase();
 const paint=$('paint-input').value;
 const colors=gridColors(paint);
 const makeMap=()=>courseModel(canvas,t,positionAt(t,0),positionAt(t,t.length*.018));
 makeMap();
 if(document.fonts.status!=='loaded')document.fonts.ready.then(()=>{if(pendingSetup?.board===b)makeMap()});
 $('stage-track-info').textContent=b.tier.laps+' tours · Départ en position '+(pendingSetup.gridSlot+1)+' · '+cash(b.tier.purse)+' à la 1re place · '+b.tier.points[0]+' points · '+(pendingSetup.arcade?'Combat arcade':'Rallye classique');
 const drivers=$('stage-drivers');drivers.replaceChildren();
 const roster=[{id:'you',name:driverName(),car:career.selected},...b.drivers.slice(0,b.tier.id==='final'?1:3)];
 const bySlot=roster.map((d,i)=>({...d,color:colors[i],slot:(i+pendingSetup.gridSlot)%roster.length})).sort((a,b)=>a.slot-b.slot);
 for(const d of bySlot){
  const row=el('div','board-driver'+(d.id==='you'?' board-you':'')),info=el('div');
  const rank=standings(career.league).find(x=>x.id===d.id)?.rank;
  info.append(el('b','',d.name),el('small','',(rank?'Rang '+rank+' · ':'')+(CARS.find(c=>c.id===d.car)?.name??'')));
  row.append(el('strong','slot',d.slot+1),portrait(d),info,model(d.car,d.color));drivers.append(row)
 }
 $('stage-weapon').textContent=pendingSetup.arcade?'Armes actives deux secondes après le feu vert. '+(CARS.findIndex(c=>c.id===career.selected)<3?'Tir simple.':'Tir double.'):'Course sans armes.';
 $('stage-contract').textContent=pendingSetup.sponsor?'CONTRAT · '+b.sponsor.desc+' +'+cash(b.sponsor.reward):'Aucun contrat bonus.';if(pendingSetup.market?.length)$('stage-contract').textContent+=' · Équipement : '+pendingSetup.market.map(id=>MARKET.find(x=>x.id===id).name).join(' · ');
}
function applySettings(){
 for(const id of ['market-btn','league-market','garage-market'])$(id).disabled=!settings.arcade;
 document.querySelector('.menu-kit').hidden=!settings.arcade;
 $('pixel-toggle').checked=!!settings.pixels;
 $('race-canvas').dataset.pixels=settings.pixels?'on':'off';
 $('combat-toggle').checked=!!settings.arcade;$('auto-gas').checked=!!settings.autoGas;$('auto-drive').setAttribute('aria-pressed',String(!!settings.autoGas));$('auto-drive').classList.toggle('active',!!settings.autoGas);$('touch-toggle').checked=!!settings.touch;$('fps-toggle').checked=!!settings.fps;$('touch-controls').hidden=!settings.touch;$('fps').hidden=!(settings.fps||(race&&activeSetup.benchmark))}
function stopRace(){cancelAnimationFrame(raf);controls?.close();controls=null;race=null;renderer?.dispose();renderer=null;paused=false;$('game').hidden=true;$('pause-overlay').hidden=true;$('result-overlay').hidden=true;document.body.style.overflow='';}
function beginRace(setup=null){
 if(!setup&&$('mode').value==='career'){view('league');return}
 if(race)stopRace();
 activeSetup=setup??{track:selected,mode:$('mode').value,difficulty:$('difficulty').value};
 if(activeSetup.mode==='career'&&!unlocked(career,activeSetup.track)){notify('Circuit verrouillé.');return}
 const car=CARS.find(c=>c.id===career.selected)??CARS[0],g=career.garage[car.id];
 race=createRace(activeSetup.track,{gridSlot:activeSetup.gridSlot,car,upgrades:g.upgrades,damage:activeSetup.mode==='league'?g.damage:0,mode:activeSetup.mode,difficulty:activeSetup.difficulty,laps:activeSetup.board?.tier.laps??(activeSetup.mode==='time-trial'?2:activeSetup.track.laps),opponents:activeSetup.board?.drivers.slice(0,activeSetup.board.tier.id==='final'?1:3),arcade:activeSetup.arcade??(settings.arcade&&activeSetup.mode!=='time-trial'),market:activeSetup.market,contract:activeSetup.sponsor?activeSetup.board.sponsor:null});
 activeSetup.driverName=race.player.name=driverName();
 cadence=new Cadence(!!activeSetup.benchmark);
 if(activeSetup.benchmark){race.player.ai=true;race.countdown=1.8}
 race.player.color=$('paint-input').value;
 const colors=gridColors(race.player.color);
 race.cars.forEach((a,i)=>a.color=colors[i]);
 turntable(null);document.activeElement?.blur();
 $('game').hidden=false;document.body.style.overflow='hidden';$('race-title').textContent=race.track.name.toUpperCase();$('result-overlay').hidden=true;$('pause-overlay').hidden=true;$('combat-buttons').hidden=!race.arcade;$('game').classList.toggle('has-combat',race.arcade);$('pulse-hud').hidden=!race.arcade;$('combat-hud').hidden=!race.arcade;preparePanel(race);$('contract-hud').hidden=!race.contract;applySettings();$('fps').textContent='—';
 if(activeSetup.benchmark){$('race-title').textContent='TEST · 20 s';$('fps').hidden=false}
 renderer=new Renderer($('race-canvas'),$('minimap'));controls=new Controls($('touch-controls'),{onPause:togglePause,onRestart:()=>{if(race&&!race.ended&&race.player.finish===null)beginRace(activeSetup)}});paused=false;acc=0;last=performance.now();raf=requestAnimationFrame(loop);
}
function togglePause(force){if(!race||race.ended||race.player.finish!==null)return;
 const next=force===undefined?!paused:!!force;
 if(paused===next)return;
 paused=next;
 if(paused)cancelAnimationFrame(raf);
 else raf=requestAnimationFrame(loop);
 controls?.release();$('pause-overlay').hidden=!paused;last=performance.now();acc=0;cadence.resetClock()}
function loop(now){
 if(!race)return;const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
 if(!paused&&!race.ended){
  acc+=dt;const input=acc>=1/120?controls.read():{};if(settings.autoGas&&input.brake===0)input.gas=1;
  while(acc>=1/120){step(race,input,1/120);acc-=1/120}
 }
 if(!paused){
  if(race.elapsed>0&&cadence.sample(now)){
   if(cadence.quality!==renderer.quality)renderer.resize(cadence.quality);
   if(settings.fps||activeSetup.benchmark)$('fps').textContent=Math.round(cadence.rate)+' FPS';
   if(activeSetup.benchmark)$('race-title').textContent='TEST · '+Math.max(0,Math.ceil(20-cadence.elapsed/1000))+' s'
  }
  renderer.draw(race);hud(now)
 }
 if(activeSetup.benchmark&&(cadence.elapsed>=20000||race.ended)){
  const {mean,frames,p95,slow}=cadence.result(),duration=(cadence.elapsed/1000).toFixed(1);
  $('measurement').textContent=mean.toFixed(1).replace('.',',')+' FPS sur '+duration.replace('.',',')+' s · '+renderer.backend+' · '+renderer.w+' × '+renderer.h+
   ' px en fin de test. 95 % des images en '+p95.toFixed(1).replace('.',',')+' ms ou moins. '+slow+' sur '+frames+' au-delà de 25 ms.';
  stopRace();view('settings');return
 }
 if(race.ended){showResults();return}
 raf=requestAnimationFrame(loop)
}
function hud(now){
 if(!paused&&(now-(race.lastPanel??-100)>32||race.ended||race.countdown>0)){
  panel(race);race.lastPanel=now
 }

}
function showResults(){
 if(!$('result-overlay').hidden)return;controls?.release();const before=activeSetup.board?standings(career.league):null;const previousBest=career.lapRecords[race.track.id];const result=activeSetup.board?settleLeague(career,race,activeSetup):settleRace(career,race);if(!result)return;persist();stats();
 $('result-title').textContent=result.champion?'CHAMPION !':race.endReason==='elimination'?'VICTOIRE PAR ÉLIMINATION':result.finished?(result.rank===1?'VICTOIRE !':'ARRIVÉE · #'+result.rank):race.player.wrecked?'ABANDON · DÉGÂTS':race.endReason==='opponents'?'ADVERSAIRES ARRIVÉS':'TEMPS ÉCOULÉ';
 $('result-summary').replaceChildren();
 if(activeSetup.board){
  const lines=[['Bourse de course',cash(result.prize??0)],['Contrat sponsor',result.sponsorAccepted?(result.sponsor?'Réussi · +'+cash(result.sponsor):'Non réussi · 0 $'):'Non sélectionné'],['Remboursement',result.debtPaid?'−'+cash(result.debtPaid):'0 $'],['GAIN NET',cash(result.amount-result.debtPaid)],['CLASSEMENT','+'+result.points+' pts · Rang '+result.rankAfter+'/20'],['Dégâts / Réparation',result.damage+' % · '+cash(Math.ceil(result.damage*7))]];
  if(race.contract?.id==='tokens')lines.push(['Balises de contrat',race.contractCollected+'/3']);
  if(race.arcade){const p=race.player.pickups,c=race.player.combat;lines.push(['Bonus de piste',cash(result.pickupBonus??0)],['Combat','Tirs '+c.shots+' · Impacts '+c.hits+' · H.-C. '+c.knockouts],['Obstacles','Huile '+c.oilUsed+' · Mines '+c.minesUsed],['Bonus ramassés','Turbo '+p.boost+' · Clés '+(p.repair+p.bigRepair)+' · Munitions '+p.ammo])}
  for(const [label,value] of lines){const line=el('div','result-breakdown');line.append(el('span','',label),el('b','',value));$('result-summary').append(line)}
 }else $('result-summary').append(el('div','','Temps : '+formatTime(result.time)+' · Dégâts : '+result.damage+' %'));
 if(race.player.bestLap!==null){
  const times=el('div','result-breakdown'),improved=result.finished&&(!previousBest||race.player.bestLap<previousBest);
  times.append(el('span','',improved?'Nouveau record du circuit':'Meilleur tour'),el('b','',formatTime(race.player.bestLap)));
  $('result-summary').prepend(times);
  const laps=el('details','lap-history');
  laps.append(el('summary','','Temps par tour · Record local '+formatTime(career.lapRecords[race.track.id])));
  for(const [i,v] of race.player.splits.entries())laps.append(el('div','', 'Tour '+(i+1)+' · '+formatTime(v)));
  $('result-summary').append(laps)
 }
 const net=activeSetup.board?'GAIN NET '+cash(result.amount-result.debtPaid)+' · +'+result.points+(result.points===1?' PT':' PTS'):'MEILLEUR TOUR '+formatTime(race.player.bestLap);
 finishBoard(race,before,before?standings(career.league):null,portrait,driverName(),net,result.groups);
 if(activeSetup.board&&result.other?.length){
  for(const other of result.other){
   const table=el('details','lap-history');
   table.append(el('summary','','Course simulée · '+other.tier+' · '+other.winner));
   for(const d of other.rows)table.append(el('div','sim-result',d.rank+'. '+d.name+' · +'+d.points+' pts · '+cash(d.prize)));
   $('result-summary').append(table)
  }
 }
 $('result-standings').hidden=!activeSetup.board;$('result-retry').textContent=activeSetup.board?'INSCRIPTIONS':'REJOUER';$('result-next').textContent=activeSetup.board?'GARAGE':'CONTINUER';$('result-overlay').hidden=false;
}
$('home').onclick=()=>view('menu');$('garage-btn').onclick=()=>view('garage');$('career-btn').onclick=()=>view('career');$('settings-btn').onclick=()=>view('settings');for(const b of document.querySelectorAll('[data-back]'))b.onclick=()=>view('menu');$('mode').onchange=drawTracks;
$('race-btn').onclick=()=>beginRace();$('garage-race-btn').onclick=()=>{$('mode').value='career';view('league')};$('repair-btn').onclick=()=>{if(repair(career)){persist();stats();drawGarage()}};$('partial-repair-btn').onclick=()=>{if(partialRepair(career,10)){persist();stats();drawGarage()}};$('emergency-repair-btn').onclick=()=>{if(emergencyRepair(career)){persist();stats();drawGarage();notify('Secours du sponsor : voiture à 35 % de condition.')}};$('league-standings').onclick=()=>view('career');$('stage-back').onclick=()=>{pendingSetup=null;view('league')};$('stage-start').onclick=()=>{if(!pendingSetup)return;const setup=pendingSetup;pendingSetup=null;if(setup.arcade)consumeMarket(career);persist();beginRace(setup)};$('advance-btn').onclick=()=>{if((career.league.debt?repayAdvance:sponsorAdvance)(career)){persist();stats();drawMarket()}};function setCombat(enabled){if(!enabled&&marketSelection(career).length){for(const id of marketSelection(career))marketReturn(career,id);persist();stats();notify('Équipement remboursé. Marché fermé en mode sans armes.')}settings.arcade=enabled;try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}if(!$('league').hidden)drawLeague();if(!$('market-page').hidden){if(enabled)drawMarket();else view('menu')}applySettings()}$('arcade-toggle').onchange=e=>setCombat(e.target.checked);$('combat-toggle').onchange=e=>setCombat(e.target.checked);$('auto-drive').onclick=()=>{settings.autoGas=!settings.autoGas;try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}applySettings()};$('pause-btn').onclick=()=>togglePause();$('resume').onclick=()=>togglePause(false);$('restart').onclick=()=>beginRace(activeSetup);$('quit').onclick=()=>{if(activeSetup.benchmark){stopRace();view('settings');return}const league=!!activeSetup.board;if(league&&race&&!race.ended){race.ended=true;race.rank=race.cars.length;race.results=orderCars(race).map((c,i)=>({rank:i+1,name:c.name,id:c.id,leagueId:c.leagueId,damage:c.damage,wrecked:c.wrecked,time:c.finish}));settleLeague(career,race,{...activeSetup,abandoned:true});persist()}stopRace();view(league?'garage':'menu')};$('result-retry').onclick=()=>{if(activeSetup.board){stopRace();view('league')}else beginRace(activeSetup)};$('result-next').onclick=()=>{const league=!!activeSetup.board;stopRace();view(league?'garage':'menu')};$('result-standings').onclick=()=>{stopRace();view('career')};
for(const [id,key] of [['pixel-toggle','pixels'],['auto-gas','autoGas'],['touch-toggle','touch'],['fps-toggle','fps']])$(id).onchange=e=>{settings[key]=e.target.checked;try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}applySettings()};
$('benchmark').onclick=()=>beginRace({track:TRACKS.find(t=>t.id==='night'),mode:'practice',difficulty:'standard',arcade:true,benchmark:true});
$('reset-save').onclick=()=>{if(confirm('Recommencer avec les crédits et la voiture de départ ? Les records par tour et le palmarès des finales seront conservés.')){career=fresh(career);persist();view('settings');notify('Carrière réinitialisée.')}};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&race&&!race.ended)togglePause(true)});window.addEventListener('resize',()=>renderer?.resize());
let installer;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e});
$('offline-btn').onclick=async()=>{if(installer){await installer.prompt();installer=null}else if('serviceWorker'in navigator){$('offline-status').textContent='Enregistré en local après le premier chargement. Sur iOS : Partager → Sur l’écran d’accueil.'}else $('offline-status').textContent='Installation non disponible ici.'};
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{
 if(!race&&!$('menu').hidden)location.reload();
 else $('offline-status').textContent='Une mise à jour est prête. Recharge le jeu après ta course.'
},{once:true});
if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>{$('offline-status').textContent='Application mise en cache pour jouer hors ligne.'}).catch(()=>{$('offline-status').textContent='Mode hors ligne indisponible.'});
buildGuides();
installKeyboard({pause:togglePause});
$('options-btn').onclick=()=>view('settings');
for(const btn of ['market-btn','garage-market','league-market'])$(btn).onclick=()=>view('market-page');
$('market-combat').onchange=e=>setCombat(e.target.checked);
function repaint(value){
 $('paint-input').value=value;$('paint-input').dispatchEvent(new Event('input'));
 $('garage-paint').value=value;
 turntable('garage-sprite',career.selected,()=>value);
 const slot=document.querySelector('.selected .garage-car');slot?.replaceChildren(model(career.selected,value,184))
}
$('garage-paint').oninput=e=>repaint(e.target.value);
for(const [title,value] of [['Rouge','#ee432f'],['Orange','#ff8526'],['Jaune','#ffc932'],['Vert','#83d644'],['Turquoise','#23d0c5'],['Bleu','#3479ed'],['Violet','#c360f8'],['Blanc','#f2fafb']]){
 const btn=el('button');btn.title=title;btn.setAttribute('aria-label',title);btn.style.setProperty('--paint',value);
 btn.onclick=()=>repaint(value);$('swatches').append(btn)
}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('select,input,textarea'))return;
 if(race&&!paused&&!race.ended)return;
 const page=race?$(paused?'pause-overlay':'result-overlay'):document.querySelector('main:not([hidden]),.panel-page:not([hidden])');
 if(!page)return;
 if(e.key==='Escape'&&!race){e.preventDefault();(page.querySelector('[data-back],#stage-back')??$('home')).click();return}
 if(e.key!=='Enter'&&!e.key.startsWith('Arrow'))return;
 const choices=[...page.querySelectorAll('button:not(:disabled),summary')].filter(b=>b.getClientRects().length);
 if(!choices.length)return;
 const i=choices.indexOf(document.activeElement);
 if(e.key==='Enter'){
  if(i<0&&!e.repeat&&!e.target.matches?.('button,summary')){e.preventDefault();(page.querySelector('#stage-start,#resume,#result-next,.league-board:not(.locked) .cta:not(:disabled)')??choices[0]).click()}return
 }
 e.preventDefault();
 let next=choices[0];
 if(i>=0){
  const center=b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
  const [x,y]=center(choices[i]),vertical=['ArrowUp','ArrowDown'].includes(e.key),dir=['ArrowUp','ArrowLeft'].includes(e.key)?-1:1;
  let best=Infinity;next=choices[i];
  for(const b of choices){
   const [u,v]=center(b),dist=dir*(vertical?v-y:u-x),cross=Math.abs(vertical?u-x:v-y);
   if(dist>3&&dist+cross*2<best){next=b;best=dist+cross*2}
  }
 }
 next.focus();if(next.dataset.product)next.click();next.scrollIntoView({block:'nearest'})
});

applySettings();view('menu');$('race-btn').disabled=true;preloadArt().catch(()=>{}).finally(()=>$('race-btn').disabled=false);
