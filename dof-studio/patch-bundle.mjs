// Emit the same offline patcher for Gadget without editor history, photos,
// upstream game data, Node APIs or a network dependency at runtime.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import registry from './records.js';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
export function publication(db){
 const games=db.records.filter(r=>r.format==='dof-game-1');
 const revision=createHash('sha256').update(JSON.stringify(games)).digest('hex');
 const feed={format:'dof-games-1',revision,games};
 registry(db).checkPublication(feed);
 return feed;
}
export function patchBundle(){
 const db=JSON.parse(read('../database/catalog.json'));
 db.palette=db.palette.join('\r\n');
 const folder=new URL('../database/tables/',import.meta.url);
 db.records=fs.readdirSync(folder).filter(s=>s.endsWith('.json')&&!/^\d+\.json$/.test(s))
  .sort().map(name=>JSON.parse(read('../database/tables/'+name))).filter(r=>r.format==='dof-game-1');
 db.revision=publication({...db,tables:[],order:[]}).revision;
 const library=['import-core.js','engine.js','records.js','patch.js','patch-view.js'].map(read).join('\n');
 const data=JSON.stringify(db).replaceAll('<','\\u003c');
 return '<style>'+read('patch.css')+'</style><script>'+library+'\nconst patchCatalog='+data+';\n</script>';
}
if(process.argv[1]===fileURLToPath(import.meta.url))process.stdout.write(patchBundle());
