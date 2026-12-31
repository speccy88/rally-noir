import {acceptsShortcut} from './controls.mjs';

const $=id=>document.getElementById(id);
const arrows={gas:'↑',brake:'↓',left:'←',right:'→'};
const arrowLabels={gas:'Flèche haut',brake:'Flèche bas',left:'Flèche gauche',right:'Flèche droite'};
const storageKey='rally-noir-keyboard';
const modern={...arrows,boost:'Espace',pause:'P',fire:'F',mine:'G',oil:'H',pulse:'E',help:'F1',restart:'R'};
const dos={...modern,gas:'A',brake:'Z',boost:'Maj',fire:'Ctrl gauche',mine:'Alt gauche',horn:'Espace'};
let keys=modern;
const combat=[['fire','Tir'],['mine','Mine'],['oil','Huile'],['pulse','Onde']];
function cap(id,compact=false){
 const text=keys[id]??id;
 const arrow=arrows[id]===text;
 const short=compact?text.replace(' gauche',' g.'):text;
 const label=arrow?' data-arrow aria-label="'+arrowLabels[id]+'"':short!==text?' aria-label="'+text+'" title="'+text+'"':'';
 return '<kbd data-bind="'+id+'"'+label+'>'+short+'</kbd>'
}
const pair=(key,action)=>'<span class="kb-pair">'+key+'<span>'+action+'</span></span>';
function driving(compact=false){
 return [
  pair(cap('gas'),compact?'Gaz':'Accélérer'),
  pair(cap('left')+cap('right'),'Tourner'),
  pair(cap('brake'),compact?'Frein':'Freiner / reculer'),
  pair(cap('gas')+' + '+cap('boost'),'Turbo'),
  keys.horn?pair(cap('horn'),'Klaxon'):''
 ].join('')
}
function attack(compact=false){
 return '<span class="kb-combat">'+combat.map(([key,label])=>pair(cap(key,compact),key==='mine'&&keys===dos?'Mine':label)).join('')+'</span>'
}
function guide(){
 const rows=[
  ['gas','Accélérer'],...(keys===dos?[['left','Tourner','right'],['horn','Klaxon visuel']]:[['left','Tourner à gauche'],['right','Tourner à droite']]),
  ['brake','Freiner puis reculer'],['boost','Turbo en accélérant'],['restart','Recommencer'],
  ['pause','Pause ou reprise'],['help','Aide en course']
 ];
 const alternatives={boost:keys===modern?'Maj':null,pause:'Échap'};
 return '<div class="kb-table">'+rows.map(([key,label,second])=>pair(cap(key)+(second?cap(second):'')+(alternatives[key]?' ou '+cap(alternatives[key]):''),label)).join('')+'</div>'+
  '<div class="kb-arsenal"><b>COMBAT</b>'+attack()+'</div>'+
  (keys===dos?
  '<p class="kb-notes"><strong>DOS 1996</strong> · Maintiens <strong>A</strong> et appuie sur <strong>Maj</strong> pour le turbo. <strong>Espace</strong> affiche brièvement « KLAXON » à l’écran.</p>':
  '<p class="kb-notes">Tu peux aussi conduire avec <strong>W A S D</strong> sur un clavier QWERTY ou <strong>Z Q S D</strong> sur un clavier AZERTY. Pour le turbo, maintiens l’accélérateur sur la piste et appuie sur <strong>Espace</strong> ou <strong>Maj</strong>.</p>'+
  '<p class="kb-notes kb-arsenal">Pour l’onde, <strong>E</strong> fonctionne sur les deux claviers. Les anciens raccourcis restent actifs, <strong>Q</strong> en QWERTY ou <strong>A</strong> en AZERTY.</p>')
}
function reminders(stage){
 const banner=document.createElement('section');
 banner.className='kb-banner kb-desktop';banner.setAttribute('aria-label','Commandes au clavier');
 banner.innerHTML='<div class="kb-line"><b class="kb-head">'+(keys===dos?'DOS 1996':'CLAVIER')+'</b>'+driving()+
  pair(cap('pause'),'Pause')+
  '<button class="kb-toggle" aria-expanded="false" aria-keyshortcuts="F1">'+cap('help')+' Aide</button></div>'+
  '<div class="kb-line kb-sub">'+attack()+
  '<span class="kb-menu">'+pair(cap('Tab'),'Parcourir')+pair(cap('Entrée'),stage?'Départ':'Valider')+pair(cap('Échap'),'Retour')+'</span></div>'+
  '<div class="kb-extra" hidden>'+guide()+'</div>';
 const button=banner.querySelector('.kb-toggle'),extra=banner.querySelector('.kb-extra');
 extra.id=stage?'stage-keys':'menu-keys';button.setAttribute('aria-controls',extra.id);
 const toggle=(open=extra.hidden)=>{
  extra.hidden=!open;button.setAttribute('aria-expanded',String(open));
  if(open)banner.scrollIntoView({block:'nearest'})
 };
 button.onclick=()=>toggle();
 const page=$(stage?'staging':'menu');
 // First main action remains the first button in the navigation order.
 if(stage)page.querySelector('.section-head').after(banner);
 else page.querySelector('.start').after(banner);
 return {banner,extra,toggle}
}

export function installKeyboard({pause}){
 const game=$('game'),paused=$('pause-overlay'),results=$('result-overlay');
 let menu,stage;
 const activeRace=()=>!game.hidden&&results.hidden;
 const layoutLabel=document.createElement('label');
 layoutLabel.className='kb-layout';
 layoutLabel.innerHTML='Disposition du clavier <select id="keyboard-layout"><option value="modern">Standard</option><option value="dos">DOS 1996</option></select>';
 const select=layoutLabel.querySelector('select');
 try{if(localStorage.getItem(storageKey)==='dos')select.value='dos'}catch{}
 const section=document.createElement('section');
 section.className='kb-guide';section.setAttribute('aria-label','Clavier');
 const oldText=document.querySelector('#settings .guide + h3 + p');
 if(oldText)oldText.replaceWith(layoutLabel,section);
 const pausedGuide=section.cloneNode(true);
 pausedGuide.classList.add('kb-desktop');
 paused.querySelector('h2').after(pausedGuide);

 const tray=document.createElement('aside');
 tray.className='kb-live kb-desktop';tray.setAttribute('aria-label','Raccourcis en course');
 const horn=document.createElement('span');
 horn.className='kb-horn';horn.setAttribute('role','status');horn.textContent='KLAXON';horn.hidden=true;
 game.append(tray,horn);
 $('pause-btn').setAttribute('aria-keyshortcuts','P Escape F1');
 $('resume').setAttribute('aria-keyshortcuts','P Escape');
 $('restart').setAttribute('aria-keyshortcuts','R');
 $('stage-start').setAttribute('aria-keyshortcuts','Enter');

 const root=document.documentElement;
 const keyboard=()=>root.classList.add('rn-keys');
 // Only show permanent reminders when a hardware keyboard is likely or has been used.
 if(!navigator.maxTouchPoints||matchMedia('(any-pointer: fine)').matches)keyboard();
 function refresh(){
  const arcade=$('combat-toggle').checked;
  menu.banner.classList.toggle('kb-quiet',!arcade||$('mode').value==='time-trial');
  stage.banner.classList.toggle('kb-quiet',!arcade);
  section.classList.toggle('kb-quiet',!arcade)
 }
 window.addEventListener('change',refresh);
 const controls=$('touch-controls'),caps=new Map();
 function displayLayout(){
  keys=select.value==='dos'?dos:modern;
  controls.dataset.keyboardLayout=select.value;
  menu?.banner.remove();stage?.banner.remove();
  menu=reminders(false);stage=reminders(true);
  section.innerHTML=pausedGuide.innerHTML=guide();
  tray.innerHTML=driving(true)+attack(true)+pair(cap('pause'),'Pause')+
   '<button class="kb-toggle" aria-keyshortcuts="F1">'+cap('help')+' Aide</button>';
  tray.querySelector('button').onclick=assistance;
  caps.clear();
  for(const node of tray.querySelectorAll('kbd')){
   const id=node.dataset.bind;
   if(!caps.has(id))caps.set(id,[]);
   caps.get(id).push(node)
  }
  for(const btn of controls.querySelectorAll('[data-control]')){
   const id=btn.dataset.control;
   if(!keys[id])continue;
   btn.dataset.keycap=keys[id].replace(' gauche',' g.');caps.get(id)?.push(btn)
  }
  refresh()
 }
 select.onchange=()=>{
  try{localStorage.setItem(storageKey,select.value)}catch{}
  displayLayout()
 };
 displayLayout();
 let hornTimer;
 controls.addEventListener('race-key',({detail:{action,on}})=>{
  if(on&&!root.classList.contains('rn-keys'))keyboard();
  for(const k of caps.get(action)??[])k.classList.toggle('kb-lit',on);
  if(action==='horn'&&on){
   horn.hidden=false;clearTimeout(hornTimer);
   hornTimer=setTimeout(()=>{horn.hidden=true},600)
  }
 });
 const transitions=new MutationObserver(()=>{
  if(game.hidden||!paused.hidden||!results.hidden)horn.hidden=true;
  if($('menu').hidden||!game.hidden)menu.toggle(false);
  if($('staging').hidden||!game.hidden)stage.toggle(false);
  refresh()
 });
 for(const page of [$('menu'),$('staging'),game,paused,results])transitions.observe(page,{attributes:true,attributeFilter:['hidden']});
 function assistance(){
  if(activeRace()){
   pause(paused.hidden);
   if(!paused.hidden){paused.scrollTop=0;$('resume').focus({preventScroll:true})}
  }else if(game.hidden){
   if(!$('menu').hidden)menu.toggle();
   else if(!$('staging').hidden)stage.toggle()
  }
 }
 window.addEventListener('keydown',e=>{
  if(!acceptsShortcut(e))return;
  if(!root.classList.contains('rn-keys'))keyboard();
  if(e.code==='F1'&&(activeRace()||(game.hidden&&(!$('menu').hidden||!$('staging').hidden)))){
   e.preventDefault();if(!e.repeat)assistance();return
  }
  if(game.hidden&&e.code==='Escape'){
   const open=[menu,stage].find(x=>!x.extra.hidden);
   if(open){e.preventDefault();e.stopImmediatePropagation();open.toggle(false);return}
  }
 })
}
