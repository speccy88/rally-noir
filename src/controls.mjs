const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',Space:'boost',ShiftLeft:'boost',ShiftRight:'boost',KeyF:'fire',KeyQ:'pulse',KeyG:'mine',KeyH:'oil'};
export class Controls{
 keys=new Set();taps=new Set();pointers=new Map();
 constructor(root,{onPause=()=>{},onRestart=()=>{}}={}){
  this.root=root;this.handlers=[];
  const add=(el,type,handler,options)=>{el.addEventListener(type,handler,options);this.handlers.push(()=>el.removeEventListener(type,handler,options))};
  add(window,'keydown',e=>{if(e.target?.matches?.('input,textarea,select'))return;if(keyMap[e.code]){this.keys.add(e.code);if(!e.repeat)this.buffer(keyMap[e.code]);e.preventDefault()}else if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)onPause();e.preventDefault()}else if(e.code==='KeyR'&&!e.repeat){onRestart();e.preventDefault()}});
  add(window,'keyup',e=>{if(keyMap[e.code])this.keys.delete(e.code)});
  for(const btn of root.querySelectorAll('[data-control]')){
   const action=btn.dataset.control;
   add(btn,'pointerdown',e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);this.pointers.set(e.pointerId,{action,btn});this.buffer(action);btn.classList.add('pressed')});
   const end=e=>{if(e.type==='pointercancel')this.taps.delete(action);const p=this.pointers.get(e.pointerId);this.pointers.delete(e.pointerId);if(p&&![...this.pointers.values()].some(x=>x.btn===p.btn))p.btn.classList.remove('pressed')};
   for(const type of ['pointerup','pointercancel','lostpointercapture'])add(btn,type,end);
   add(btn,'contextmenu',e=>e.preventDefault());
  }
  add(window,'blur',()=>this.release());add(document,'visibilitychange',()=>{if(document.hidden)this.release()});
 }
 // Remember a quick tap even when pointerup precedes the next physics tick.
 buffer(action){if(['fire','mine','oil','pulse'].includes(action))this.taps.add(action)}
 release(){this.taps.clear();this.keys.clear();for(const p of this.pointers.values())p.btn.classList.remove('pressed');this.pointers.clear()}
 read(){const active=new Set([...this.taps,...[...this.keys].map(k=>keyMap[k]),...[...this.pointers.values()].map(x=>x.action)]);let steer=(active.has('right')?1:0)-(active.has('left')?1:0),gas=active.has('gas')?1:0,brake=active.has('brake')?1:0,boost=active.has('boost'),pulse=active.has('pulse'),fire=active.has('fire'),mine=active.has('mine'),oil=active.has('oil');
  this.taps.clear();
  const pad=typeof navigator.getGamepads==='function'?[...navigator.getGamepads()].find(Boolean):null;
  if(pad){if(Math.abs(pad.axes[0]??0)>.15)steer=pad.axes[0];gas=Math.max(gas,pad.buttons[7]?.value??0,pad.buttons[0]?.pressed?1:0);brake=Math.max(brake,pad.buttons[6]?.value??0,pad.buttons[1]?.pressed?1:0);boost ||= !!pad.buttons[2]?.pressed;pulse ||= !!pad.buttons[3]?.pressed;fire ||= !!pad.buttons[5]?.pressed;mine ||= !!pad.buttons[4]?.pressed;oil ||= !!pad.buttons[12]?.pressed}
  return {steer,gas,brake,boost,pulse,fire,mine,oil};
 }
 close(){this.release();for(const off of this.handlers)off();this.handlers=[]}
}
