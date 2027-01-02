import assert from 'node:assert/strict';
import {indexDofIni,previewDofRows} from './patch.js';
const game={rom:'demo',aliases:['demo_v1','demo_v2'],rules:{8:'S3'}};
const sample='# "Rom","Flipper Left"\r\n# custom\r\nnew_upstream,S1\r\nDemo,S3\r\nDEMO_v1,S7\r\ndemo_v20,S9\r\n[Other]\r\ndemo_v2,leave';
const bytes=Buffer.from('\uFEFF[Config DOF]\r\n'+sample);
const index=indexDofIni(bytes);
const preview=previewDofRows(index,game,'S3');
assert.deepEqual(preview.map(x=>[x.rom,x.state,x.line]),[
 ['demo','same','Demo,S3'],['demo_v1','conflict','DEMO_v1,S3'],['demo_v2','add','demo_v2,S3']
]);
assert.equal(preview[1].old.line,'DEMO_v1,S7');
assert.equal(index.rows.get('new_upstream').value,'S1');
assert.throws(()=>indexDofIni(Buffer.from('[Config DOF]\na,x\nA,y')),/Duplicate ID/);
console.log('PASS exact alias preview, hand edits, duplicate IDs and section boundaries');
