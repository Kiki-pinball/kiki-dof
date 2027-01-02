import assert from 'node:assert/strict';
import {indexDofIni,previewDofRows} from './patch.js';
const game={rom:'demo',aliases:['demo_v1','demo_v2'],rules:{8:'S3'}};
const sample='# "Rom","Flipper Left"\r\n# custom\r\nnew_upstream,S1\r\nDemo,S3\r\nDEMO_v1,S7\r\ndemo_v20,S9\r\n[Other]\r\ndemo_v2,leave';
const palette='[Colors DOF]\r\nRed=#FF0000FF\r\n';
const bytes=Buffer.from('\uFEFF'+palette+'[Config DOF]\r\n'+sample);
const index=indexDofIni(bytes);
const preview=previewDofRows(index,game,'S3');
assert.deepEqual(preview.map(x=>[x.rom,x.state,x.line]),[
 ['demo','same','Demo,S3'],['demo_v1','conflict','DEMO_v1,S3'],['demo_v2','add','demo_v2,S3']
]);
assert.equal(preview[1].old.line,'DEMO_v1,S7');
assert.equal(index.rows.get('new_upstream').value,'S1');
assert.throws(()=>indexDofIni(Buffer.from('[Config DOF]\na,x\nA,y')),/Duplicate ID/);
console.log('PASS exact alias preview, hand edits, duplicate IDs and section boundaries');

import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dofPatcher} from './patch.js';
import {makeZip} from './engine.js';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const db=JSON.parse(gunzipSync(Buffer.from(html.match(/id="dataset"[^>]*>([^<]+)/)[1],'base64')));
const record={...game,name:'Demo',slug:'lab',rules:{8:'S3',65:'flash=Red'}};
const patch=dofPatcher({...db,records:[record]});
const file={name:'DirectOutputConfig.INI',bytes};
const plan=await patch.prepare([file]);
const result=patch.apply(plan).get(file.name);
assert(result.bytes);
const patched=Buffer.from(result.bytes).toString();
assert.equal(patched,'\uFEFF'+palette+'[TableVariables]\r\ndemo_v2,flash=Red\r\n[Config DOF]\r\n'+sample.replace('[Other]','demo_v2,S3\r\n[Other]'));
assert.equal(plan.boards[0].rows[0].state,'conflict','A missing table variable can be an intentional edit');
assert.equal(patch.apply(await patch.prepare([{...file,bytes:result.bytes}])).size,0);
const replace=patch.apply(plan,undefined,new Set([file.name+'/demo_v1'])).get(file.name);
assert(Buffer.from(replace.bytes).toString().includes('DEMO_v1,S3'));
let undone=Buffer.from(replace.bytes);
for(const e of replace.undo.reverse())undone=Buffer.concat([undone.subarray(0,e.from),e.old,undone.subarray(e.from+e.length)]);
assert.deepEqual(undone,bytes);
const second={...file,name:'directoutputconfig30.ini'};
const together=await patch.prepare([file,second]);
const scoped=patch.apply(together,undefined,new Set([second.name+'/demo_v1']));
assert.deepEqual(scoped.get(file.name).bytes,result.bytes);
assert.deepEqual(scoped.get(second.name).bytes,replace.bytes);
const muted={name:'DirectOutputConfig.nofeedback.ini',bytes:Buffer.from(palette.replaceAll('\r','')+'[Config DOF]\n# "Rom","Flipper Left"\n# \xe9\nfoo,S1\nfoo,S2','latin1')};
const zip=makeZip(new Map([[file.name,bytes],[muted.name,muted.bytes],['Cabinet.xml',Buffer.from('private')]]));
const zipped=await patch.prepare([{name:'cabinet.zip',bytes:new Uint8Array(await zip.arrayBuffer())}]);
const quiet=patch.apply(zipped).get(muted.name).bytes;
assert(Buffer.from(quiet).includes(Buffer.from('# \xe9\nfoo,S1\nfoo,S2\ndemo,0\n','latin1')));
assert.equal(patch.apply(zipped,new Set()).size,0);
await assert.rejects(patch.prepare([file,file]),/Duplicate controller/);
const incompleteBoard={name:'DirectOutputConfig30.ini',bytes:Buffer.from('[Config DOF]\n# "Rom","Flipper Left"\n')};
await assert.rejects(patch.prepare([file,incompleteBoard]),/Missing \[Colors DOF\]/);
const labeled=s=>({...file,bytes:Buffer.from(palette+'[Config DOF]\n# "Rom",'+s+'\n')});
await assert.rejects(patch.prepare([labeled('"Unknown"')]),/matching cabinet/);
const cabinet={name:'layout.json',bytes:Buffer.from(JSON.stringify({type:'cabinet',devices:[{controller_id:1,assignments:{1:1001,4:8}}],combos:{1001:{name:'Lights',toys:[76,83]}}}))};
const combo=await patch.prepare([labeled('"Lights","","","Flipper Left"'),cabinet]);
assert(combo.boards[0].rows[0].line.endsWith(',0,0,0,S3'));
assert.deepEqual(combo.boards[0].wiring,[{first:1,last:3,label:'Lights'},{first:4,last:4,label:'Flipper Left'}]);
assert.deepEqual(combo.boards[0].rows[0].outputs,['0,0,0','S3']);
const split=dofPatcher({...db,records:[{...record,rules:{25:'@rgbsimple@ S1|S2|S3',8:'S4'}}]});
const sparse=await split.prepare([labeled('"","5 Flasher Center","","","","Flipper Left"')]);
assert.deepEqual(sparse.boards[0].wiring.map(w=>[w.first,w.last]),[[2,4],[6,6]]);
assert.deepEqual(sparse.boards[0].rows[0].outputs,['S1,S2,S3','S4']);
assert.equal(sparse.boards[0].rows[0].line,'demo,0,S1,S2,S3,0,S4');
await assert.rejects(patch.prepare([labeled('"Lights","Flipper Left"'),cabinet]),/does not match/);
const physical=await patch.prepare([labeled('"Shaker"')]);
assert.throws(()=>patch.apply(physical),/limits/);
const knock=dofPatcher({...db,records:[{...record,rules:{14:'S5'}}]});
const knockFile=labeled('"Knocker"');
assert.deepEqual((await knock.prepare([knockFile])).needed,['knocker_duration']);
await assert.rejects(knock.prepare([knockFile],{knocker_duration:999}),/MX setting/);
const approved=await knock.prepare([knockFile],{knocker_duration:80});
assert(Buffer.from(knock.apply(approved).get(file.name).bytes).toString().includes('demo,S5 I80'));
const real=dofPatcher(db);
const mutedLights={...labeled('"Shaker","Knocker","Strobe","Fan"'),name:muted.name};
const limits=await real.prepare([mutedLights]);
assert.deepEqual(limits.needed,['strobe_intensity']);
assert.throws(()=>real.apply(limits),/limits/);
const dimmed=await real.prepare([mutedLights],{strobe_intensity:17});
const mutedRows=indexDofIni(real.apply(dimmed).get(muted.name).bytes).rows;
assert.equal(mutedRows.get('kkong_le').value,'0,0,W67 100 I17,0');
const incomplete=await real.prepare([labeled('"PF Back Flashers MX"')]);
assert.throws(()=>real.apply(incomplete),/Missing variable/);
console.log('PASS byte-preserving patch, ZIP, no-feedback, alias variables, combo validation, repeat apply and inverse edits');

const layout={name:'Matrix',controller_id:1,outputs:db.devices[1][1],assignments:{1:1001,4:114,7:96,10:33}};
const project={devices:[layout],variables:{...db.defaults,alpha_rgb_mx_channel:'90'},mx:[],
 combos:{1001:{name:'Matrix',toys:[76,82,83]}},templates:[],overrides:{}};
const {createEngine}=await import('./engine.js');
const registry=(await import('./records.js')).default;
const full=createEngine(registry(db).materialize());
const generated=full.render(project,layout);
const inputs=[
 {name:'cab.json',bytes:Buffer.from(JSON.stringify({type:'cabinet',...project}))},
 {name:'DirectOutputShapes.xml',bytes:Buffer.from(db.assets['DirectOutputShapes.xml'],'base64')},
 {...file,bytes:Buffer.from(generated.slice(0,generated.indexOf('\r\n',generated.indexOf('# "Rom"')))+'\r\nnew_rom,S1\r\n')}
];
const matrix=await real.prepare(inputs);
const output=real.apply(matrix).get(file.name);
const written=indexDofIni(output.bytes);
for(const record of real.games)for(const id of [record.rom,...record.aliases]){
 assert.equal(written.rows.get(id).line,indexDofIni(Buffer.from(generated)).rows.get(id).line);
}
assert.equal(written.rows.get('new_rom').line,'new_rom,S1');
assert.equal(real.apply(await real.prepare([...inputs.slice(0,2),{...file,bytes:output.bytes}])).size,0);
console.log('PASS independent RGB/MX cabinet layout, shape dependencies and parity with full output');

import {patchBundle,publication} from './patch-bundle.mjs';
import vm from 'node:vm';
const code=patchBundle().split('<script>')[1].split('</script>')[0];
const bundled=vm.runInNewContext(code+'\ndofPatcher(patchCatalog)',{TextDecoder,TextEncoder,Uint8Array});
const feed=publication(db);
assert.deepEqual(feed.games,real.games);
assert.equal(vm.runInNewContext(code+'\npatchCatalog.revision'),feed.revision);
assert.deepEqual(Object.keys(feed).sort(),['format','games','revision']);
assert.notEqual(publication({...db,records:db.records.slice(1)}).revision,feed.revision);
for(const invalid of [{format:'unknown'},{games:[]},{project:{}},{games:[feed.games[0],feed.games[0]]},
 {games:[{...feed.games[0],rules:{}}]},{games:[{...feed.games[0],rules:{8:'S1\nother,S1'}}]}]){
 assert.throws(()=>registry(db).checkPublication({...feed,...invalid}));
}
const nativeOutput=bundled.apply(await bundled.prepare(inputs)).get(file.name);
assert.deepEqual(Buffer.from(nativeOutput.bytes),Buffer.from(output.bytes));
console.log('PASS bundled Gadget and website produce byte-identical cabinet patches');

// A contribution can use an existing cabinet variable through its own table
// variable. Check only references used by the selected game on this board.
const contribution={...record,format:'dof-game-1',rules:{8:'S3 @hit@/S4 @hit@',65:'hit=@pulse@'}};
registry(db).validate([...db.records,contribution]);
const withPulse=(value,color='Red=#FF0000FF')=>({...file,bytes:Buffer.from(
 '[Colors DOF]\n'+color+'\n[Variables DOF]\nhit=@hit@\npulse='+value+'\n[Config DOF]\n# "Rom","Flipper Left"\n')});
const proposed=vm.runInNewContext(code+'\ndofPatcher({...patchCatalog,records:[contribution]})',
 {TextDecoder,TextEncoder,Uint8Array,contribution});
for(const candidate of [dofPatcher({...db,records:[contribution]}),proposed]){
 for(const [input,error] of [[withPulse('@pulse@'),/Circular reference/],[withPulse('@hit@'),/Circular reference/],
  [withPulse(''),/Missing variable @pulse@/],[withPulse('Red','Red='),/Missing cabinet color Red/]]){
  const review=await candidate.prepare([input]);
  assert.throws(()=>candidate.apply(review),error);
  assert.equal(candidate.apply(review,new Set()).size,0);
 }
 const valid=await candidate.prepare([withPulse('80 I30')]);
 const update=candidate.apply(valid).get(file.name);
 const index=indexDofIni(update.bytes);
 for(const id of [contribution.rom,...contribution.aliases]){
  assert.equal(index.variables.get(id).value,'hit=@pulse@');
  assert.equal(index.rows.get(id).value,'S3 @hit@/S4 @hit@');
 }
 assert.equal(candidate.apply(await candidate.prepare([{...file,bytes:update.bytes}])).size,0);
}
console.log('PASS new game and aliases, table precedence, repeated references and unresolved dependencies in both patchers');

// Exercise an authored light show as a contribution without remapping it to
// another game. Compare the complete MX row, including HD effects and shapes.
const donor=db.tables.find(t=>t.rom==='mtl_180h');
const mx=Object.entries(db.rules[donor.id]).filter(([id])=>db.toys[id][1]==='RGB Addressable');
const show={...contribution,rules:Object.fromEntries(mx)};
registry(db).validate([...db.records,show]);
const strip={controller_id:30,outputs:db.devices[30][1],name:db.devices[30][0],
 assignments:Object.fromEntries(mx.map(([toy],i)=>[1+3*i,+toy]))};
const lights={...project,devices:[strip],combos:{},variables:{...db.defaults}};
const original=full.render(lights,strip);
const header=original.slice(0,original.indexOf('\r\n',original.indexOf('# "Rom"'))+2);
const controller={name:full.file(strip.controller_id,false),bytes:Buffer.from(header)};
const expected=indexDofIni(Buffer.from(original)).rows.get(donor.rom).value;
const patchShow=dofPatcher({...db,records:[show]});
const withoutShapes=await patchShow.prepare([controller]);
assert.throws(()=>patchShow.apply(withoutShapes),/DirectOutputShapes/);
const shapes=inputs.find(f=>f.name==='DirectOutputShapes.xml');
const showReview=await patchShow.prepare([controller,shapes]);
const withShow=patchShow.apply(showReview).get(controller.name).bytes;
const showRows=indexDofIni(withShow).rows;
for(const id of [show.rom,...show.aliases])assert.equal(showRows.get(id).value,expected);
assert.equal(patchShow.apply(await patchShow.prepare([{...controller,bytes:withShow},shapes])).size,0);
console.log('PASS Metallica MX effects match the original generator across',mx.length,'outputs');
