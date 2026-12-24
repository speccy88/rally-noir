import test from 'node:test';
import assert from 'node:assert/strict';
import {Controls} from '../src/controls.mjs';

function mockButton(control){
 const button=new EventTarget(),classes=new Set();
 button.dataset={control};button.classList={add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)};
 return button;
}
function send(target,type,fields={}){const e=new Event(type,{cancelable:true});for(const [key,value] of Object.entries(fields))Object.defineProperty(e,key,{value});target.dispatchEvent(e);}
test('simultaneous touch and keyboard controls release on blur, hidden page, cancel, and close',()=>{
 const win=new EventTarget(),doc=new EventTarget(),gas=mockButton('gas'),left=mockButton('left'),brake=mockButton('brake'),pulse=mockButton('pulse');
 const globals=['window','document','navigator'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]);
 try{
  for(const [name,value] of [['window',win],['document',doc],['navigator',{}]])Object.defineProperty(globalThis,name,{value,configurable:true});
  let pauses=0,restarts=0;const control=new Controls({querySelectorAll:()=>[gas,left,brake,pulse]},{onPause:()=>pauses++,onRestart:()=>restarts++});
  const press=(button,id)=>send(button,'pointerdown',{pointerId:id});
  send(gas,'pointerdown',{pointerId:21,button:2});assert.equal(control.read().gas,0);
  send(pulse,'pointerdown',{pointerId:22,button:2});assert.equal(control.read().pulse,false);
  assert.equal(pulse.dispatchEvent(new Event('contextmenu',{cancelable:true})),false);
  press(gas,1);press(left,2);assert.equal(control.read().gas,1);assert.equal(control.read().steer,-1);assert(gas.classList.contains('pressed'));assert(left.classList.contains('pressed'));
  send(win,'keydown',{code:'Space'});assert(control.read().boost);
  send(win,'blur');assert.deepEqual(control.read(),{steer:0,gas:0,brake:0,boost:false,pulse:false,fire:false,mine:false,oil:false});assert(!gas.classList.contains('pressed'));
  press(gas,3);press(left,4);send(left,'pointercancel',{pointerId:4});assert.equal(control.read().gas,1);assert.equal(control.read().steer,0);
  doc.hidden=true;send(doc,'visibilitychange');assert.equal(control.read().gas,0);assert(!gas.classList.contains('pressed'));
  send(win,'keydown',{code:'Escape',repeat:false});send(win,'keydown',{code:'Escape',repeat:true});assert.equal(pauses,1);
  send(win,'keydown',{code:'KeyR',repeat:false});assert.equal(restarts,1);
  press(pulse,6);send(pulse,'pointerup',{pointerId:6});assert.equal(control.read().pulse,true);assert.equal(control.read().pulse,false);
  send(win,'keydown',{code:'KeyF'});send(win,'keyup',{code:'KeyF'});assert(control.read().fire);assert(!control.read().fire);
  press(pulse,7);send(pulse,'pointercancel',{pointerId:7});assert(!control.read().pulse);
  press(brake,5);control.close();assert(!brake.classList.contains('pressed'));assert.equal(control.read().brake,0);
  send(win,'keydown',{code:'KeyW'});assert.equal(control.read().gas,0);
 }finally{for(const [name,descriptor] of globals)if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
});
