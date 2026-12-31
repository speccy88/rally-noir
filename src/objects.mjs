// Race and workshop sprites. Every item has its own outline, palette and
// material. The 96 × 64 drawings are cached, only small highlights and
// individual movements change between animation frames.
const ink='#100f19', brass='#fbb52b', ivory='#ffffdf';
const TAU=Math.PI*2;
const metal=['#4e5061','#ced9e4','#fffef0','#a1aabb','#505969','#1a2030','#a3afcc'];
const gold=['#9d470d','#ffc744','#fff5b8','#ffbe24','#ad4b0a','#6c2b10','#f39016'];
const red=['#952000','#ff7339','#fff6ae','#ff420d','#bf1808','#6c0c0d','#c5310c'];
const black=['#171629','#50546b','#7a8292','#313947','#242235','#100f1a','#302d41'];

function grad(c,x,y,xx,yy,colors){
 const g=c.createLinearGradient(x,y,xx,yy);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
 return g
}
function shape(c,coords,color,border,width=1.5,closed=true){
 c.beginPath();
 for(let i=0;i<coords.length;i+=2)c[i?'lineTo':'moveTo'](coords[i],coords[i+1]);
 if(closed)c.closePath();
 if(color){c.fillStyle=color;c.fill()}
 if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
}
const line=(c,coords,color,width=1.5)=>shape(c,coords,null,color,width,false);
function oval(c,x,y,w,h,color,border,width=1.5){
 c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);
 if(color){c.fillStyle=color;c.fill()}
 if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
}
function rect(c,x,y,w,h,color,border,r=0,width=1.5){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
 if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
}
function at(c,x,y,angle,fn){
 c.save();c.translate(x,y);c.rotate(angle);fn();c.restore()
}
function shine(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function rivet(c,x,y,r=1.6){
 oval(c,x,y,r,r,'#666d79',ink,.8);oval(c,x-r*.26,y-r*.34,r*.54,r*.41,ivory)
}
function glint(c,x,y,a){
 if(a<=0)return;
 c.save();c.globalAlpha*=a;
 const r=2+a*4;
 shine(c,x,y,r*1.4,'#ffefabbe');
 shape(c,[x,y-r*1.3,x+r*.2,y-r*.2,x+r,y,x+r*.2,y+r*.2,x,y+r*1.3,x-r*.2,y+r*.2,x-r,y,x-r*.2,y-r*.2],ivory);
 c.restore()
}
// Extrude a polygon along a fixed bevel depth, brightest on its upper left.
function pressed(c,points,depth,face,edge,highlight){
 const offset=points.map((v,i)=>v+(i%2?depth:depth*.6));
 shape(c,offset,edge,ink,3);
 for(let i=0;i<points.length;i+=2){
  const j=(i+2)%points.length;
  shape(c,[points[i],points[i+1],offset[i],offset[i+1],offset[j],offset[j+1],points[j],points[j+1]],edge,edge,1);
 }
 shape(c,points,face,ink,2);
 if(highlight){
  c.save();c.clip();line(c,points,highlight,3);c.restore()
 }
}
function bolt(c){
 // A tarnished contact plate sits behind the raised, warm white flash.
 oval(c,49,35,21,19,'#1c1921',ink,2.5);
 oval(c,47,32,21,19,grad(c,31,15,53,52,['#857b66','#49454b','#20202d','#383440','#141420']),ink,1.4);
 line(c,[28,27,32,21,36,18,41,16],'#b3a485',1.5);
 line(c,[67,34,64,41,60,46],'#675549',1.3);
 pressed(c,[47,6,66,5,51,25,70,23,30,56,40,36,24,38],3,
  grad(c,42,4,51,55,['#fff4c0','#fffffb','#fffde3','#ffe099','#fffff0']),'#ad6323','#ffffe8');
 shape(c,[29,35,48,8,63,7,48,12,38,32],'#ffffff');
 shape(c,[47,28,66,26,35,50,56,30,43,32],'#ffffff');
 line(c,[28,37,42,35,34,50],'#f6bf6c',1.7)
}
function wrench(c){
 at(c,47,31,.90,()=>{
  c.scale(.96,.96);
  // Drop-forged steel. The offset open jaw and box end catch opposite
  // highlights, leaving the blue channel visible on the narrowest handle.
  const outline=[-5,-12,-12,-17,-15,-24,-14,-31,-10,-35,-7,-36,-8,-25,-3,-21,4,-24,6,-35,11,-32,13,-27,12,-19,5,-12,5,15,11,21,11,29,5,35,-5,35,-11,29,-11,21,-5,15];
  pressed(c,outline,3.2,grad(c,-11,-29,9,33,['#94bde2','#fcffff','#95b6e1','#eefaff','#6b98bf','#edfafa','#a1ccec']),'#25446d','#edfbff');
  shape(c,[-13,-26,-12,-31,-9,-34,-10,-23,-3,-18,5,-22,7,-32,8,-23,6,-19,-3,-16,-11,-20],'#648bb7');
  line(c,[-14,-27,-12,-32,-9,-34],'#ffffff',2.2);
  line(c,[-3,-20,5,-23,6,-30],'#fffefa',2);
  line(c,[-4,-11,-4,16],'#fcffff',2.3);
  rect(c,-2.3,-11,5.6,25,grad(c,-2.3,0,3.3,0,['#1d426b','#6892bd','#345f92']),'#426c9b',2,.7);
  line(c,[4,-12,4,16],'#e2f9ff',1.4);
  line(c,[-10,22,-5,17,4,17,9,22],'#fffef6',2);
  shape(c,[-6.5,22,0,18.5,6.5,22,6.5,29,0,32,-6.5,29],ink,'#fcfdff',2);
  line(c,[-5.5,25,-5.5,22,0,20,5.5,22,5.5,25],'#41608e',2)
 })
}
function ammunition(c){
 // Three red cases and yellow brass tips in a fan. The tips stay well
 // apart when reduced to the road sprites' native on-screen size.
 for(const [x,y,a] of [[32,36,-.47],[64,36,.47],[48,29,0]]){
  at(c,x,y,a,()=>{
   const brass=grad(c,-7,0,7,0,['#a74309','#ffb31b','#fffab4','#ffcb20','#ee8200','#8d3008']);
   const lacquer=grad(c,-8.5,0,8.5,0,['#671121','#f62517','#ff904b','#fa3718','#bd1225','#5d1225']);
   shape(c,[-6.5,-5,-6.5,-13,-5.5,-18,-2.5,-23,0,-25,3,-23,5.5,-18,6.5,-13,6.5,-5],brass,ink,2.4);
   shape(c,[-4,-12,-4,-17,-1,-22,-1,-13],'#fffddb');
   shape(c,[-8.5,-6,-7,-10,7,-10,8.5,-6,8.5,20,-8.5,20],lacquer,ink,2);
   rect(c,-8,-10,16,4.3,brass,ink,.8,1.6);
   line(c,[-6,-3,-6,15],'#ff9c57',1.5);
   line(c,[-3,-2,-3,7],'#ffd6a6',1.6);
   rect(c,-8.5,13,17,7,brass,ink,.7,1.7);
   rect(c,-9,20,18,4,brass,ink,1,1.7);
   line(c,[-6,14,6,14],'#ffed7a',1)
  })
 }
}
// A freestanding die-cut dollar sign. The two thin bars are continuous
// through the openings of the S, with copper sides and a polished gold face.
function dollar(c){
 const path=[63,12,69,20,60,23,55,18,43,17,37,20,37,24,44,26,57,28,65,32,68,38,66,46,59,51,43,53,31,49,26,42,35,38,40,43,53,44,58,41,58,37,49,35,37,33,30,30,27,24,28,17,35,12,44,10,56,10];
 const edge='#3d1708';
 const face=grad(c,34,9,40,54,['#fff9bc','#ffdb5c','#fffbac','#ea8c15','#fff27c','#ffb42b','#bc570c']);
 at(c,2.4,4,0,()=>{
  for(const x of [41,51])rect(c,x,3,5,54,'#94400d',ink,0,3);
  shape(c,path,'#82350e',ink,4);
 });
 for(const x of [41,51]){
  rect(c,x,3,5,54,'#ffcb4f',edge,0,2);
  line(c,[x+1,3,x+1,55],'#fff7ba',1.5)
 }
 shape(c,path,face,edge,1.8);
 line(c,[29,23,30,18,36,13,45,11,56,11,62,13],'#fffce1',2.4);
 line(c,[37,27,57,30,64,33],'#fff48d',1.6);
 line(c,[29,42,35,40,40,45,53,46,59,42],'#fff7a8',1.6);
 for(const x of [42,52])for(const [a,b] of [[10,16],[28,34],[45,51]]){
  line(c,[x,a,x,b],'#ffe790',1.25);
  line(c,[x+3,a,x+3,b],'#a8571469',1.5)
 }
}
// Electric coil, exposed copper windings and two porcelain insulators.
function plasma(c){
 at(c,48,32,-.31,()=>{
  rect(c,-27,-14,54,32,'#172432',ink,8,3);
  rect(c,-25,-13,50,26,grad(c,0,-13,0,13,['#008aa8','#d9ffff','#4df5ff','#057cb7','#06336d']),ink,6,2);
  for(const s of [-1,1]){
   rect(c,s*33-6,-10,12,20,grad(c,0,-10,0,10,metal),ink,2,2);
   rect(c,s*26-4,-20,8,40,grad(c,0,-20,0,20,metal),ink,3,2);
   line(c,[s*26,-15,s*26,-7],ivory,2)
  }
  for(let x=-17;x<=18;x+=7){
   line(c,[x+3,-14,x,-16,x-3,-11,x-2,10,x+1,15,x+4,14],'#2b1319',6);
   line(c,[x+3,-14,x,-16,x-3,-11,x-2,10,x+1,15,x+4,14],grad(c,0,-16,0,15,['#dc6722','#fff0a5','#ef9426','#962d0d']),3.8)
  }
  for(const w of [5,2.5])line(c,[-29,-17,-15,-24,-15,-19,-4,-25,6,-20,20,-24,28,-15],w===5?'#017fce':'#d8ffff',w)
 })
}
function trophy(c){
 for(const side of [-1,1]){
  const pts=[48+side*14,13,48+side*29,13,48+side*26,25,48+side*20,31,48+side*10,32];
  line(c,pts,ink,8);line(c,pts,'#d57811',5);line(c,pts,'#fff08b',2)
 }
 rect(c,42,31,12,18,grad(c,42,0,54,0,gold),ink,2);
 rect(c,31,47,34,12,grad(c,31,0,65,0,black),ink,2);
 rect(c,34,44,28,5,grad(c,34,0,62,0,gold),ink,2);
 rect(c,39,51,18,5,'#e89e31','#ffe995',0,1);
 shape(c,[28,8,68,8,65,25,60,33,53,38,43,38,36,33,31,25],grad(c,29,0,67,0,gold),ink,2.5);
 rect(c,26,5,44,7,grad(c,26,0,70,0,gold),ink,2,2);
 line(c,[32,15,35,26,40,32],'#fff4ba',2.5);
 shape(c,[48,14,51,20,58,20,53,24,54,31,48,27,42,31,43,24,38,20,45,20],'#ca3112','#fff49a',1.3)
}
function toadstool(c){
 // Uneven, tilted fly agaric. Dark radial gills, a crooked stem, torn veil
 // and scattered scales make it recognisable in the top-down race view.
 const stem=[41,25,56,25,52,37,53,43,60,50,61,55,58,59,49,60,40,57,38,53,43,44,44,37];
 const cap=[16,33,20,24,27,16,38,8,51,4,62,5,71,10,76,17,81,23,79,26,69,29,52,31,38,36,27,41,20,40];
 const rim=[17,34,27,25,45,20,65,16,79,23,77,29,68,34,54,39,36,42,24,42,18,40];
 shape(c,rim,grad(c,44,20,52,42,['#351543','#bc5487','#7c4686','#302858','#171c3e']),ink,2.3);
 for(const [x,y] of [[22,40],[29,41],[36,41],[58,36],[65,34],[71,31],[75,28]]){
  line(c,[48,25,x,y],'#221c45',2.5);line(c,[48,25,x+1.5,y-.7],'#b888b9',1.1)
 }
 shape(c,stem,grad(c,40,41,56,41,['#757bd0','#f6e3d2','#fff3d1','#bba9df','#7970ba','#3e3d77']),ink,2.4);
 line(c,[47,39,46,46,43,53,48,56],'#fff6d3',1.9);
 shape(c,[43,31,56,30,55,35,61,38,54,38,51,42,47,40,40,42,43,37],
  grad(c,47,31,49,41,['#422752','#7f599d','#edd1e0','#8271b5']),'#211c46',1.4);
 const crimson=grad(c,36,7,52,36,['#ffb13f','#ff5b22','#f12c18','#cc0d21','#890927','#421446']);
 shape(c,cap,crimson,ink,2.6);
 shape(c,[18,34,22,25,30,16,41,9,54,6,64,7,55,7,43,12,33,19,26,29],'#ff9935');
 shape(c,[78,22,70,22,56,27,39,29,23,38,36,36,53,30,68,28,78,25],'#73182e');
 line(c,[20,37,28,37,38,32,53,29,66,28,78,24],'#ff5337',1.5);
 for(const [x,y,w,h] of [[26,29,3,2],[39,17,5,2.6],[53,10,3.3,1.6],[56,22,4.7,2.4],[68,15,3,2.2],[34,29,2.2,1.5],[47,23,1.5,1.2],[71,22,2.1,1.4]]){
  at(c,x,y,-.34,()=>{oval(c,.5,1.1,w+.2,h,'#93182b');oval(c,0,0,w,h,'#ffebc7');oval(c,-w*.2,-h*.39,w*.63,h*.62,'#fffde7')})
 }
}
function mine(c){
 for(let j=0;j<3;j++){
  const x=48,y=40-8*j,r=35-j*5;
  oval(c,x,y+4,r+1,11,ink,ink,2);
  rect(c,x-r,y-4,2*r,10,grad(c,x-r,0,x+r,0,j===1?gold:metal),ink,3);
  oval(c,x,y+5,r,9,grad(c,x-r,0,x+r,0,j===1?gold:black));
  oval(c,x,y-1,r,11,grad(c,40,y-15,46,y+9,['#c9c7b5','#666579','#3a3845','#181521']),ink,2);
  if(j===1){
   for(let i=-2;i<=2;i++){
    const p=42+11*i,q=40-i*i;
    shape(c,[p,q,p+6,q,p+10,q+5,p+4,q+5],ink)
   }
  }
 }
 for(let i=0;i<8;i++)rivet(c,48+20*Math.cos(TAU*i/8),23+8*Math.sin(TAU*i/8),2);
 oval(c,48,22,14,7,'#282e37',ink,2);oval(c,48,19,11,7,'#650713','#db3830',2);
 oval(c,48,16,9,6,'#f63014','#ff8760',1.3);oval(c,45,14,4,2,'#fff7c9')
}
function oilPatch(c){
 // The lubricant lies flat with a dark core and thin iridescent edge.
 const spots=[15,32,23,24,37,25,35,14,52,9,59,18,76,17,82,27,75,33,89,38,78,47,63,44,57,55,42,48,28,51,24,44,6,42];
 const trace=()=>{
  c.beginPath();
  for(let i=0;i<spots.length;i+=2){
   const j=(i+2)%spots.length;
   if(!i)c.moveTo((spots[i]+spots.at(-2))/2,(spots[i+1]+spots.at(-1))/2);
   c.quadraticCurveTo(spots[i],spots[i+1],(spots[i]+spots[j])/2,(spots[i+1]+spots[j+1])/2)
  }
  c.closePath()
 };
 const opal=grad(c,32,10,50,55,['#222a37','#1a1c28','#485c70','#1c2330','#101524','#19161d','#202131']);
 trace();c.fillStyle=opal;c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
 c.save();c.clip();
 c.strokeStyle=grad(c,25,19,68,24,['#e5f9ff','#42bba6','#5161a3','#71417d','#272134']);c.lineWidth=3;
 c.beginPath();c.moveTo(19,36);c.bezierCurveTo(20,25,50,35,45,22);c.bezierCurveTo(53,32,62,24,75,25);c.stroke();
 c.strokeStyle='#8295be';c.lineWidth=1.3;
 c.beginPath();c.moveTo(39,42);c.bezierCurveTo(61,45,56,32,78,39);c.stroke();
 c.restore();
 for(const [x,y,r] of [[14,24,4],[33,13,2.6],[76,53,3.5],[84,23,3],[22,54,2]]){
  oval(c,x,y,r,r*.72,ink);oval(c,x-.4*r,y-.3*r,r*.33,r*.2,'#afbad1')
 }
}
function battery(c){
 for(const x of [26,57]){
  rect(c,x,6,12,11,grad(c,x,0,x+12,0,metal),ink,2);
  oval(c,x+6,7,6,2.8,'#bbc8d2',ink);
  rect(c,x-3,11,18,6,x<34?'#f64317':'#191c25',ink,2)
 }
 pressed(c,[15,20,28,13,80,13,80,48,66,57,15,57],2,'#8291ab','#222238','#bccad9');
 rect(c,15,20,51,37,grad(c,0,20,0,57,['#b4d9e7','#21567f','#173250','#0c1f38','#4985aa']),ink,2);
 shape(c,[66,20,80,13,80,48,66,57],'#101728',ink);
 for(let x=70;x<80;x+=4)line(c,[x,26-(x-71)*.6,x,47-(x-71)*.6],'#4f6d87',1);
 rect(c,14,19,53,6,grad(c,0,19,0,25,metal),ink,1);
 rect(c,14,51,53,5,grad(c,0,50,0,56,metal),ink,1);
 for(const x of [21,26,54,59])rect(c,x,30,3,16,'#24d2ea','#024765',1,1);
 at(c,19,24,0,()=>{c.scale(.46,.45);bolt(c)})
}
function shield(c){
 pressed(c,[48,3,76,11,73,32,64,46,48,58,32,46,23,32,20,11],3,grad(c,29,8,66,49,metal),'#273548','#f6f9ff');
 shape(c,[48,9,69,16,67,30,59,42,48,50,37,42,29,30,27,16],grad(c,38,12,48,50,['#6bfeff','#039abc','#0346b2','#00305c']),ink,1.8);
 shape(c,[48,9,48,50,37,42,29,30,27,16],'#a8ffff51');
 shape(c,[34,22,48,30,62,22,62,30,48,40,34,30],'#efffff','#194873');
 line(c,[31,18,48,13,65,18],'#d1ffff',2);
 for(const [x,y] of [[48,7],[25,14],[71,14],[33,42],[63,42],[48,54]])rivet(c,x,y)
}
function medkit(c){
 at(c,32,1,.03,()=>{
  rect(c,0,2,35,14,grad(c,0,2,0,16,black),ink,3);rect(c,6,8,23,6,'#10151f',ink,1)
 });
 pressed(c,[14,23,28,13,80,13,80,49,65,57,14,57],2,'#be2414','#620d0b','#fff4a6');
 shape(c,[65,23,80,13,80,49,65,57],grad(c,0,13,0,55,['#d21e0c','#860808','#45121b']),ink);
 rect(c,13,22,52,35,grad(c,0,22,0,57,['#ff9462','#f33a25','#bd1d0e','#850c0b','#fa5128']),ink,3,2);
 line(c,[14,34,65,34,80,25],ink,2);line(c,[14,37,65,37,80,28],'#ff8f61',1);
 for(const x of [20,52])rect(c,x,29,6,12,grad(c,0,29,0,41,metal),ink,1);
 shape(c,[35,28,44,28,44,35,50,35,50,44,44,44,44,51,35,51,35,44,28,44,28,35,35,35],ivory,'#7e2015',1.2)
}
function bumper(c){
 at(c,49,29,-.22,()=>{
  pressed(c,[-36,-7,-30,-13,30,-13,36,-7,36,6,28,13,-28,13,-36,6],3,
    grad(c,0,-13,0,13,metal),'#374051','#edf5ff');
  line(c,[-33,-4,33,-4],'#231c2d',2);
  for(const x of [-32,31])rivet(c,x,4,2.7);
  for(let i=-2;i<=2;i++){
   const x=i*12,tip=x+i*5-5,h=28-Math.abs(i)*4;
   oval(c,x,0,6.5,6,'#222532',ink,1.6);
   shape(c,[x-6,0,x,-5,x+6,-1,tip,h],'#617087',ink,2);
   shape(c,[x-5,0,x,-4,tip,h],'#f7ffff');
   shape(c,[x,0,x+5,0,tip,h],'#384352');line(c,[x,-4,tip,h],'#c6dbec',1.5)
  }
 })
}
function oilCan(c){
 pressed(c,[18,18,29,12,44,12,48,5,69,5,77,12,77,50,65,57,18,57],2,
  grad(c,15,0,78,0,black),'#242432','#c9cad9');
 shape(c,[50,12,54,8,66,8,71,12,68,14,50,14],ink);
 shape(c,[18,21,56,21,65,13,77,13,77,50,65,57,18,57],grad(c,0,12,0,57,['#747d8a','#262734','#475264','#151c28']),ink,2);
 rect(c,23,25,35,28,'#181a25','#89959e',3,1);
 for(const y of [24,34,44])line(c,[65,y,74,y-6],'#9eacc2',2.5);
 rect(c,18,8,17,9,grad(c,18,0,35,0,gold),ink,2,2);
 for(let i=20;i<35;i+=4)line(c,[i,9,i,14],'#884509',1.4);
 c.beginPath();c.moveTo(41,26);c.bezierCurveTo(40,32,30,37,32,44);c.bezierCurveTo(35,53,51,52,50,42);c.bezierCurveTo(50,37,44,32,41,26);
 c.fillStyle=brass;c.fill();c.strokeStyle='#ffffaa';c.lineWidth=1;c.stroke();
 oval(c,37,42,2,3,ivory)
}
function rocket(c){
 at(c,47,32,-.42,()=>{
  rect(c,25,-5,14,10,grad(c,0,-5,0,5,metal),ink,2);
  rect(c,34,-10,5,20,grad(c,0,-8,0,8,red),ink,1.5);
  rect(c,-34,-14,63,28,grad(c,0,-14,0,14,['#d55c0e','#ffaf2d','#ffec9f','#ff9c10','#ec5205','#8c2607','#5f1603']),ink,11,2.5);
  for(const x of [-33,16])rect(c,x,-15,7,30,grad(c,0,-15,0,15,metal),ink,1);
  shape(c,[-22,-2,-8,-3,-17,-10,2,-6,10,-1,7,6,-3,10,-17,8,-9,4],'#a72714','#651b1c');
  shape(c,[-12,0,-2,0,-6,-4,5,0,2,5,-4,6],'#ffed98');
  line(c,[-23,-10,-10,-10],'#fffdda',2)
 })
}
function cutters(c){
 // Crossed steel jaws and red insulated handles, a severed ignition lead.
 line(c,[7,16,17,12,28,21,36,16],ink,8);
 line(c,[7,16,17,12,28,21,36,16],'#bf2318',5);
 line(c,[7,15,17,11,28,20,36,15],'#f68856',1.5);
 line(c,[36,16,40,15],brass,3);
 line(c,[60,15,69,23,78,15,90,17],ink,8);
 line(c,[60,15,69,23,78,15,90,17],'#c01c16',5);
 line(c,[57,15,60,15],brass,3);
 for(const side of [-1,1])at(c,48,30,0,()=>{
  c.scale(side,1);
  pressed(c,[-16,-25,-6,-16,-6,-11,7,1,22,18,17,23,-13,-4,-17,-13],2,
    grad(c,-15,-21,3,3,metal),'#4c5156','#f3fbfc');
  line(c,[8,7,23,24],ink,13);
  line(c,[8,7,23,24],'#b81d0e',9);
  line(c,[7,6,22,23],'#ff7851',3);
 });
 rivet(c,48,30,5);
 for(const p of [[48,3,48,13],[56,4,51,12],[42,6,45,11],[43,22,47,17],[55,20,52,16]])line(c,p,brass,2.5);
 glint(c,48,14,1)
}

function engine(c){
 // Cast block, finned valve covers, intake stack and three belt pulleys.
 pressed(c,[16,18,45,13,73,17,85,28,68,53,53,59,24,50,10,29],2,
  grad(c,12,22,60,51,metal),'#292736','#b4c4d4');
 shape(c,[28,30,78,23,66,51,53,57,35,50],'#171b27',ink);
 for(const side of [-1,1])at(c,48,24,0,()=>{
  c.scale(side,1);
  for(let i=0;i<3;i++){
   const x=25+i*6,y=8-2*i;
   line(c,[x-9,y-5,x,y,x-4,y+9,x-14,y+17],ink,7);
   line(c,[x-9,y-5,x,y,x-4,y+9,x-14,y+17],'#7a8692',4);
   line(c,[x-9,y-6,x,y-1,x-4,y+8,x-14,y+16],'#deeaf6',1.6)
  }
  shape(c,[4,1,18,-12,38,-7,32,6,13,11],grad(c,12,-6,19,8,red),ink,2.6);
  for(let i=0;i<3;i++)line(c,[18+4*i,-9+i,13+5*i,1+i],'#882015',2);
  rivet(c,31,-4);rivet(c,27,4)
 });
 rect(c,32,9,32,16,grad(c,32,9,64,9,metal),ink,3);
 rect(c,30,4,36,14,grad(c,0,4,0,18,metal),ink,4,2.4);
 for(let i=0;i<3;i++){
  oval(c,38+10*i,11,4.4,4.1,'#180d1c','#d9dee4',1);
  oval(c,38+10*i,12,3.2,1.7,'#a6290f')
 }
 line(c,[32,29,65,29,51,53,32,29],ink,10);
 line(c,[32,29,65,29,51,53,32,29],'#566071',5);
 for(const [x,y,r] of [[32,30,7],[64,30,7],[49,47,11]]){
  oval(c,x,y,r,r,grad(c,x-r,y-r,x+r,y+r,metal),ink,1.8);
  oval(c,x,y,r-3,r-3,grad(c,x-r,y,x+r,y,black),ink,1.1);
  rivet(c,x,y,r*.27)
 }
}
function wheel(c){
 at(c,48,32,.16,()=>{
  for(let x=-14;x<=12;x++)oval(c,x,0,20,27,grad(c,0,-28,0,27,black),x===-14?ink:null,2);
  // Alternate left and right grooves around the tread.
  for(let i=-4;i<=4;i++){
   const a=i*.32,x=-20*Math.cos(a),y=26*Math.sin(a);
   const p=[x-13,y,x-5,y+2.6,x-1,y,x+5,y+1.8,x+11,y];
   line(c,p,'#070914',3.6);
   line(c,p.map((n,j)=>j%2?n-1.8:n),i<0?'#adb2bc':'#616779',1.1)
  }
  oval(c,12,0,22,28,grad(c,4,-23,27,20,['#637082','#151b27','#0a0a13']),ink,2.6);
  oval(c,12,0,18,23,null,'#7b8192',1.2);
  oval(c,12,0,16,20,grad(c,-4,-20,29,10,metal),ink,1.5);
  oval(c,12,0,13,16,'#1c1d23','#ece8da',1.7);
  oval(c,13,0,10,13,'#8a8888',ink,1.4);
  rect(c,17,-8,5,14,'#ed3916',ink,1.5,1);
  c.translate(12,0);c.scale(.79,1);
  for(let i=0;i<5;i++)at(c,0,0,i*TAU/5,()=>{
   shape(c,[-3,0,-5,-16,4,-16,3,0],grad(c,-4,0,4,0,metal),ink,.9)
  });
  oval(c,0,0,6,6,grad(c,-6,0,6,0,metal),ink,1.4);
  oval(c,0,0,3,3,'#ee4a16',ink,.8)
 })
}
function suspension(c){
 at(c,48,32,.99,()=>{
  for(const y of [-35,35]){
   oval(c,0,y,8,8,grad(c,-7,y-6,8,y+6,metal),ink,2.3);
   oval(c,0,y,4,4,ink,'#e9e4d4',1)
  }
  rect(c,-6,-31,12,62,grad(c,-6,0,6,0,metal),ink,2);
  rect(c,-10,-3,20,33,grad(c,-10,0,10,0,red),ink,1.6,2);
  for(const y of [-25,18]){
   rect(c,-16,y-3,32,7,grad(c,-16,0,16,0,metal),ink,2,1.8);
   line(c,[-13,y+3,13,y+3],ink,2)
  }
  for(let j=0;j<5;j++){
   const y=-18+j*7.5;
   c.beginPath();c.moveTo(-12,y+5);c.bezierCurveTo(-19,y-1,14,y-2,12,y-5);
   c.strokeStyle=ink;c.lineWidth=8;c.stroke();
   c.strokeStyle=grad(c,-12,0,13,0,['#ce5b00','#ffc535','#ffffc1','#ffb809','#dc5a00']);c.lineWidth=5.2;c.stroke();
   line(c,[-10,y+2,0,y],'#fffba6',1.5)
  }
 })
}
function plating(c){
 // Three overlapping sheets with drilled corners, fasteners and folded lips.
 for(let i=2;i>=0;i--){
  at(c,43+i*5,22+i*10,0,()=>{
   const frame=[-35,-4,-11,-16,27,-12,34,-4,20,13,-22,10];
   pressed(c,frame,4,grad(c,-14,-18,11,15,i?['#a6a8ae','#606773','#343745','#9c9da6']:['#737e89','#dfe8e8','#808591','#41495e']),'#343849','#f5eedb');
   line(c,[-22,11,20,14,33,-3],i?'#69758b':'#d4dae6',1.5);
   if(!i){
    shape(c,[-22,-4,-9,-11,23,-8,16,7,-16,4],grad(c,-17,-6,8,16,['#665a51','#45454f','#202034']),ink,1);
    for(const x of [-11,-2,7])shape(c,[x,-7,x+5,-6,x+10,4,x+5,3],brass);
    for(const [x,y] of [[-29,-3],[-11,-13],[26,-8],[24,2],[-20,6]])rivet(c,x,y,2)
   }
  })
 }
}

// Coordinates specify the maximum width of each sprite in world units,
// pickup shadow size and the specular highlight on the workshop drawing.
const items={
 boost:[bolt,36,8,56,10],repair:[wrench,37,9,67,14],ammo:[ammunition,34,10,46,12],
 cash:[dollar,36,8,38,12],pulse:[plasma,33,11,36,14],token:[trophy,38,9,31,8],
 hazard:[toadstool,35,8],slick:[oilPatch,46,0],mines:[mine,33,12],
 cell:[battery,34,10,28,8],shield:[shield,36,10,29,11],kit:[medkit,36,12,21,23],
 spikes:[bumper,36,13,67,19],oil:[oilCan,36,12,24,9],rocket:[rocket,36,12,57,12],
 sabotage:[cutters,36,12,46,13],
 engine:[engine,35,12,37,6],tires:[wheel,35,10,51,14],
 handling:[suspension,35,11,63,19],armor:[plating,35,12,33,11]
};
// Keep a fixed 96x64 texture for both sizes. Scale in world coordinates so
// the large variants never clip in the atlas and keep their own glints.
const large={bigCash:'cash',bigRepair:'repair'};
for(const [id,regular] of Object.entries(large)){
 const [illustration,width,radius,x,y]=items[regular];
 items[id]=[c=>{
  illustration(c);
  glint(c,regular==='cash'?72:77,regular==='cash'?39:20,.95);
  glint(c,regular==='cash'?25:17,regular==='cash'?18:35,.75)
 },width*1.4,radius*1.4,x,y]
}
// The GPU atlas and the 2D fallback share the same unframed cut-outs.
export const trackArt=Object.freeze(Object.fromEntries(['boost','repair','ammo','cash','pulse','token','hazard','slick','mines','bigCash','bigRepair'].map(id=>{
 const [,width,radius,x,y]=items[id];
 return [id,{width,radius,x,y}];
})));
export function drawCutout(c,id){stamp(c,id)}
const sprites=new Map();
function stamp(c,id){
 let img=sprites.get(id);
 if(!img){
  img=typeof document!=='undefined'?document.createElement('canvas'):
    typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(96,64):null;
  if(!img){items[id][0](c);return}
  img.width=96;img.height=64;
  const ctx=img.getContext('2d');
  ctx.lineCap='round';ctx.lineJoin='round';
  items[id][0](ctx);
  // Quantize to RGB 5:6:5 with a tiny ordered dither, like a period display.
  const pixels=ctx.getImageData(0,0,96,64),p=pixels.data;
  const offsets=[-3,1,3,-1];
  for(let i=0;i<p.length;i+=4){
   if(p[i+3]<48){p[i+3]=0;continue}
   if(p[i+3]>164)p[i+3]=255;
   const v=offsets[((i>>2)&1)+2*(Math.floor(i/384)&1)];
   p[i]=Math.round((p[i]+v)/8)*8;p[i+1]=Math.round((p[i+1]+v*.5)/4)*4;p[i+2]=Math.round((p[i+2]+v)/8)*8
  }
  ctx.putImageData(pixels,0,0);
  sprites.set(id,img)
 }
 c.imageSmoothingEnabled=false;
 c.drawImage(img,0,0)
}
function draw(c,id,t){
 const spec=items[id];
 if(!spec)return;
 stamp(c,id);
 if(id==='mines'){
  const on=.5+.5*Math.cos(9*t);
  shine(c,48,16,12+12*on,'#ff2300be');
  oval(c,48,16,6,4,on>.53?'#fffca7':'#fd4017')
 }else if(id==='pulse'){
  const u=t*4;shine(c,48+14*Math.cos(u),31+14*Math.sin(u),13,'#33faffbd')
 }else if(spec[3]){
  glint(c,spec[3],spec[4],Math.max(0,1-7*Math.abs(t%1.7-.56)))
 }
}
// Works equally on a low-resolution sprite surface and a scaled preview.
export function drawItemIcon(canvas,id,t=0){
 const c=canvas.getContext('2d');
 c.save();c.setTransform(canvas.width/96,0,0,canvas.height/64,0,0);c.clearRect(0,0,96,64);
 // Guide cells have one fixed size. Reserve the full cell for large prizes.
 if(id==='cash'||id==='repair'){
  c.translate(48,32);c.scale(1/1.4,1/1.4);c.translate(-48,-32)
 }
 draw(c,id==='mine'?'mines':id,t);c.restore()
}
export function drawPickup(c,p,t=0){
 const id=p.type??'token',spec=items[id];if(!spec)return;
 const clock=t+(p.id??0)*.23;
 const float=id==='hazard'?0:1+.85*Math.sin(clock*4);
 const kind=large[id]??id,k=spec[1]/96;
 c.save();c.translate(p.x,p.y);
 oval(c,2,large[id]?11.5:8.5,spec[2]-.46*float,large[id]?3.5:2.7,'#100c15a6');
 c.translate(0,-float);
 if(id==='pulse')shine(c,0,0,18,'#2cc8ff88');
 if(id==='boost'||id==='token')shine(c,0,0,16,'#ffd23670');
 if(kind==='cash')c.scale(.94+.06*Math.cos(clock*4),1);
 if(kind==='repair'||id==='ammo')c.rotate(.075*Math.sin(clock*3.2));
 c.scale(k,k);c.translate(-48,-32);
 draw(c,id,clock);c.restore()
}
export function drawHazard(c,q,t=0){
 const oil=q.kind==='oil',width=oil?(q.r??19)*2.7:(q.r??13)*2.57;
 c.save();c.translate(q.x,q.y);
 if(oil)c.rotate(.57+q.x*.007);
 else oval(c,2,6,13,4,'#11091382');
 c.scale(width/96,width/96);c.translate(-48,-32);
 draw(c,oil?'slick':'mines',t);c.restore()
}
