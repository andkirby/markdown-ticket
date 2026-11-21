// Modular authoring: primitives → controls → shell → screens/editors/review.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assets } from './assets.mjs';
import { primaryArtboards } from './screens.mjs';
import { focusedArtboards } from './editors.mjs';
import { feedback, architecture, research } from './review.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
mkdirSync(`${root}jsx`,{recursive:true});
const scenes=[...primaryArtboards(),...focusedArtboards()].sort((a,b)=>a.slug.localeCompare(b.slug));
const auxiliaries=[
  {slug:'assets-v2',name:'Settings v2 · shared navigation and search',jsx:assets(),page:'Settings · components & states',x:2200,y:500},
  {slug:'feedback-v2',name:'Settings v2 · autosave and compound-editor states',jsx:feedback(),page:'Settings · components & states',x:0,y:500},
  {slug:'research-v2',name:'Settings · reference synthesis and accepted upgrade',jsx:research(),page:'Settings · audit & directions',x:0,y:0},
  {slug:'architecture-v2',name:'Settings · architecture ownership and implementation gates',jsx:architecture(),page:'Settings · audit & directions',x:0,y:1600}
];
for(const board of [...scenes,...auxiliaries])writeFileSync(`${root}jsx/${board.slug}.jsx`,board.jsx+'\n');
const strip=({jsx,...meta})=>meta;
writeFileSync(`${root}manifest.json`,JSON.stringify(scenes.map(strip),null,2)+'\n');
writeFileSync(`${root}review-manifest.json`,JSON.stringify(auxiliaries.map(strip),null,2)+'\n');
writeFileSync(`${root}jsx/arrange.js`, `// Generated from the authoring manifests. Run against the live document.\nconst boards = ${JSON.stringify([...scenes.map(b=>({...strip(b),page:'Settings · MDT-278 proposal'})),...auxiliaries.map(strip)])};\nconst placed=[];\nfor (const board of boards) {\n  const page=figma.root.children.find(p=>p.name===board.page);\n  const node=page?.children.find(n=>n.name===board.name);\n  if (!node) throw new Error('Missing board: '+board.name);\n  node.x=board.x; node.y=board.y;\n  if (/^0[1-8] ·/.test(node.name)) node.resize(1440,1000);\n  placed.push({name:node.name,id:node.id,x:node.x,y:node.y,width:node.width,height:node.height});\n}\nreturn placed;\n`);
console.log(`Built ${scenes.length} screen expressions and ${auxiliaries.length} support boards.`);
