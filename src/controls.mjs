// Physical positions work with both WASD (QWERTY) and ZQSD (AZERTY).
// E is independent of that choice. KeyQ preserves the original pulse binding.
const keyMap=Object.freeze({
 ArrowLeft:'left', KeyA:'left', ArrowRight:'right',KeyD:'right',
 ArrowUp:'gas', KeyW:'gas', ArrowDown:'brake',KeyS:'brake',
 Space:'boost', ShiftLeft:'boost', ShiftRight:'boost',
 KeyF:'fire', KeyG:'mine', KeyH:'oil', KeyE:'pulse', KeyQ:'pulse'
});
const dosMap=Object.freeze({
 ArrowLeft:'left',ArrowRight:'right',KeyA:'gas',KeyZ:'brake',
 ShiftLeft:'boost',ShiftRight:'boost',Space:'horn',
 ControlLeft:'fire',AltLeft:'mine',KeyH:'oil',KeyE:'pulse'
});
export function keyAction(code,layout='modern',key){
 if(layout!=='dos')return keyMap[code];
 // The manual names the letters printed on the keys, even on AZERTY.
 if(code?.startsWith('Key')&&/^[a-z]$/i.test(key))code='Key'+key.toUpperCase();
 return dosMap[code]
}
const available=e=>!e.defaultPrevented&&!e.metaKey&&!e.isComposing&&
 !e.target?.matches?.('input,textarea,select,[contenteditable=true]');
export const acceptsShortcut=e=>available(e)&&!e.ctrlKey&&!e.altKey;

export class Controls{
 keys=new Map();taps=new Set();pointers=new Map();active=new Set();
 constructor(root,{onPause=()=>{},onRestart=()=>{}}={}){
  this.root=root;this.handlers=[];this.pollGamepad=typeof navigator.getGamepads==='function';
  const add=(el,type,handler,options)=>{el.addEventListener(type,handler,options);this.handlers.push(()=>el.removeEventListener(type,handler,options))};
  const game=root.closest?.('#game'),pause=game?.querySelector('#pause-overlay'),results=game?.querySelector('#result-overlay');
  const layout=root.dataset?.keyboardLayout;
  add(window,'keydown',e=>{
   if(!available(e)||results?.hidden===false)return;
   // Only racing in DOS mode owns the left modifiers. Never take Ctrl+R,
   // Ctrl+P, right modifiers, AltGr, or shortcuts started outside the game.
   const modified=e.ctrlKey||e.altKey;
   if(!modified&&(e.code==='Escape'||e.code==='KeyP')){
    e.preventDefault();if(!e.repeat)onPause();return
   }
   if(!modified&&e.code==='KeyR'){
    e.preventDefault();if(!e.repeat)onRestart();return
   }
   // Paused menus retain native Space/Enter activation and arrow navigation.
   if(pause?.hidden===false)return;
   if(modified&&(layout!=='dos'||e.getModifierState?.('AltGraph')||
    (e.ctrlKey&&e.code!=='ControlLeft'&&!this.keys.has('ControlLeft'))||
    (e.altKey&&e.code!=='AltLeft'&&!this.keys.has('AltLeft'))))return;
   const action=keyAction(e.code,layout,e.key);
   if(!action)return;
   e.preventDefault();
   if(e.repeat)return;
   this.keys.set(e.code,action);this.buffer(action);this.signal(action,true)
  });
  add(window,'keyup',e=>{
   const action=this.keys.get(e.code);
   if(!action)return;
   if(e.code==='AltLeft')e.preventDefault();
   this.keys.delete(e.code);
   for(const held of this.keys.values())if(held===action)return;
   this.signal(action,false)
  });
  for(const btn of root.querySelectorAll('[data-control]')){
   const action=btn.dataset.control;
   add(btn,'pointerdown',e=>{if(e.button>0)return;e.preventDefault();btn.setPointerCapture?.(e.pointerId);this.pointers.set(e.pointerId,{action,btn});this.buffer(action);btn.classList.add('pressed')});
   const end=e=>{if(e.type==='pointercancel')this.taps.delete(action);const p=this.pointers.get(e.pointerId);this.pointers.delete(e.pointerId);if(p&&![...this.pointers.values()].some(x=>x.btn===p.btn))p.btn.classList.remove('pressed')};
   for(const type of ['pointerup','pointercancel','lostpointercapture'])add(btn,type,end);
   add(btn,'contextmenu',e=>e.preventDefault());
  }
  add(window,'blur',()=>this.release());add(document,'visibilitychange',()=>{if(document.hidden)this.release()});
 }
 // The legend and visual horn consume only keys actually accepted by the game.
 signal(action,on){this.root.dispatchEvent?.(new CustomEvent('race-key',{detail:{action,on}}))}
 // Remember a quick tap even when pointerup precedes the next physics tick.
 buffer(action){if(['fire','mine','oil','pulse'].includes(action))this.taps.add(action)}
 release(){
  for(const action of this.keys.values())this.signal(action,false);
  this.active.clear();this.taps.clear();this.keys.clear();for(const p of this.pointers.values())p.btn.classList.remove('pressed');this.pointers.clear()
 }
 read(){
  // Keep the controls independent when several sources hold the same action.
  const active=this.active;active.clear();
  for(const action of this.taps)active.add(action);
  for(const action of this.keys.values())active.add(action);
  for(const p of this.pointers.values())active.add(p.action);
  this.taps.clear();
  let steer=(active.has('right')?1:0)-(active.has('left')?1:0),gas=active.has('gas')?1:0,brake=active.has('brake')?1:0,boost=active.has('boost'),pulse=active.has('pulse'),fire=active.has('fire'),mine=active.has('mine'),oil=active.has('oil');
  let pad;
  // Embedded browsers may expose getGamepads but deny its use. Keep touch
  // and keyboard active and avoid an exception every frame in that case.
  if(this.pollGamepad){
   try{pad=Array.prototype.find.call(navigator.getGamepads(),Boolean)}
   catch{this.pollGamepad=false}
  }
  if(pad){if(Math.abs(pad.axes[0]??0)>.15)steer=pad.axes[0];gas=Math.max(gas,pad.buttons[7]?.value??0,pad.buttons[0]?.pressed?1:0);brake=Math.max(brake,pad.buttons[6]?.value??0,pad.buttons[1]?.pressed?1:0);boost ||= !!pad.buttons[2]?.pressed;pulse ||= !!pad.buttons[3]?.pressed;fire ||= !!pad.buttons[5]?.pressed;mine ||= !!pad.buttons[4]?.pressed;oil ||= !!pad.buttons[12]?.pressed}
  return {steer,gas,brake,boost,pulse,fire,mine,oil};
 }
 close(){this.release();for(const off of this.handlers)off();this.handlers=[]}
}
