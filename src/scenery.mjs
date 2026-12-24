// Static details are baked into the circuit canvas on load. Distances use the
// same centreline and world coordinates as the physics and the start grid.
import {nearest,positionAt} from './tracks.mjs';

const TAU = Math.PI*2;
const between = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
const point = (track,s,d=0) => {
  const p=positionAt(track,s), a=positionAt(track,s-13), b=positionAt(track,s+13);
  const angle=Math.atan2(b.y-a.y,b.x-a.x);
  return {x:p.x-Math.sin(angle)*d,y:p.y+Math.cos(angle)*d,angle};
};
function at(c,p,angle,draw){
  c.save(); c.translate(p.x,p.y); c.rotate(angle); draw(); c.restore();
}
function rect(c,color,x,y,w,h){
  c.fillStyle=color; c.fillRect(x,y,w,h);
}
function disc(c,color,x,y,r,ry=r){
  c.beginPath(); c.ellipse(x,y,r,ry,0,0,TAU); c.fillStyle=color; c.fill();
}
function line(c,color,width,points){
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function gradient(c,x,y,dx,dy,...colors){
  const g=c.createLinearGradient(x,y,dx,dy);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function glow(c,x,y,r,tint){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,tint+'aa'); g.addColorStop(.28,tint+'54'); g.addColorStop(1,tint+'00');
  rect(c,g,x-r,y-r,r*2,r*2);
}

function basin(c,rnd,points,water){
  // A low stone wall with a dark inner face and water below its lip.
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
  c.save(); c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
  for(const [color,width] of [['#08162255',19],['#c2bfa9',11],['#303c45',8]]){
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  c.clip(); rect(c,gradient(c,left,top,left+w,top+h,...water),left,top,w,h);
  for(let i=0;i<w*h/120;i++){
    const x=left+rnd()*w,y=top+rnd()*h;
    rect(c,i%2?'#a8fffa23':'#0214272b',x,y,1+rnd()*16,.5+rnd());
  }
  c.lineWidth=16; c.strokeStyle='#06142642'; c.stroke(); c.restore();
}
function tank(c,x,y,rad){
  const r=rad;
  disc(c,'#0a10166a',x+10,y+11,r+1);
  disc(c,'#282d31',x+4,y+6,r+1);
  disc(c,gradient(c,x-r,y,x+r,y,'#6d7474','#59615f','#373539','#1e272e'),x+2,y+4,r+1);
  disc(c,'#d1c6a7',x,y,r);
  disc(c,'#3d494a',x,y,r-1.5);
  disc(c,gradient(c,x-r,y-r,x+r,y+r,'#b9b8a8','#86877c','#4e5655'),x,y,r-3);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    line(c,'#10151c40',1,[[x,y],[x+(r-3)*Math.cos(a),y+(r-3)*Math.sin(a)]]);
    disc(c,'#31383a',x+(r-1)*Math.cos(a),y+(r-1)*Math.sin(a),1);
  }
  disc(c,'#22282b',x+1,y+1,6); disc(c,'#bcb89c',x,y,5); disc(c,'#666d67',x,y,3);
  line(c,'#202c33',4,[[x+r*.55,y-r*.45],[x+r*.55,y+r*.68]]);
  line(c,'#c1bfaf',1.5,[[x+r*.55-1,y-r*.45],[x+r*.55-1,y+r*.68]]);
}
function truss(c,x,y,length,angle,color){
  // Lattice girders on concrete footings, seen from above.
  at(c,{x,y},angle,()=>{
    const n=Math.ceil(length/15),step=length/n;
    for(const shadow of [true,false]){
      c.save();
      if(shadow)c.translate(Math.sin(angle)*14+Math.cos(angle)*11,Math.cos(angle)*14-Math.sin(angle)*11);
      const metal=shadow?'#060d165a':color;
      for(let i=0;i<n;i++){
        const offset=i*step;
        line(c,metal,2,[[offset,-6],[offset+step,6],[offset+step,-6],[offset,6]]);
      }
      for(const v of [-6,6]){
        rect(c,shadow?metal:'#2c2e2e',-1,v-2,length+2,5);
        if(!shadow){rect(c,color,0,v-2,length,3); rect(c,'#ffeeb18c',0,v-2,length,.9)}
      }
      c.restore();
    }
    for(const u of [0,length]){
      rect(c,'#282c2b',u-6,-9,12,18);
      rect(c,color,u-5,-8,10,12); rect(c,'#f9f1cc',u-4,-7,8,1);
      disc(c,'#3d3732',u,-2,3); disc(c,'#ff7053',u,-2,1.6);
    }
  });
}
function cabin(c,x,y,snow,angle){
  at(c,{x,y},angle,()=>{
    rect(c,'#08192757',-43,-22,111,75);
    rect(c,'#412c24',-51,-30,105,72);
    for(let i=-43;i<50;i+=13)rect(c,'#ffcd79',i,32,6,5);
    rect(c,'#20272e',-55,-35,110,68);
    rect(c,gradient(c,0,-34,0,0,...(snow?['#b7c7db','#effbfe']:['#714539','#c5744c'])), -54,-34,108,34);
    rect(c,gradient(c,0,0,0,32,...(snow?['#98b4c6','#5c798b']:['#804734','#472f27'])), -54,0,108,32);
    for(let i=-51;i<54;i+=6)rect(c,'#0e19242b',i,-33,1,65);
    rect(c,snow?'#fff':'#da9065',-55,-2,110,3);
    rect(c,'#141f2c5e',23,-15,16,18); rect(c,'#aba192',19,-20,11,12); rect(c,'#313239',21,-18,7,8);
    glow(c,0,38,26,'#ffbe5d');
  });
}
function solarPanels(c,x,y){
  at(c,{x,y},-.18,()=>{
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const px=(i-1)*64-28,py=(j-1)*44-15;
      rect(c,'#3936314f',px+4,py+7,57,32);
      rect(c,'#434643',px-1,py-1,58,34);
      rect(c,gradient(c,px,py,px+30,py+36,'#52799a','#243c58','#152b45'),px,py,56,30);
      for(let a=0;a<=56;a+=7)rect(c,'#cddde68c',px+a,py,.7,30);
      for(let a=0;a<=30;a+=6)rect(c,'#cddde67c',px,py+a,56,.7);
      rect(c,'#f8f6df',px,py,56,1.2);
    }
  });
}

// Installations are positioned by hand so the six tracks have different
// visual landmarks. Keep their footprints free of incidental scenery.
function landmarks(c,track,rnd){
  const clearings=[];
  function reserve(x,y,w,h){clearings.push({x,y,w,h})}
  const sea=['#071c30','#194857','#0b293d'];
  switch(track.id){
    case 'ring':{
      // Seat blocks follow the straights. Leave a clear strip between the
      // front rows and the rail, including on the inside of the oval.
      const seats=['#af886f','#2c3e54','#6d4452','#b13627','#244953','#b6b9ae','#526986'];
      const n=Math.floor(track.length/186);
      for(let i=0;i<n;i++){
        const s=i*track.length/n;
        if(Math.abs(between(positionAt(track,s+85).angle,positionAt(track,s-85).angle))>.37)continue;
        for(const side of [-1,1]){
          const p=point(track,s,side*(track.width/2+80));
          if(p.y<15||p.y>track.worldHeight-15)continue;
          reserve(p.x,p.y,166,90);
          at(c,p,p.angle+(side<0?Math.PI:0),()=>{
            rect(c,'#06121adb',-78,-34,160,76);
            rect(c,'#565958',-79,-35,158,67);
            for(let row=0;row<7;row++){
              const y=-31+row*8;
              rect(c,'#202b33',-76,y,152,7);
              for(let col=0;col<28;col++){
                if(col%7===0||rnd()<.14)continue;
                const x=-75+col*5.4;
                disc(c,seats[Math.floor(rnd()*seats.length)],x,y+3,2.4,1.9);
                disc(c,'#221e1c',x,y+4,1.4);
              }
            }
            rect(c,'#333942',-79,19,158,14);
            rect(c,'#bec1bf',-79,19,158,1);
            rect(c,i%2?'#f87556':'#67c9ff',-77,-34,154,2);
            for(const x of [-68,68]){
              glow(c,x,-33,40,'#b1dcff');
              rect(c,'#f7fdff',x-7,-35,14,4);
            }
          });
        }
      }
      break;
    }
    case 'cinder':
      reserve(835,383,327,185); reserve(1190,471,177,128);
      for(const [x,y,r] of [[751,388,41],[816,343,29],[1157,470,36],[1222,435,24]])tank(c,x,y,r);
      truss(c,728,344,196,.35,'#d48239'); truss(c,919,411,79,-.76,'#db8938');
      break;
    case 'harbor':
      reserve(851,871,296,304); reserve(497,444,220,163); reserve(1291,489,194,163);
      basin(c,rnd,[[694,1030],[694,875],[815,875],[815,693],[967,693],[967,1030]],sea);
      basin(c,rnd,[[405,394],[528,394],[528,525],[405,525]],sea);
      for(const [x,y] of [[790,893],[793,766],[549,428]]){
        rect(c,'#2e3236',x-15,y-15,30,30);
        disc(c,'#91928d',x,y,13); disc(c,'#31373b',x,y,10);
        truss(c,x-26,y+20,126,-.62,'#e39839');
        glow(c,x,y,56,'#ffad51');
      }
      for(const [x,y,r] of [[1250,464,41],[1326,510,38],[1330,433,27]])tank(c,x,y,r);
      break;
    case 'pine':
      reserve(720,434,290,245); reserve(1180,713,144,102); reserve(283,832,162,118);
      basin(c,rnd,[[588,414],[646,341],[737,328],[822,373],[850,479],[795,536],[710,525],[665,472]],['#203532','#325b51','#162d31']);
      cabin(c,280,831,false,-.22); cabin(c,1178,707,false,.12);
      break;
    case 'salt':
      for(const [x,y] of [[660,423],[1108,572],[1355,401]]){
        reserve(x,y,225,173); solarPanels(c,x,y);
      }
      reserve(405,490,142,136);
      tank(c,410,464,30); tank(c,438,516,19);
      break;
    case 'night':
      reserve(535,506,313,267); reserve(1294,431,245,214); reserve(889,903,142,230);
      basin(c,rnd,[[391,438],[471,408],[644,448],[669,494],[635,592],[444,604],[391,550]],sea);
      basin(c,rnd,[[829,1020],[829,869],[887,826],[947,869],[947,1020]],sea);
      for(const [x,y,r] of [[1237,376,38],[1324,391,45],[1280,477,31]])tank(c,x,y,r);
      truss(c,1203,453,171,-.44,'#bf7341');
      for(const [x,y] of [[420,611],[676,487],[819,887],[1364,427],[1226,339]]){
        glow(c,x,y,96,'#ff9142'); disc(c,'#fff4b6',x,y,3);
      }
      break;
    case 'ice':
      reserve(1038,464,351,265); reserve(514,425,160,146); reserve(1505,822,210,168);
      basin(c,rnd,[[875,436],[953,352],[1088,338],[1180,394],[1170,477],[1127,539],[1000,577],[921,521]],['#2d6e93','#81c7da','#3e7194']);
      cabin(c,519,418,true,.14); cabin(c,1495,825,true,-.33);
      for(const [x,y] of [[877,437],[1035,551],[1156,455]]){
        line(c,'#d1eef285',1.5,[[x,y],[x+15,y-11],[x+26,y-22],[x+45,y-20]]);
        line(c,'#d1eef27a',1,[[x+15,y-11],[x+14,y-23],[x+29,y-39]]);
      }
      break;
  }
  return clearings;
}
function vegetation(c,track,rnd,art,clearings){
  const {id,width,worldWidth,worldHeight}=track;
  const forest=id==='ice'||id==='pine';
  const kinds={
    cinder:['boulder','rocks','scrub','rocks','scrub'],
    ring:['tires','cargo','tires'],harbor:['cargo','cargo','tires','coastal'], night:['coastal','tires','cargo','coastal'],
    pine:['pine','pine','coastal','pine'], ice:['snowpine','snowpine','coastal','snowpine'],
    salt:['coastal','coastal','scrub','coastal']
  }[id]??['coastal'];
  const sizes={boulder:102,rocks:69,cargo:79,pine:83,snowpine:85,coastal:58,scrub:41,tires:22};
  const items=[],count=forest?365:id==='salt'?80:156;
  for(let i=0;i<count*6&&items.length<count;i++){
    const x=rnd()*worldWidth,y=rnd()*worldHeight;
    const kind=kinds[Math.floor(rnd()*kinds.length)],im=art.props[kind];
    if(!im)continue;
    const h=sizes[kind]*(.55+.83*rnd()),w=h*im.width/im.height,r=Math.max(w,h)*.5;
    if(clearings.some(p=>Math.abs(x-p.x)<p.w/2+r*.78&&Math.abs(y-p.y)<p.h/2+r*.78))continue;
    if(nearest(track,x,y).distance<width/2+32+r)continue;
    const spacing=forest?.58:kind==='cargo'?.98:.83;
    if(items.some(p=>(x-p.x)**2+(y-p.y)**2<((r+p.r)*spacing)**2))continue;
    items.push({x,y,w,h,r,im,a:kind==='cargo'?.09:(rnd()-.5)*.53});
  }
  items.sort((a,b)=>a.y-b.y);
  for(const {x,y,r} of items){
    disc(c,'#08111c30',x+r*.29,y+r*.36,r*.95,r*.76);
    disc(c,'#07121d38',x+r*.17,y+r*.23,r*.80,r*.63);
  }
  for(const p of items)at(c,p,p.a,()=>c.drawImage(p.im,-p.w/2,-p.h/2,p.w,p.h));
}

function rail(c,track,side){
  const edge=side*(track.width/2+28), coords=[];
  const n=Math.ceil(track.length/6);
  for(let i=0;i<=n;i++){
    const p=point(track,track.length*i/n,edge);
    // Discard the inner loops where the radius of a hairpin is smaller
    // than the distance between its centreline and the rail.
    coords.push(nearest(track,p.x,p.y).distance>Math.abs(edge)-2?p:null);
  }
  const wood=track.id==='pine',snow=track.id==='ice';
  const beam=wood?'#76523d':snow?'#6797ae':'#626665';
  const highlight=wood?'#c49871':snow?'#f2ffff':'#c8c9bb';
  for(const [offset,size,color] of [[4,9,'#10182150'],[1.5,7,'#1b2329'],[0,5,beam],[-1,1.5,highlight]]){
    c.save(); c.translate(offset*.75,offset); c.lineWidth=size;c.strokeStyle=color;
    c.beginPath();
    for(const [i,p] of coords.entries())if(p){
      const prev=coords[i-1];
      if(prev&&Math.hypot(prev.x-p.x,prev.y-p.y)<22)c.lineTo(p.x,p.y);
      else c.moveTo(p.x,p.y);
    }
    c.stroke(); c.restore();
  }
  coords.forEach((p,i)=>{
    if(!p||i%5!==0)return;
    at(c,p,p.angle,()=>{
      rect(c,'#1d252b',-2,-4.5,5,9);
      rect(c,i%15===0?'#ffbf56':'#c7ccb9',-2,-4,3,7);
      rect(c,'#f9f7e8',-2,-4,1,5);
    });
  });
}

function turns(c,track,rnd){
  const bends=[];
  for(let s=0;s<track.length;s+=22){
    const direction=between(positionAt(track,s+86).angle,positionAt(track,s-86).angle);
    if(Math.abs(direction)>.38)bends.push({s,direction});
  }
  const chosen=[];
  for(const {s,direction} of bends.sort((a,b)=>Math.abs(b.direction)-Math.abs(a.direction))){
    if(chosen.some(v=>Math.min(Math.abs(v-s),track.length-Math.abs(v-s))<255))continue;
    chosen.push(s);
    const side=Math.sign(direction);
    for(let i=0;i<5;i++){
      const off=(rnd()-.46)*track.width*.42,start=s-130+rnd()*54,len=156+rnd()*95;
      for(const tire of [-7,7]){
        const pts=[];
        for(let u=0;u<=len;u+=8){
          const d=off+tire+side*Math.sin(Math.PI*u/len)*track.width*.13;
          const p=point(track,start+u,d);
          pts.push([p.x,p.y]);
        }
        line(c,track.id==='ice'?'#21557529':'#191a1926',1.3+rnd(),pts);
      }
    }
    const dist=-side*(track.width/2+13);
    for(let j=-2;j<=2;j++){
      const p=point(track,s-19+j*16,dist);
      if(nearest(track,p.x,p.y).distance<track.width/2+8)continue;
      at(c,p,p.angle,()=>{
        rect(c,'#161a1ad9',-8,-7,16,14);
        line(c,'#ffcc5f',3.2,[[-3,-4],[2,0],[-3,4]]);
      });
    }
    // Faded lane arrows signal the exit after a cutback.
    const p=point(track,s+136,side*track.width*.22);
    at(c,p,p.angle,()=>{
      line(c,'#1820286e',6,[[-9,-7],[0,0],[-9,7]]);
      line(c,'#fff6cdab',3.5,[[-9,-7],[0,0],[-9,7]]);
    });
  }
}

function lighting(c,track){
  const night=track.id==='night'||track.id==='ring',harbor=track.id==='harbor';
  if(!night&&!harbor)return;
  const wash=gradient(c,0,0,0,track.worldHeight,...(night?
    ['#07102b8d','#130c286e','#07132898']:['#0a263633','#0a26361f','#0720304d']));
  rect(c,wash,-260,-260,track.worldWidth+520,track.worldHeight+520);
  c.save(); c.globalCompositeOperation='screen';
  const n=Math.ceil(track.length/(night?146:236));
  for(let i=0;i<n;i++){
    const s=i*track.length/n,side=i%2?1:-1;
    const lamp=point(track,s,side*(track.width/2+28));
    if(nearest(track,lamp.x,lamp.y).distance<track.width/2+22)continue;
    const light=point(track,s,side*track.width*.20);
    const color=track.id==='ring'?(i%3?'#95d8ff':'#fc5d46'):(i%4===2?'#44cdf5':'#ff953a');
    glow(c,light.x,light.y,night?109:88,color);
    glow(c,lamp.x,lamp.y,30,color);
    at(c,lamp,lamp.angle,()=>{
      rect(c,'#ffdfaa',-4,-1.6,8,3.2); rect(c,'#ffffff',-3,-1,6,2);
    });
  }
  c.restore();
}

export function scenery(c,track,rnd,art){
  c.save(); c.lineJoin='round'; c.lineCap='round';
  if(track.id==='salt'||track.id==='ice'){
    // Sun-bleached salt and compressed blue ice need separate values from
    // the loose material beyond the shoulders.
    const ice=track.id==='ice';
    rect(c,ice?'#effcff36':'#f6ffee61',-260,-260,track.worldWidth+520,track.worldHeight+520);
    c.beginPath();
    track.pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    c.strokeStyle=ice?'#18567c61':'#74614255'; c.lineWidth=track.width; c.stroke();
  }
  const clearings=landmarks(c,track,rnd);
  vegetation(c,track,rnd,art,clearings);
  rail(c,track,-1); rail(c,track,1);
  turns(c,track,rnd);
  lighting(c,track);
  c.restore();
}
