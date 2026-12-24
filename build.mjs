import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'dist');
const required=['index.html','style.css','manifest.webmanifest','sw.js','src/app.mjs','src/tracks.mjs','src/sim.mjs','src/combat.mjs','src/career.mjs','src/league.mjs','src/controls.mjs','src/render.mjs','src/scenery.mjs','src/instruments.mjs','keyboard.css','instruments.css','src/keyboard.mjs','src/track-gpu.mjs','src/surface-fx.mjs','src/chassis.mjs','src/cadence.mjs','src/relief.mjs','src/objects.mjs','src/showroom.mjs','src/console.mjs','assets/rally.woff','assets/rally.svg','assets/icon.svg','assets/icon-180.png','assets/icon-192.png','assets/icon-512.png'];
const optional=['assets/pilotes.webp','assets/atelier.webp','assets/hero.webp','assets/cars.png','assets/terrain.png','assets/track-thumbnails.webp','assets/track-thumbnails.png',...Array.from({length:20},(_,i)=>'assets/rival-'+i+'.webp'),...Array.from({length:6},(_,i)=>'assets/track-'+i+'.webp'),...['boulder','rocks','scrub','pine','cargo','tires','snowpine','coastal'].map(n=>'assets/prop-'+n+'.webp'),...['canyon','asphalt','forest','sand','concrete','snow'].map(n=>'assets/terrain-'+n+'.webp')];
await fs.mkdir(out,{recursive:true});
const list=[...required];
for(const file of optional){try{const st=await fs.lstat(path.join(root,file));if(st.isFile()&&!st.isSymbolicLink())list.push(file)}catch(e){if(e.code!=='ENOENT')throw e}}
for(const file of list){const p=path.join(root,file);const st=await fs.lstat(p);if(!st.isFile()||st.isSymbolicLink())throw Error('Invalid input '+file);const dest=path.join(out,file);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.copyFile(p,dest)}
// Precise available art roster: ensure first-load offline caching covers all shipped art.
const bundle=createHash('sha256');
for(const file of list)bundle.update(file).update(await fs.readFile(path.join(out,file)));
const sw=(await fs.readFile(path.join(out,'sw.js'),'utf8')).replace('rally-noir-v12','rally-noir-'+bundle.digest('hex').slice(0,16));const marker='/* ART_ASSETS */';if(!sw.includes(marker))throw Error('Missing art list marker');await fs.writeFile(path.join(out,'sw.js'),sw.replace(marker,list.filter(f=>optional.includes(f)).map(f=>",'./"+f+"'").join('')));
async function walked(dir,base=''){const all=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){const rel=path.posix.join(base,e.name);if(e.isDirectory())all.push(...await walked(path.join(dir,e.name),rel));else if(e.isFile())all.push(rel);else throw Error('Unexpected build output '+rel)}return all}
const got=(await walked(out)).sort();if(JSON.stringify(got)!==JSON.stringify(list.slice().sort()))throw Error('Unexpected dist entries; use a clean output directory');
console.log('Built '+list.length+' original assets/code files into dist.');
