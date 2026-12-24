// The road plane is z = 0. A downward pinhole projection leaves that plane
// unchanged; higher vertices move relative to the player's camera. The same
// world-space meshes cast static shadows in the terrain pass.
import {nearest,positionAt} from './tracks.mjs';

const TAU=Math.PI*2, EYE=298;
// Keep the active track only. The global catalogue holds all track records.
let lastTrack,lastScene;
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const polar=(a,r,z)=>[Math.cos(a)*r,Math.sin(a)*r,z];
const shade=(rgb,k)=>{
 const c=parseInt(rgb,16),channel=s=>Math.min(255,Math.round(((c>>>s)&255)*k));
 return '#'+(0x1000000+channel(16)*65536+channel(8)*256+channel(0)).toString(16).slice(1);
};
const orient=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
function hull(points){
 const chain=pts=>{
  const a=[];
  for(const p of pts){
   while(a.length>1&&orient(a[a.length-2],a[a.length-1],p)<=0)a.pop();
   a.push(p);
  }
  a.pop();return a;
 };
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 return chain(points).concat(chain(points.reverse()));
}
// Vertex indices are shared by adjacent facets. Projection coefficients and
// flat lighting are prepared once. Only two multiply-adds per axis remain.
function mesh(scene,p,angle=0,layer=0){
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const m={x:p.x,y:p.y,faces:[],points:[],layer,limit:0,lights:[]};
 scene.objects.push(m);
 function add(x,y,z){
  const X=p.x+x*cs-y*sn,Y=p.y+x*sn+y*cs;
  m.limit=Math.max(m.limit,Math.hypot(X-p.x,Y-p.y)+z*.16);
  const k=EYE/(EYE-z);
  const v={x:X,y:Y,z,u:X*k,v:Y*k,q:1-k,sx:0,sy:0};
  m.points.push(v);return v;
 }
 function face(v,color,unlit=false,double=false){
  const [a,b,c]=v;
  const x1=b.x-a.x,y1=b.y-a.y,z1=b.z-a.z,x2=c.x-a.x,y2=c.y-a.y,z2=c.z-a.z;
  const nx=y1*z2-y2*z1,ny=z1*x2-z2*x1,nz=x1*y2-x2*y1;
  const l=Math.hypot(nx,ny,nz);
  if(l<1e-6)return;
  const lambert=(-nx*.47-ny*.54+nz*.69)/l;
  const light=.52+.61*Math.max(0,lambert)+.12*lambert;
  m.faces.push({v,color:unlit?'#'+color:shade(color,light*scene.ambient),double});
 }
 function plane(x,y,z,w,h,color,unlit=false){
  face([add(x,y,z),add(x+w,y,z),add(x+w,y+h,z),add(x,y+h,z)],color,unlit);
 }
 function band(base,top,color){
  for(let i=0;i<base.length;i++){
   const j=(i+1)%base.length;
   face([base[i],base[j],top[j],top[i]],Array.isArray(color)?color[i%color.length]:color);
  }
 }
 function box(x,y,z,w,h,d,col,top=col){
  const poly=a=>[add(x,y,a),add(x+w,y,a),add(x+w,y+h,a),add(x,y+h,a)];
  const base=poly(z),upper=poly(z+d);
  band(base,upper,col);face(upper,top);
 }
 function bulb(x,y,z,color,size,flash=0){
  m.lights.push({v:add(x,y,z),color,size,flash});
 }
 return {add,face,plane,band,box,bulb,m};
}

const stripe={
 cinder:['b2442d','ebd8a1'],pine:['397441','c6b851'],harbor:['e6a32b','262d34'],
 night:['ad5873','403553'],salt:['378282','f0e8ca'],ice:['4789a8','e1f5ff'],ring:['3a7b99','b1d7db']
};
function rail(scene,track,side){
 const n=Math.ceil(track.length/21),step=track.length/n,r=track.width/2;
 const pts=[];
 for(let i=0;i<n;i++){
  const s=i*step,a=positionAt(track,s-13),b=positionAt(track,s+13);
  const ang=Math.atan2(b.y-a.y,b.x-a.x);
  const center=positionAt(track,s),nx=-Math.sin(ang)*side,ny=Math.cos(ang)*side;
  const x=center.x+nx*(r+24),y=center.y+ny*(r+24);
  const prev=positionAt(track,s-77),next=positionAt(track,s+77);
  const turn=next.angle-prev.angle;
  const bend=Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))>.28;
  pts.push({x,y,nx,ny,bend,valid:nearest(track,x,y).distance>r+21});
 }
 for(let i=0;i<n;i++){
  const a=pts[i],b=pts[(i+1)%n];
  const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5,w=Math.hypot(a.x-b.x,a.y-b.y);
  if(!a.valid||!b.valid||w>72||w<2||nearest(track,x,y).distance<r+21)continue;
  const h=a.bend?12:8.4,paint=stripe[track.id][i%2],outer=side===1;
  const {add,face,m}=mesh(scene,{x,y});
  m.wall=true;
  const v=(p,d,z)=>add(p.x-x+p.nx*d,p.y-y+p.ny*d,z);
  function quad(u,h1,t,h2,color,lit=true){
   const f=[v(a,u,h1),v(b,u,h1),v(b,t,h2),v(a,t,h2)];
   face(outer?f:f.reverse(),color,!lit);
  }
  // The near foot follows the collision boundary (road half-width + 18).
  // Bevels pick up the horizon light, even on a shaded face of the barrier.
  const color=a.bend?paint:track.id==='pine'?'856548':track.id==='ice'?'7998a9':'68747b';
  const rib=a.bend?paint:i%4===0?'dca444':'a2a6a1';
  quad(-6,0,-5,2.4,'24272b');
  quad(-5,2.4,-4,h-2,color);
  quad(-4,h-2,-2,h,a.bend?paint:'c4c7b8');
  quad(-2,h,3,h,color);
  quad(3,h,5,h-2,'434751');
  quad(5,h-2,6,0,'353d42');
  // Close the visible ends where a concrete block meets a lower rail.
  if(!pts[(i+n-1)%n].valid||a.bend&&!pts[(i+n-1)%n].bend)
   face([v(a,-6,0),v(a,6,0),v(a,3,h),v(a,-2,h)],'292729',true,true);
  if(!pts[(i+2)%n].valid||a.bend&&!b.bend)
   face([v(b,-6,0),v(b,6,0),v(b,3,h),v(b,-2,h)],'292729',true,true);
  if(!a.bend){
   const dx=(b.x-a.x)/w,dy=(b.y-a.y)/w;
   const peg=(k,d)=>add(a.x-x+k*dx+d*a.nx,a.y-y+k*dy+d*a.ny,h+.3);
   face([peg(0,-3),peg(3,-3),peg(3,4),peg(0,4)],rib,false,true);
  }
 }
}

function stoneChip(scene,p,r,h,rnd,palette){
 const {add,face}=mesh(scene,p,rnd()*TAU,1);
 const foot=Array.from({length:5},(_,j)=>add(...polar((j+.21*rnd())*TAU/5,r*(.75+.25*rnd()),0)));
 const apex=add(r*.2,-r*.17,h);
 for(let i=0;i<5;i++)face([foot[i],foot[(i+1)%5],apex],palette[i%palette.length]);
}
function cliff(scene,p,r,h,rnd,stone,high){
 const n=6+(rnd()*3|0),{add,face}=mesh(scene,p,rnd()*TAU,1);
 const foot=[],mid=[],crown=[];
 const phase=rnd()*.18;
 const height=.75+.24*phase/.18,tilt=.16*Math.sin(p.x*.051),sx=.81+.2*Math.sin(p.y*.065);
 const vertex=(a,R,z)=>add(Math.cos(a)*R*sx+z*tilt,Math.sin(a)*R,z*height);
 for(let j=0;j<n;j++){
  const a=(j+rnd()*.26)*TAU/n,R=r*(.82+.16*rnd());
  foot.push(vertex(a,R,0));
  mid.push(vertex(a+phase,R*(.8+.25*rnd()),h*(.34+.32*rnd())));
  crown.push(vertex(a+.28,R*(.38+.23*rnd()),h*(.75+.21*rnd())));
 }
 const peak=add((tilt-.1)*r,-.15*r,h*height);
 for(let j=0;j<n;j++){
  const k=(j+1)%n;
  face([foot[j],foot[k],mid[k],mid[j]],stone[j%3]);
  face([mid[j],mid[k],crown[k]],stone[(j+1)%3]);
  face([mid[j],crown[k],crown[j]],stone[j%3]);
  face([crown[j],crown[k],peak],high[j%2]);
 }
}

function spruce(scene,p,r,rnd,snow){
 const h=r*(2.05+.58*rnd()),n=8;
 const {add,face,box}=mesh(scene,p,rnd()*TAU,2);
 box(-1.6,-1.6,0,3.2,3.2,h*.29,'4b3325');
 const colors=snow?['9ec0ca','d4e8ee','b2d4dd','f6faf3']:['366748','2a603c','517944','386748'];
 for(let k=0;k<3;k++){
  const rad=r*(1-k*.218),base=h*(.14+.23*k);
  const ring=[],edge=[];
  for(let j=0;j<n;j++){
   const a=(j+k*.56)*TAU/n,rr=rad*(j%2?.49:.81)+rnd()*.16*rad,z=base+rnd()*h*.04+(j%2?h*.066:0);
   ring.push(add(...polar(a,rr,z)));
   edge.push(add(...polar(a,rr*.93,z+h*.045)));
  }
  const apex=add(.07*r,-.08*r,h*(.57+.215*k));
  for(let j=0;j<n;j++){
   const next=(j+1)%n;
   face([ring[j],ring[next],edge[next],edge[j]],snow?'395b64':'142f21');
   face([edge[j],edge[next],apex],colors[(j+k)%4]);
  }
 }
}

function cargo(scene,p,rnd){
 const {box,plane}=mesh(scene,p,p.angle,1);
 const color=['a94724','267287','ad793c','6e7574','935033'][Math.floor(rnd()*5)];
 const h=rnd()>.6?35:19;
 box(-26,-11,0,52,22,h,color,'202a32');
 if(h>20)box(-26.3,-11.2,16,52.6,22.4,2,'2a3438');
 plane(-25,-10,h+.1,50,20,color);
 for(let j=0;j<12;j++)plane(-23+j*4,-8.7,h+.2,1.3,17.4,'1c24384a',true);
 for(const x of [-26,23])for(const y of [-11,8])plane(x,y,h+.3,3,3,'d2a969');
 plane(-20,-8,h+.3,9,4,'d6cfb5');
 plane(-19,-7,h+.4,7,1,'372a21');
}

function silo(scene,p,r,h){
 const {add,face,band,plane,box}=mesh(scene,p,p.angle,1);
 const n=12;
 const rim=(z,width)=>Array.from({length:n},(_,i)=>add(...polar(i*TAU/n,width,z)));
 const a=rim(0,r+1),b=rim(3,r),d=rim(h-6,r),e=rim(h-3,r+.5),f=rim(h,r-.6);
 band(a,b,'383e42');band(b,d,'a2a49b');band(d,e,'dd762d');band(e,f,'686d6b');
 const cap=add(0,0,h+3);
 for(let j=0;j<n;j++)face([f[j],f[(j+1)%n],cap],j%2?'aea99b':'919489');
 box(-3,-3,h+2,6,6,2,'343b3c','d1b988');
 plane(-2,-2,h+4.1,4,4,'474947');
}

function mast(scene,p,color,i){
 const {box,plane,bulb}=mesh(scene,p,p.angle,3),stadium=scene.id==='ring',deck=stadium?48:36;
 box(-6,-5,0,12,10,4,'373b42','8f9093');
 box(-2.2,-2,4,4.4,4,deck-4,'788591');
 box(-3,-3,deck-7,6,6,2,'af6826');
 box(-10,-4,deck,20,7,4,'323941','5d7283');
 for(const x of [-8,-2,4]){
  plane(x,-3,deck+4.1,4,4,'edf9ff',true);
  bulb(x+2,-1,deck+4.3,color,12);
 }
 if(i%3===0)bulb(-9,3,deck+5,'#ee4b37',5,i+1);
}
function stadium(scene,p){
 const {box,plane,bulb,m}=mesh(scene,p,p.angle,2);
 m.stand=true;
 // The seating is baked into the floor. Raised rear trusses carry a
 // corrugated awning, warm fascia and two banks of floodlights.
 for(const x of [-72,-23,23,72]){
  box(x-2,22,0,4,6,32,'596570');
  box(x-3,18,28,6,14,4,'839399');
 }
 box(-78,11,32,156,21,4,'4e6770','687988');
 for(let x=-76;x<77;x+=8)plane(x,12,36.1,1.4,19,'2f3e4d');
 plane(-78,11,36.2,156,1.5,'b8c5c6');
 for(const x of [-64,64]){
  box(x-8,9,34,16,6,5,'354451','647483');
  for(let j=-5;j<7;j+=5){
   plane(x+j-1.5,10,39.2,3,3,'ddeafd',true);
   bulb(x+j,11,40,'#b4d6fa',9);
  }
 }
}
function crossing(scene,track,s){
 const p=positionAt(track,s),L=track.width*.5+34;
 const {box,plane,bulb,m}=mesh(scene,p,p.angle,4),deck=28;
 m.bridge={fx:Math.cos(p.angle),fy:Math.sin(p.angle)};
 for(const side of [-1,1]){
  const y=side*L;
  box(-17,y-8,0,34,16,5,'262c31','666965');
  for(const x of [-11,11]){
   box(x-3,y-6,5,6,12,deck-5,'95603e');
   box(x-4,y-7,deck-4,8,14,4,'454c53');
  }
 }
 box(-13,-L-4,deck,26,2*L+8,5,'343b47','57626b');
 for(let y=-L;y<L;y+=5)plane(-10,y,deck+5.1,20,1,'263039');
 for(const x of [-11.5,11.5]){
  box(x-1.5,-L-4,deck+5,3,2*L+8,4,'a5632b','e28d28');
  for(let y=-L;y<L;y+=14)plane(x-1.5,y,deck+9.1,3,6,'332e2b');
  for(const side of [-1,1]){
   const y=side*(L-9);
   box(x-2.5,y-3,deck+9,5,6,3,'41484c','efca88');
   bulb(x,y,deck+12.5,'#ff983e',14);
  }
 }
}
const rockPalette={
 cinder:[['733d28','984f2b','b56d41'],['d7985a','e8af69']],
 pine:[['4b5242','635c50','594e3f'],['8a8a71','a49d82']],
 salt:[['8a7b5f','b4a68c','7f775f'],['f1eed2','e0d8be']],
 night:[['375773','765c69','68677b'],['847d9f','5c7394']],
 ice:[['44718a','578496','7896a8'],['d9edf6','f2fbff']]
};
// Small figures behind the barrier give a sense of scale. Hands support the
// staff at its base and the fabric follows a travelling wave across the pole.
function marshal(scene,p,angle,start,phase){
 const {box,plane,add,m}=mesh(scene,p,angle,1);
 for(const side of [-1,1]){
  box(side*2-1.2,-2,0,2.4,4.5,6,'232932');
  box(side*2-1.3,-3.1,.2,2.6,3,1.4,'14151b');
 }
 box(-3.6,-2,5.3,7.2,4.6,6,'aa3519','ed6725');
 box(-3.8,-2.2,7.4,7.6,5,1,'f4deb1');
 for(const side of [-1,1]){
  box(side*4.2-1,-3.7,8,2,5,2.5,'cf4420','fe8239');
  box(side*4.2-1,-4.8,8,2,2,2,'30313c');
 }
 box(-2.3,-2.4,10.6,4.6,4.8,3.5,'f2d9ae','ede2c6');
 plane(-1.9,-3.1,13.9,3.8,1.7,'162738');
 plane(-1.1,-2.1,14.2,2.3,3.8,'fffcdf',true);
 box(4,-5.2,8,1,1.1,12,'bea078');
 m.flag={tip:add(4.5,-4.7,20),angle,phase,start};m.limit+=17;
}
function pennant(c,flag,t,finish){
 const {tip,angle,phase,start}=flag;
 c.save();c.translate(tip.sx,tip.sy);c.rotate(angle-.39+.13*Math.sin(phase+3*t));
 const end=start&&finish;
 for(let i=0;i<7;i++){
  const y=Math.sin(phase+5*t-i*.7)*(.3+i*.21);
  c.fillStyle=end?(i%2?'#161923':'#fff7da'):start?(i%2?'#4add80':'#3fc76e'):(i%2?'#ffa91e':'#ffcb37');
  c.fillRect(i*1.85,y-6,2,6.7);
  if(end){
   c.fillStyle=i%2?'#fff7da':'#161923';
   c.fillRect(i*1.85,y-4,2,2.3)
  }
 }
 c.restore()
}

function roadside(scene,track,clearings){
 const r=track.width/2,forest=track.id==='ice'||track.id==='pine',harbor=track.id==='harbor';
 const rnd=random(track.id.charCodeAt(0)*91+track.id.length);
 function free(p,radius){
  return nearest(track,p.x,p.y).distance>=r+32+radius&&
   !clearings.some(a=>Math.abs(p.x-a.x)<a.w*.5+radius&&Math.abs(p.y-a.y)<a.h*.5+radius)&&
   !scene.free.some(a=>(p.x-a.x)**2+(p.y-a.y)**2<(radius+a.w*.5)**2);
 }
 const reserve=(p,r)=>scene.free.push({x:p.x,y:p.y,w:r*2,h:r*2});
 if(scene.id==='ring'){
  for(const p of clearings)if(p.stand)stadium(scene,p);
 }
 if(harbor||track.id==='night'){
  const s=track.length*(harbor?.617:.78);
  crossing(scene,track,s);
  for(const side of [-1,1])reserve(positionAt(track,s,side*(r+34)),24);
 }
 if(scene.dark){
  const n=Math.ceil(track.length/(harbor?236:146));
  for(let i=0;i<n;i++){
   const side=i%2?1:-1;
   const p=positionAt(track,i*track.length/n,side*(r+43));
   if(!free(p,9))continue;
   const color=track.id==='ring'?'#90ddff':i%4===2?'#47caff':'#ffbb64';
   mast(scene,p,color,i);reserve(p,10);
  }
 }
 // Reserve these stations before placing rocks or vegetation.
 for(let i=0;i<9;i++){
  const station=track.length*i/9;
  for(const side of i%2?[1,-1]:[-1,1]){
   const p=positionAt(track,station,side*(r+49));
   if(!free(p,12))continue;
   marshal(scene,p,p.angle+(side===1?0:Math.PI),!i,i*1.4);
   reserve(p,12);break
  }
 }
 const count=Math.ceil(track.length/(forest?31:track.id==='salt'?60:45));
 // Broad objects on the outside of bends, smaller ones on the inside.
 for(let depth=0;depth<2;depth++)for(const side of [-1,1])for(let i=0;i<count;i++){
  const s=track.length*(i+rnd()*.86)/count;
  const urban=harbor||track.id==='ring'||track.id==='night';
  const chance=rnd();
  const type=urban?(track.id==='night'&&chance<.59?'rock':chance<.86?'cargo':'silo'):forest&&chance<.8?'spruce':'rock';
  const rad=type==='cargo'?29:type==='silo'?18+rnd()*9:type==='spruce'?11+rnd()*12:11+rnd()*21;
  const p=positionAt(track,s,side*(r+35+rad+rnd()*17+depth*53));
  if(!free(p,rad)||rnd()<(forest?.08:urban?.39:.21))continue;
  reserve(p,rad);
  if(type==='spruce')spruce(scene,p,rad,rnd,track.id==='ice');
  else if(type==='cargo')cargo(scene,p,rnd);
  else if(type==='silo')silo(scene,p,rad-1,32+rnd()*17);
  else {
   cliff(scene,p,rad,rad*(.57+rnd()*1.04),rnd,...rockPalette[track.id]);
   if(rad>17&&scene.id!=='night'){
    const scatter=random(Math.round(p.x*72+p.y*800));
    for(let j=0;j<3;j++){
     const a=TAU*(j+scatter())/3,dist=rad*(.83+scatter()*.25);
     const small={x:p.x+dist*Math.cos(a),y:p.y+dist*Math.sin(a)},r=rad*(.12+scatter()*.17);
     if(nearest(track,small.x,small.y).distance<track.width*.5+32+r)continue;
     stoneChip(scene,small,r,r*(.6+scatter()*.55),scatter,rockPalette[track.id][0]);
    }
   }
  }
 }
}
export function createRelief(track,clearings){
 const stored=lastTrack===track?lastScene:null;
 if(stored&&(!clearings||stored.registered))return stored;
 const id=track.id,dark=id==='night'||id==='harbor'||id==='ring';
 const scene=stored??{};
 Object.assign(scene,{objects:[],free:[],dark,id,ambient:id==='harbor'?.81:dark?.65:1,registered:!!clearings,visible:[]});
 for(const side of [-1,1])rail(scene,track,side);
 roadside(scene,track,clearings??[]);
 lastTrack=track;lastScene=scene;
 return scene;
}
// The shadows are baked once, before the cars are drawn. Separate contact and
// directional passes keep the feet of the objects anchored to the road.
export function bakeRelief(c,scene){
 c.save();
 const coef=scene.dark?.40:scene.id==='salt'?.26:.64;
 function fill(pts,color){
  if(pts.length<3)return;
  c.fillStyle=color;c.beginPath();c.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
  c.closePath();c.fill();
 }
 for(const m of scene.objects){
  const pts=m.points;
  const shadow=hull(pts.map(p=>[p.x+coef*.8*p.z,p.y+coef*p.z]));
  fill(shadow,m.wall?'#05091372':m.stand?'#08121c88':'#040c1860');
  if(!m.wall&&!m.bridge)fill(hull(pts.map(p=>[p.x,p.y])),'#02091a49');
 }
 c.restore();
}
function bright(c,b,t){
 const {v,color,size,flash}=b,x=v.sx,y=v.sy;
 if(flash&&Math.sin(t*4.3+flash)<0)return;
 const g=c.createRadialGradient(x,y,0,x,y,size);
 g.addColorStop(0,color+'ac');g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2);
 c.fillStyle=flash?color:'#faffff';c.fillRect(x-1.5,y-1.5,3,3);
}
export function drawRelief(c,scene,camera,seen,t,player=null){
 const visible=scene.visible;
 visible.length=0;
 for(const m of scene.objects){
  if(!seen(m,m.limit+6))continue;
  m.distance=(m.x-camera.x)**2+(m.y-camera.y)**2;
  visible.push(m);
 }
 visible.sort((a,b)=>a.layer-b.layer||b.distance-a.distance);
 const alpha=c.globalAlpha;
 for(const m of visible){
  if(m.bridge&&player){
   const d=Math.abs((player.x-m.x)*m.bridge.fx+(player.y-m.y)*m.bridge.fy);
   c.globalAlpha=alpha*(.48+.52*Math.min(1,Math.max(0,(d-12)/26)));
  }
  for(const v of m.points){
   v.sx=v.u+camera.x*v.q;v.sy=v.v+camera.y*v.q-.52*v.z*(1-v.q);
  }
  for(const f of m.faces){
   const v=f.v,a=v[0],b=v[1],d=v[2];
   if(!f.double&&(b.sx-a.sx)*(d.sy-a.sy)<=(d.sx-a.sx)*(b.sy-a.sy))continue;
   c.fillStyle=f.color;c.beginPath();c.moveTo(a.sx,a.sy);c.lineTo(b.sx,b.sy);c.lineTo(d.sx,d.sy);
   for(let i=3;i<v.length;i++)c.lineTo(v[i].sx,v[i].sy);
   c.closePath();c.fill();
  }
  if(m.flag)pennant(c,m.flag,t,player?.finish!=null);
  if(m.bridge)c.globalAlpha=alpha;
  for(const b of m.lights)bright(c,b,t);
 }
}
