import fs from 'fs';
const k=JSON.parse(fs.readFileSync('tools/raw/corridor.json')).elements;
for(const e of k){const t=e.tags||{};if(!/trunk|primary/.test(t.highway)||!e.geometry)continue;
 const g=e.geometry,m=g[g.length>>1];if(m.lon<85.185||m.lon>85.226)continue;
 console.log(t.highway,t['name:en']||t.name||'-',t.ref||'',t.tunnel?'TUNNEL':'',t.oneway||'',g.length,'|',g[0].lon,g[0].lat,'->',g.at(-1).lon,g.at(-1).lat)}
