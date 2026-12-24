import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls,keyAction,acceptsShortcut} from '../src/controls.mjs';

function fixture(t,gamepadApi={},keyboardLayout='modern'){
 const win=new EventTarget(),doc=new EventTarget(),paused={hidden:true},results={hidden:true};
 const game={querySelector:selector=>selector==='#pause-overlay'?paused:results};
 for(const [key,value] of [['window',win],['document',doc],['navigator',gamepadApi]]){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
 }
 let restarts=0;
 const signals=[];
 const root=Object.assign(new EventTarget(),{dataset:{keyboardLayout},querySelectorAll:()=>[],closest:()=>game});
 root.addEventListener('race-key',e=>signals.push(e.detail));
 const controls=new Controls(
  root,
  {onPause:()=>{paused.hidden=!paused.hidden;controls.release()},onRestart:()=>restarts++}
 );
 t.after(()=>controls.close());
 function key(code,fields={},kind='keydown'){
  const e=new Event(kind,{cancelable:true});
  Object.assign(e,{code},fields);win.dispatchEvent(e);
  return e.defaultPrevented
 }
 return {down:key,up:code=>key(code,{},'keyup'),read:()=>controls.read(),paused,results,restarts:()=>restarts,signals}
}

test('physical movement keys work across QWERTY and AZERTY, with arrow alternatives',t=>{
 const {down,up,read}=fixture(t);
 for(const [w,a] of [['w','a'],['z','q']]){
  down('KeyW',{key:w});down('KeyA',{key:a});down('Space');
  const r=read();assert.equal(r.steer,-1);assert.equal(r.gas,1);assert.ok(r.boost);
  down('ArrowUp');up('KeyW');assert.equal(read().gas,1);
  up('ArrowUp');up('KeyA');up('Space');assert.equal(read().gas,0);
 }
 down('ArrowDown');down('ArrowRight');down('ShiftRight');
 assert.equal(read().brake,1);assert.equal(read().steer,1);assert.equal(read().boost,true);
});
test('displayed combat keys and legacy pulse binding buffer taps only once',t=>{
 const {down,up,read}=fixture(t);
 for(const [key,action] of [['KeyE','pulse'],['KeyQ','pulse'],['KeyF','fire'],['KeyG','mine'],['KeyH','oil']]){
  assert.equal(keyAction(key),action);assert.ok(down(key));up(key);
  assert.equal(read()[action],true);assert.equal(read()[action],false)
 }
});
test('browser shortcuts, typing, composition and navigation retain native actions',t=>{
 const {down,read,restarts}=fixture(t);
 for(const mods of [{metaKey:true},{ctrlKey:true},{altKey:true},{isComposing:true}]){
  assert.ok(!down('KeyR',mods));assert.ok(!down('KeyW',mods))
 }
 assert.equal(restarts(),0);assert.equal(read().gas,0);
 assert.equal(acceptsShortcut({target:{matches:()=>true}}),false);
 assert.equal(acceptsShortcut({defaultPrevented:true}),false);
 assert.ok(!down('F1'));assert.ok(down('KeyR'));down('KeyR',{repeat:true});assert.equal(restarts(),1)
});
test('pause and results do not capture movement, boost or action keys',t=>{
 const {down,read,paused,results,restarts}=fixture(t);
 down('ArrowUp');down('KeyP');assert.equal(paused.hidden,false);
 assert.equal(down('Space'),false);assert.equal(down('KeyF'),false);
 down('Escape');assert.equal(paused.hidden,true);
 down('ArrowUp',{repeat:true});
 assert.equal(read().gas,0);assert.equal(read().boost,false);assert.equal(read().fire,false);
 results.hidden=false;
 assert.equal(down('Space'),false);assert.equal(down('KeyR'),false);
 assert.equal(restarts(),0)
});

test('unavailable gamepad permission leaves keyboard and touch polling active',t=>{
 let probes=0;
 const {down,read}=fixture(t,{getGamepads(){probes++;throw new Error('Access denied')}});
 down('ArrowUp');assert.equal(read().gas,1);assert.equal(read().gas,1);assert.equal(probes,1)
});

test('DOS 1996 follows the printed A and Z keys on QWERTY and AZERTY',t=>{
 const {down,up,read}=fixture(t,{},'dos');
 for(const [gas,brake] of [['KeyA','KeyZ'],['KeyQ','KeyW']]){
  down(gas,{key:'a'});down('ShiftLeft');down('ArrowRight');
  const r=read();assert.equal(r.gas,1);assert.equal(r.steer,1);assert.ok(r.boost);assert.ok(!r.pulse);
  up(gas);up('ShiftLeft');up('ArrowRight');
  down(brake,{key:'Z'});down('ArrowLeft');
  assert.equal(read().brake,1);assert.equal(read().steer,-1);
  up(brake);up('ArrowLeft');
 }
 assert.ok(!down('KeyA',{key:'q'}));assert.ok(!down('KeyZ',{key:'w'}));
 assert.ok(!down('ArrowUp'));assert.ok(!down('KeyF'));assert.ok(!down('KeyG'))
});

test('DOS 1996 horn is a visual signal only, without boosting or repeating',t=>{
 const {down,up,read,signals,paused,results}=fixture(t,{},'dos');
 assert.ok(down('Space'));down('Space',{repeat:true});
 assert.ok(!read().boost);
 assert.deepEqual(signals,[{action:'horn',on:true}]);up('Space');
 assert.deepEqual(signals.at(-1),{action:'horn',on:false});
 down('KeyP');assert.equal(paused.hidden,false);assert.ok(!down('Space'));
 down('Escape');results.hidden=false;assert.ok(!down('Space'));
 assert.equal(signals.length,2)
});

test('DOS 1996 allows steering while firing and only captures left modifiers on track',t=>{
 const {down,up,read,restarts,paused}=fixture(t,{},'dos');
 assert.ok(!down('ControlRight',{ctrlKey:true}));assert.ok(!down('AltRight',{altKey:true}));
 assert.ok(!down('KeyA',{ctrlKey:true}));assert.ok(!down('ArrowLeft',{altKey:true}));
 assert.ok(down('ControlLeft',{ctrlKey:true}));
 assert.ok(down('KeyA',{ctrlKey:true}));assert.ok(down('ArrowLeft',{ctrlKey:true}));
 assert.equal(read().gas,1);assert.equal(read().steer,-1);assert.equal(read().fire,true);
 assert.ok(!down('KeyR',{ctrlKey:true}));assert.ok(!down('KeyP',{ctrlKey:true}));
 assert.equal(restarts(),0);assert.ok(paused.hidden);
 up('ControlLeft');up('KeyA');up('ArrowLeft');
 assert.equal(read().fire,false);
 assert.ok(down('AltLeft',{altKey:true}));assert.ok(down('ArrowRight',{altKey:true}));
 up('AltLeft');assert.equal(read().mine,true);assert.equal(read().mine,false);
 up('ArrowRight');
 down('KeyH');down('KeyE');assert.ok(read().oil&&read().pulse);
 down('KeyP');assert.ok(!down('ControlLeft',{ctrlKey:true}));assert.ok(!down('AltLeft',{altKey:true}));
 down('KeyP');down('KeyR');assert.equal(restarts(),1)
});

test('held indicators clear only after the last matching input is released',t=>{
 const {down,up,signals}=fixture(t);
 down('KeyW');down('ArrowUp');up('ArrowUp');
 assert.ok(signals.every(({on})=>on));up('KeyW');
 assert.deepEqual(signals.at(-1),{action:'gas',on:false});
 down('ShiftLeft');window.dispatchEvent(new Event('blur'));
 assert.deepEqual(signals.at(-1),{action:'boost',on:false})
});
