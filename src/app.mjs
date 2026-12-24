import {TRACKS,positionAt} from './tracks.mjs';
import {CARS,UPGRADES,createRace,step,speedKph,formatTime} from './sim.mjs';
import {loadCareer,saveCareer,fresh,unlocked,buyCar,buyUpgrade,upgradeCost,repair,repairCost,settleRace} from './career.mjs';
import {Controls} from './controls.mjs';
import {Renderer,preloadArt} from './render.mjs';
const $=id=>document.getElementById(id);
let career=loadCareer(),selected=TRACKS[0],race=null,renderer=null,controls=null,paused=false,raf=0,last=0,acc=0,frameTimes=[],activeSetup=null;
const settings={autoGas:false,touch:true,fps:false,...(()=>{try{return JSON.parse(localStorage.getItem('rally-noir-settings'))??{}}catch{return{}}})()};
const trackNames={cinder:'Cinder Valley',harbor:'Glass Harbor',pine:'Black Pine Pass',salt:'Saltline 9',night:'Neon Divide',ice:'Whiteout Basin'};
const envNames={cinder:'Désert · Aube',harbor:'Port industriel · Crépuscule',pine:'Forêt · Brume',salt:'Salines · Midi',night:'Corniche · Nuit',ice:'Plateau gelé · Neige'};
const surfaceNames={sand:'Sable',asphalt:'Asphalte',gravel:'Gravier',salt:'Sel',ice:'Glace'};
const upgrades={engine:'Moteur',tires:'Pneus rallye',handling:'Suspension',armor:'Carrosserie renforcée'};
const desc={engine:'Accélération et vitesse de pointe',tires:'Adhérence et stabilité sur terrain meuble',handling:'Direction plus réactive',armor:'Moins de dégâts lors des impacts'};
const cash=n=>Math.round(n).toLocaleString('fr-CA')+' $';
function notify(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(notify.t);notify.t=setTimeout(()=>$('toast').hidden=true,2200)}
function persist(){if(!saveCareer(career))notify('Stockage local indisponible : progression non sauvegardée.')}
function stats(){ $('money').textContent=cash(career.cash);$('pilot').textContent=career.wins>=6?'AS':career.completed&&Object.keys(career.completed).length>=3?'PRO':'ROOKIE';}
function view(name){for(const id of ['menu','garage','career','settings'])$(id).hidden=id!==name;window.scrollTo({top:0,behavior:'instant'});stats();if(name==='menu')drawTracks();if(name==='garage')drawGarage();if(name==='career')drawCareer();}
function el(tag,classes,text){const e=document.createElement(tag);if(classes)e.className=classes;if(text!==undefined)e.textContent=text;return e}
function preview(canvas,t){const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,k=Math.min(w/1800,h/1000)*.92;
 c.clearRect(0,0,w,h);c.save();c.translate((w-1800*k)/2,(h-1000*k)/2);c.scale(k,k);c.lineJoin='round';c.lineCap='round';
 c.beginPath();t.pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.strokeStyle='#192421';c.lineWidth=t.width+32;c.stroke();c.strokeStyle=t.edge;c.lineWidth=t.width+9;c.stroke();c.strokeStyle=t.road;c.lineWidth=t.width;c.stroke();const p=positionAt(t,0);c.fillStyle='#fff3d7';c.beginPath();c.arc(p.x,p.y,35,0,Math.PI*2);c.fill();c.restore();}
function drawTracks(){
 const mode=$('mode').value;const root=$('tracks');root.replaceChildren();
 TRACKS.forEach((t,i)=>{
  const locked=mode==='career'&&!unlocked(career,t),b=el('button','track'+(selected.id===t.id?' active':''));b.type='button';b.setAttribute('aria-pressed',String(selected.id===t.id));b.setAttribute('aria-disabled',String(locked));
  const picture=el('div','picture');picture.style.setProperty('--ground',t.ground);picture.style.backgroundImage='linear-gradient(90deg,#101820cc 0%,#10182099 48%,#10182022 100%),url(./assets/track-'+i+'.webp)';
  const cv=document.createElement('canvas');cv.width=240;cv.height=160;preview(cv,t);picture.append(cv,el('span','index',String(i+1).padStart(2,'0')));if(locked)picture.append(el('span','lock','VERROUILLÉ'));
  const info=el('div','track-info');info.append(el('h3','',trackNames[t.id]),el('small','',envNames[t.id]+' · '+surfaceNames[t.surface]));
  const meta=el('div','track-meta');meta.append(el('span','',t.laps+' TOURS'),el('span','',mode==='career'?cash(t.purse):'LIBRE'));info.append(meta);b.append(picture,info);
  b.onclick=()=>{if(locked){notify('Termine le circuit précédent sur le podium.');return}selected=t;drawTracks()};root.append(b);
 });
 if(mode==='career'&&!unlocked(career,selected)){selected=TRACKS.find(t=>unlocked(career,t))??TRACKS[0];drawTracks();return}
}
function drawGarage(){
 const root=$('cars');root.replaceChildren();
 const selectedCar=CARS.find(c=>c.id===career.selected)??CARS[0],selectedGarage=career.garage[selectedCar.id];
 $('garage-name').textContent=selectedCar.name.toUpperCase();$('garage-price').textContent='VALEUR · '+cash(selectedCar.price);$('garage-health').textContent='DÉGÂTS · '+Math.round(selectedGarage.damage)+' %';$('garage-sprite').src='./assets/car-'+CARS.indexOf(selectedCar)+'.webp';$('garage-sprite').alt=selectedCar.name;
 for(const t of CARS){
  const owned=career.owned.includes(t.id),chosen=career.selected===t.id,card=el('article','car-card'+(chosen?' selected':''));card.append(el('h3','',t.name));
  const image=document.createElement('div');image.className='garage-car';image.style.setProperty('--car',t.color);const sprite=el('img');sprite.src='./assets/car-'+CARS.indexOf(t)+'.webp';sprite.alt=t.name;image.append(sprite);image.innerHTML+='<svg viewBox="0 0 180 85" aria-hidden="true"><path d="M18 56L32 31 65 24 86 9h42l22 21 15 8 4 20-8 9H22Z" fill="var(--car)" stroke="#eee4c7" stroke-width="2"/><path d="M65 25l21-13h38l17 18H64z" fill="#152931"/><circle cx="50" cy="62" r="15" fill="#111921" stroke="#52635e" stroke-width="4"/><circle cx="141" cy="62" r="15" fill="#111921" stroke="#52635e" stroke-width="4"/><path d="M30 47h128" stroke="#ffe3a3" stroke-width="4"/></svg>';card.append(image);
  const spec=el('div','spec');for(const [n,v] of [['Puissance',t.accel/270],['Vitesse',t.top/395],['Adhérence',t.grip/6.65]]){spec.append(el('span','',n));const bar=el('div','bar'),fill=el('i');fill.style.width=(v*100)+'%';bar.append(fill);spec.append(bar)}card.append(spec);
  const btn=el('button',chosen?'secondary':'cta',chosen?'SÉLECTIONNÉ':owned?'CHOISIR':cash(t.price));btn.disabled=chosen||(!owned&&career.cash<t.price);btn.onclick=()=>{if(buyCar(career,t.id)){persist();stats();drawGarage()}};card.append(btn);root.append(card);
 }
 const g=career.garage[career.selected],u=$('upgrades');u.replaceChildren();
 for(const item of UPGRADES){const level=g.upgrades[item.id]??0,cost=upgradeCost(career,item.id),row=el('div','upgrade-row'),left=el('div');left.append(el('b','',upgrades[item.id]+' · NIV. '+level+'/3'),el('small','',desc[item.id]));const segments=el('div','upgrade-levels');for(let i=0;i<3;i++)segments.append(el('i',i<level?'filled':''));left.append(segments);const b=el('button','secondary',cost===null?'MAXIMUM':cash(cost));b.disabled=cost===null||career.cash<cost;b.onclick=()=>{if(buyUpgrade(career,item.id)){persist();stats();drawGarage()}};row.append(left,b);u.append(row)}
 $('damage').textContent=Math.round(100-g.damage)+' % · '+(g.damage>30?'Dégâts à réparer':'Prêt pour la course');$('repair-btn').textContent='RÉPARER · '+cash(repairCost(career));$('repair-btn').disabled=!g.damage||career.cash<repairCost(career);
}
function drawCareer(){
 const s=$('career-stats');s.replaceChildren();for(const [n,v] of [['COURSES',career.races],['VICTOIRES',career.wins],['CIRCUITS',Object.keys(career.completed).length+'/6']]){const a=el('article');a.append(el('small','',n),el('strong','',v));s.append(a)}
 const tbl=$('career-table');tbl.replaceChildren();
 for(const t of TRACKS){const r=el('div');r.append(el('b','',t.name),el('span','',career.completed[t.id]?'#'+career.completed[t.id]:unlocked(career,t)?'À courir':'Verrouillé'),el('span','',formatTime(career.best[t.id])));tbl.append(r)}
}
function applySettings(){ $('auto-gas').checked=!!settings.autoGas;$('touch-toggle').checked=!!settings.touch;$('fps-toggle').checked=!!settings.fps;$('touch-controls').hidden=!settings.touch;$('fps').hidden=!settings.fps}
function stopRace(){cancelAnimationFrame(raf);controls?.close();controls=null;race=null;paused=false;$('game').hidden=true;$('pause-overlay').hidden=true;$('result-overlay').hidden=true;document.body.style.overflow='';}
function beginRace(setup=null){
 if(race)stopRace();
 activeSetup=setup??{track:selected,mode:$('mode').value,difficulty:$('difficulty').value};
 if(activeSetup.mode==='career'&&!unlocked(career,activeSetup.track)){notify('Circuit verrouillé.');return}
 const car=CARS.find(c=>c.id===career.selected)??CARS[0],g=career.garage[car.id];
 race=createRace(activeSetup.track,{car,upgrades:g.upgrades,damage:activeSetup.mode==='career'?g.damage:0,mode:activeSetup.mode,difficulty:activeSetup.difficulty,laps:activeSetup.mode==='time-trial'?2:activeSetup.track.laps});
 $('game').hidden=false;document.body.style.overflow='hidden';$('race-title').textContent=race.track.name.toUpperCase();$('result-overlay').hidden=true;$('pause-overlay').hidden=true;applySettings();
 renderer=new Renderer($('race-canvas'),$('minimap'));controls=new Controls($('touch-controls'),{onPause:togglePause,onRestart:()=>{if(!race?.ended)beginRace(activeSetup)}});paused=false;acc=0;last=performance.now();frameTimes=[];raf=requestAnimationFrame(loop);
}
function togglePause(force){if(!race||race.ended)return;paused=force===undefined?!paused:!!force;controls?.release();$('pause-overlay').hidden=!paused;last=performance.now();acc=0}
function loop(now){
 if(!race)return;const dt=Math.min(.05,(now-last)/1000);last=now;
 if(!paused&&!race.ended){
  acc+=dt;const input=controls.read();if(settings.autoGas&&matchMedia('(pointer:coarse)').matches&&input.brake===0)input.gas=1;
  while(acc>=1/120){step(race,input,1/120);acc-=1/120}
 }
 renderer.draw(race);hud(now);
 if(race.ended){showResults();return}
 raf=requestAnimationFrame(loop)
}
function hud(now){
 const p=race.player;$('rank').replaceChildren(document.createTextNode(String(race.rank)),el('span','','/'+race.cars.length));$('lap').textContent=Math.min(p.lap||1,race.laps)+'/'+race.laps;$('timer').textContent=formatTime(race.elapsed);$('speed').textContent=speedKph(p);$('boost-meter').style.width=p.boost+'%';$('damage-meter').style.width=(100-p.damage)+'%';$('offroad').hidden=!p.off;$('countdown').textContent=race.countdown>0?String(Math.ceil(race.countdown)):race.elapsed<.65?'GO!':'';
 if(settings.fps){frameTimes.push(now);while(frameTimes.length&&now-frameTimes[0]>1000)frameTimes.shift();$('fps').textContent=frameTimes.length>1?Math.round((frameTimes.length-1)*1000/(now-frameTimes[0]))+' FPS':'—'}
}
function showResults(){
 if(!$('result-overlay').hidden)return;controls?.release();const result=settleRace(career,race);if(!result)return;persist();stats();
 $('result-title').textContent=result.finished?(result.rank===1?'VICTOIRE !':'ARRIVÉE · #'+result.rank):'TEMPS ÉCOULÉ';
 $('result-summary').textContent=(result.amount?cash(result.amount)+' · ':'')+'Temps : '+formatTime(result.time)+' · Dégâts : '+result.damage+' %';
 const rows=$('result-rows');rows.replaceChildren();for(const item of race.results){const r=el('div','row'+(item.id===0?' you':''));r.append(el('span','','#'+item.rank+' '+item.name),el('span','',formatTime(item.time)));rows.append(r)}$('result-overlay').hidden=false;
}
$('home').onclick=()=>view('menu');$('garage-btn').onclick=()=>view('garage');$('career-btn').onclick=()=>view('career');$('settings-btn').onclick=()=>view('settings');for(const b of document.querySelectorAll('[data-back]'))b.onclick=()=>view('menu');$('mode').onchange=drawTracks;
$('race-btn').onclick=()=>beginRace();$('garage-race-btn').onclick=()=>beginRace();$('repair-btn').onclick=()=>{if(repair(career)){persist();stats();drawGarage()}};$('pause-btn').onclick=()=>togglePause();$('resume').onclick=()=>togglePause(false);$('restart').onclick=()=>beginRace(activeSetup);$('quit').onclick=()=>{stopRace();view('menu')};$('result-retry').onclick=()=>beginRace(activeSetup);$('result-next').onclick=()=>{stopRace();view('menu')};
for(const [id,key] of [['auto-gas','autoGas'],['touch-toggle','touch'],['fps-toggle','fps']])$(id).onchange=e=>{settings[key]=e.target.checked;try{localStorage.setItem('rally-noir-settings',JSON.stringify(settings))}catch{}applySettings()};
$('reset-save').onclick=()=>{if(confirm('Réinitialiser les crédits, véhicules et résultats locaux ?')){career=fresh();persist();view('settings');notify('Carrière réinitialisée.')}};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&race&&!race.ended)togglePause(true)});window.addEventListener('resize',()=>renderer?.resize());
let installer;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e});
$('offline-btn').onclick=async()=>{if(installer){await installer.prompt();installer=null}else if('serviceWorker'in navigator){$('offline-status').textContent='Enregistré en local après le premier chargement. Sur iOS : Partager → Sur l’écran d’accueil.'}else $('offline-status').textContent='Installation non disponible ici.'};
if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').then(()=>{$('offline-status').textContent='Application mise en cache pour jouer hors ligne.'}).catch(()=>{$('offline-status').textContent='Mode hors ligne indisponible.'});
const hero=new Image();hero.onload=()=>document.querySelector('.hero-art').classList.add('has-art');hero.src='./assets/hero.webp';
applySettings();view('menu');$('race-btn').disabled=true;preloadArt().catch(()=>{}).finally(()=>$('race-btn').disabled=false);
