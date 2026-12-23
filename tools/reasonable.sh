#!/bin/bash
cd "$(dirname "$0")/.."; S=$(mktemp -d)
for s in 11 222 3333 4444 555; do LIGHT=1 nice -n 15 node tools/queue.mjs node tools/reasonable.mjs $s "${1:-9}" "$2" > "$S/$s.json"; done
node -e "
const fs=require('fs'),T={};for(const s of [11,222,3333,4444,555]){const j=JSON.parse(fs.readFileSync('$S/'+s+'.json','utf8'));for(const[k,v]of Object.entries(j)){const o=T[k]??={tried:0,worked:0,killed:0,fails:{},lost:{}};o.tried+=v.tried;o.worked+=v.worked;o.killed+=v.killed;for(const[a,b]of Object.entries(v.fails))o.fails[a]=(o.fails[a]||0)+b;for(const[a,b]of Object.entries(v.lost))(o.lost[a]??=[]).push(...b)}}
let a=0,b=0,c=0;for(const[k,o]of Object.entries(T)){a+=o.tried;b+=o.worked;c+=o.killed;console.log(k.padEnd(9),(o.worked+'/'+o.tried).padEnd(7),(100*o.worked/Math.max(o.tried,1)).toFixed(0).padStart(3)+'%','killed',String(o.killed).padEnd(3),'fails:',Object.entries(o.fails).sort((x,y)=>y[1]-x[1]).slice(0,5).map(e=>e.join(' ')+' ('+o.lost[e[0]].slice(0,2).join(' ')+')').join(', '))}console.log('ALL',b+'/'+a,(100*b/a).toFixed(0)+'%','killed',c)"
