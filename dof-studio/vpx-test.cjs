// Build compound files entirely in memory. Nothing here needs VPX or a player's table.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require('jsdom');
const reader=require('./vpx.js');
const end=0xfffffffe,free=0xffffffff;
function number(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
function record(tag,data=Buffer.alloc(0)){return Buffer.concat([number(data.length+4),Buffer.from(tag),data])}
function table(script,{mini=false,size=512,badLength=false,loop=false}={}){
 const bytes=Buffer.from(script);
 const data=Buffer.concat([record('NAME',mini?Buffer.alloc(0):Buffer.alloc(4096)),
  record('CODE'),number(badLength?100000:bytes.length),bytes,record('ENDB')]);
 const blocks=Math.ceil(data.length/size);
 const header=Buffer.alloc(size),fat=Buffer.alloc(size,255),dir=Buffer.alloc(size);
 Buffer.from('d0cf11e0a1b11ae1','hex').copy(header);
 header.writeUInt16LE(0x3e,24);header.writeUInt16LE(size===512?3:4,26);
 header.writeUInt16LE(0xfffe,28);header.writeUInt16LE(Math.log2(size),30);header.writeUInt16LE(6,32);
 header.writeUInt32LE(size===512?0:1,40);header.writeUInt32LE(1,44);header.writeUInt32LE(1,48);
 header.writeUInt32LE(4096,56);header.writeUInt32LE(mini?2:end,60);header.writeUInt32LE(mini?1:0,64);
 header.writeUInt32LE(end,68);header.fill(255,76,512);header.writeUInt32LE(0,76);
 fat.writeUInt32LE(0xfffffffd,0);fat.writeUInt32LE(loop?1:end,4);
 function entry(index,name,type,child,first,length){
  const at=128*index;
  dir.write(name,at,'utf16le');dir.writeUInt16LE(2*name.length+2,at+64);
  dir[at+66]=type;dir[at+67]=1;dir.writeUInt32LE(free,at+68);dir.writeUInt32LE(free,at+72);
  dir.writeUInt32LE(child,at+76);dir.writeUInt32LE(first,at+116);dir.writeUInt32LE(length,at+120);
 }
 entry(0,'Root Entry',5,1,mini?3:end,mini?Math.ceil(data.length/64)*64:0);
 entry(1,'GameStg',1,2,0,0);entry(2,'GameData',2,free,mini?0:2,data.length);
 const first=mini?3:2;
 const miniFat=Buffer.alloc(mini?size:0,255);
 if(mini){
  fat.writeUInt32LE(end,8);
  for(let i=0;i*64<data.length;i++)miniFat.writeUInt32LE((i+1)*64<data.length?i+1:end,4*i);
 }
 for(let i=0;i<blocks;i++)fat.writeUInt32LE(i+1<blocks?first+i+1:end,(first+i)*4);
 return new Blob([header,fat,dir,miniFat,data,Buffer.alloc(blocks*size-data.length)]);
}
const script=[
 'Const cGameName = "example_rom"',
 'LoadKiki "DEMO/1.2"',
 'Sub Left_Hit()',
 '  DOF 101, DOFPulse : Call KikiDOF(102, DOFOn)',
 '  Rem DOF 800, DOFPulse',
 "  DOFALT n + 1, KikiDOFState(active) ' DOF 900, DOFOn",
 '  PlaySound SoundFXDOF("click, ""DOF 901, DOFOn""", 103, _',
 '      DOFOff, DOFContactors)',
 '  Controller.B2SSetData 44, 1',
 '  If active Then kikiController.DOF 105, state',
 '  ExecuteGlobal "DOF 1000, 1"',
 '  x = "<script>DOF 3, DOFOn</script>"',
 '  DOF id, "<img src=x onerror=bad()>"',
 'End Sub',
 'Sub DOF(evt, state) : End Sub'
].join('\r\n');
(async()=>{
 const expected=reader.analyze(script);
 assert.deepEqual(expected.games,['example_rom','kiki_demo-1.2']);
 assert.deepEqual(expected.calls.map(c=>[c.name,c.event,c.state,c.line]),[
  ['DOF',101,'DOFPulse',4],['KikiDOF',102,'DOFOn',4],['DOFALT',null,null,6],
  ['SoundFXDOF',103,'DOFOff',7],['B2SSetData',44,'1',9],['DOF',105,null,10],['DOF',null,null,13]]);
 assert(expected.calls.every(c=>c.procedure==='Left_Hit'));
 assert.match(expected.notes[0],/Dynamic/);
 const constant=reader.analyze('Const TableProfileId = "FOO_FIGHTERS_PRO/1.06.0"\nLoadKiki tableProfileID');
 assert.deepEqual(constant.games,['kiki_foo_fighters_pro-1.06.0']);
 assert.deepEqual(reader.analyze('x = "GAME/1.0"\nLoadKiki x').games,[]);
 const sidecar=Object.assign(new Blob(['LoadKiki "AEROSMITH_PRO/1.16.0"']),{name:'Aerosmith.VBS'});
 assert.deepEqual((await reader.read(sidecar)).games,['kiki_aerosmith_pro-1.16.0']);
 await assert.rejects(reader.read({name:'big.vbs',size:4*1024*1024+1}),/4 MiB/);
 const branches=reader.analyze('If hit Then DOF 10, DOFOn Else DOF 10, DOFOff');
 assert.deepEqual(branches.calls.map(c=>c.state),['DOFOn','DOFOff']);
 assert.match(reader.analyze('Controller.B2SSetData lampId, active').calls[0].status,/dynamic/);
 for(const options of [{},{mini:true},{size:4096}])assert.deepEqual(await reader.read(table(script,options)),expected);
 assert.deepEqual((await reader.read(table("'DOF 1, DOFOff"))).calls,[]);
 await assert.rejects(reader.read(table(script,{loop:true})),/Invalid/);
 await assert.rejects(reader.read(table(script,{badLength:true})),/incomplete/);
 await assert.rejects(reader.read(new Blob([script])),/VPX/);
 const html=fs.readFileSync(require.resolve('../dist/index.html'),'utf8');
 const {window:w}=new JSDOM(html,{url:'https://offline.invalid/',runScripts:'outside-only'});
 const doc=w.document,one=s=>doc.querySelector(s);
 Object.assign(w,{Response,Blob,TextEncoder,TextDecoder,DecompressionStream,structuredClone,scrollTo(){}});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.HTMLAnchorElement.prototype.click=()=>{};
 let report;
 w.URL.createObjectURL=b=>{report=b;return 'blob:local'};
 w.URL.revokeObjectURL=()=>{};
 await w.eval(doc.scripts[1].textContent);
 one('[data-a="explore"]').click();one('[data-a="vpx"]').click();
 const file=Object.assign(table(script),{name:'demo.vpx'});
 const files=[file];Object.defineProperty(one('#vpxFile'),'files',{value:files});
 await one('#vpxFile').onchange();
 assert.match(one('#vpxReport').textContent,/7 call sites · 4 to review/);
 assert(!one('#vpxReport img'));assert(!one('#vpxReport script'));
 one('#saveVPX').click();
 const text=await report.text();
 assert.match(text,/Line 4 · Left_Hit/);assert.match(text,/E102 · DOFOn/);
 assert.match(text,/Unresolved \/ dynamic/);assert.match(text,/Indirect B2S/);
 files[0]=sidecar;await one('#vpxFile').onchange();
 const match=one('#vpxReport [data-a="table"]');
 assert.match(match.textContent,/aero_pro/);match.click();
 assert.match(one('#modal').textContent,/kiki_aerosmith_pro-1\.16\.0/);
 assert.equal(one('#base').textContent,'L2');
 assert.equal(w.localStorage.length,0);w.close();
 console.log('PASS synthetic VPX streams, dynamic and literal calls, comments, safe text report and malformed tables');
})().catch(e=>{console.error(e);process.exitCode=1});
