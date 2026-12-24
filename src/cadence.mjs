// Use animation timestamps, never simulation steps. No time spent paused or
// during the initial scene upload counts toward the performance sample.
export class Cadence {
 constructor(test=false){
  this.elapsed=0;this.frames=0;this.rate=0;this.quality=1;
  this.samples=test?[]:null;this.resetClock()
 }
 resetClock(){this.last=null;this.slow=0;this.good=0;this.ms=0;this.n=0}
 sample(now){
  const prev=this.last;this.last=now;
  if(prev===null||now<=prev)return false;
  const delta=now-prev;
  this.samples?.push(delta);this.frames++;this.elapsed+=delta;
  this.ms+=delta;this.n++;
  if(this.ms<990)return false;
  this.rate=this.n*1000/this.ms;this.n=this.ms=0;
  this.slow=this.rate<55?this.slow+1:0;
  this.good=this.rate>=59?this.good+1:0;
  // A sustained slowdown reduces render pixels only. Slow recovery keeps
  // the view stable when the GPU is very close to its fill-rate budget.
  if(this.slow>=2&&this.quality>.7){
   this.quality=Math.max(.7,Math.round(this.quality*10-1)/10);this.slow=0
  }else if(this.good>=12&&this.quality<1){
   this.quality=Math.min(1,Math.round(this.quality*10+1)/10);this.good=0
  }
  return true
 }
 result(){
  const sorted=this.samples?.slice().sort((a,b)=>a-b)??[];
  return {mean:this.elapsed?this.frames*1000/this.elapsed:0,frames:this.frames,
   p95:sorted[Math.ceil(sorted.length*.95)-1]??0,slow:sorted.filter(x=>x>25).length}
 }
}
