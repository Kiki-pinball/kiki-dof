import {JSDOM} from 'jsdom';
import assert from 'node:assert/strict';
import {page,database} from './build.mjs';
import {makeZip} from './engine.js';
import dofImporter from './import-core.js';
const db=database();
assert(!page(db).includes('mockIC()'));
const html=page(db,{mockIC:true});
const connected=page(db,{hostedIC:true});
const preview=page(db,{mockIC:true,previewIC:true});
assert(!preview.includes('connect-src')&&!preview.includes('window.fetch.bind'));
assert(!html.includes('connect-src'));
assert(!connected.includes('mockIC()'));
assert(connected.includes("connect-src https://ic.kiki-pinball.com/api/dof/setup;"));
assert.throws(()=>page(db,{hostedIC:true,mockIC:true}));
async function waitFor(check){
 for(let n=0;n<100;n++){if(check())return;await new Promise(r=>setTimeout(r,10))}
 throw Error('Timed out waiting for '+check);
}
const guest='kiki-dof.project.1';
const storage=new Map([[guest,'untouched']]);
async function open(name,request,url='https://dof.kiki-pinball.com/'){
 const {window:w}=new JSDOM(request==='preview'?preview:request?connected:html,{url:request?url:'https://offline.invalid/',runScripts:'outside-only',pretendToBeVisual:true});
 const doc=w.document,one=s=>doc.querySelector(s);
 Object.assign(w,{Response,AbortSignal,Blob,TextEncoder,TextDecoder,DecompressionStream,structuredClone,scrollTo(){}});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 for(const [k,v] of storage)w.localStorage.setItem(k,v);
 w.sessionStorage.setItem('kiki-dof.mock-player',name);
 const script=doc.scripts[1].textContent;
 if(request)w.fetch=request;
 await w.eval(script);
 const click=a=>one('[data-a="'+a+'"]').click();
 async function review(){
  click('import');
  const bytes=Buffer.from(JSON.stringify({type:'cabinet',name:'Test bench',devices:[{name:'Ledwiz 1',controller_id:1,outputs:32,assignments:{1:25}}]}));
  Object.defineProperty(one('#files'),'files',{value:[{name:'fixture.json',size:bytes.length,arrayBuffer:async()=>bytes}]});
  one('#files').dispatchEvent(new w.Event('change',{bubbles:true}));
  for(let i=0;i<50&&!one('[data-a="accept"]');i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(one('[data-a="accept"]')?.textContent,'Use and save for '+name,one('#stepError').textContent);
 }
 function close(){
  assert.equal(w.localStorage.getItem(guest),'untouched');
  for(const k of Object.keys(w.localStorage))storage.set(k,w.localStorage.getItem(k));
  w.close();
 }
 async function useIC(){
  one('#welcome [data-ic]').click();await waitFor(()=>one('#openIC'));
  one('#openIC').click();await waitFor(()=>!one('#modal').open);
 }
 return {w,one,click,review,close,useIC};
}
const key='kiki-dof.mock-setup.Sky';
const demo=await open('River','preview','https://offline.invalid/');
await demo.useIC();
assert.equal(demo.one('#welcome [data-ic]').textContent,'IC · River');
assert(!demo.one('#icSignin'));
demo.close();
let app=await open('Sky');
await app.review();assert(!app.w.localStorage.getItem(key));app.close();
app=await open('Sky');
await app.review();app.click('accept');await new Promise(r=>setTimeout(r,0));app.close();
assert.equal(JSON.parse(storage.get(key)).setup.project.devices[0].assignments[1],25);
app=await open('River');assert.equal(app.one('#welcomeTitle').textContent,'Where to begin?');app.close();
app=await open('Sky');assert.equal(app.one('#welcomeTitle').textContent,'Test bench');
app.click('advanced');assert.equal(app.one('#saved').textContent,'Saved for Sky');app.close();
app=await open('River');await app.review();app.w.sessionStorage.setItem('kiki-dof.mock-player','Sky');
app.click('accept');await new Promise(r=>setTimeout(r,0));
assert.match(app.one('#stepError').textContent,/Could not save/);app.close();
assert(!storage.has('kiki-dof.mock-setup.River'));
console.log('PASS mock IC import review, private restore, guest isolation and account switch rejection');

// Route requests directly to IC with synthetic sessions. No sockets or browser cookies.
if(process.argv.includes('--ic')){
 const {DatabaseSync}=await import('node:sqlite');
 const {api,init}=await import('../../kiki-ic/api.mjs');
 const {createHash}=await import('node:crypto');
 const {icWorkspace}=await import('./ic-client.mjs');
 const database=new DatabaseSync(':memory:');
 const sql={exec:(q,...args)=>database.prepare(q).all(...args)};
 init(sql);
 for(const [subject,username] of [['first','Sky'],['second','River']]){
  const hash=createHash('sha256').update('synthetic-'+subject).digest('base64');
  const email=subject+'@example.invalid';
  sql.exec('INSERT INTO sessions VALUES (?,?,?,?)',hash,subject,email,Math.floor(Date.now()/1000)+300);
  sql.exec('INSERT INTO players VALUES (?,?,?,?,?,0)',subject,subject,email,subject,JSON.stringify({username}));
 }
 let player=null;
 const methods=[];
 const transport=async(url,options)=>{
  methods.push(options.method);
  assert.equal(url,'https://ic.kiki-pinball.com/api/dof/setup');
  assert.equal(options.credentials,'include');assert.equal(options.redirect,'error');
  const headers=new Headers(options.headers);
  headers.set('Origin','https://dof.kiki-pinball.com');
  if(player)headers.set('Cookie','__Host-kiki-ic=synthetic-'+player);
  if(options.body)headers.set('Content-Length',String(Buffer.byteLength(options.body)));
  const response=await api(new Request(url,{...options,headers}),sql,undefined,undefined,true);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),headers.get('Origin'));
  assert.equal(response.headers.get('Access-Control-Allow-Credentials'),'true');
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  return response;
 };
 const workspace=icWorkspace(transport);
 app=await open('Sky',transport,'https://offline.invalid/');
 assert(app.one('#welcome [data-ic]').hidden);app.close();
 app=await open('Sky',transport);
 assert.deepEqual(methods,[]);
 app.one('#welcome [data-ic]').click();await waitFor(()=>app.one('#icSignin'));
 assert.equal(app.one('#icSignin').href,'https://ic.kiki-pinball.com/#start');
 player='first';
 app.w.dispatchEvent(new app.w.Event('focus'));await waitFor(()=>app.one('#openIC'));
 app.one('#openIC').click();await waitFor(()=>!app.one('#modal').open);
 await app.review();assert.equal((await workspace()).setup,null);
 assert(!methods.includes('PUT'));
 app.click('accept');
 for(let i=0;i<50&&app.one('#saved').textContent!=='Saved for Sky';i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(app.one('#saved').textContent,'Saved for Sky');app.close();
 assert.equal((await workspace()).setup.project.devices[0].assignments[1],25);
 player='second';
 app=await open('River',transport);await app.useIC();assert.equal(app.one('#welcomeTitle').textContent,'Where to begin?');
 await app.review();
 player='first';
 app.click('accept');await waitFor(()=>app.one('#stepError').textContent.includes('Could not save'));
 assert.equal(methods.filter(x=>x==='PUT').length,1);app.close();
 app=await open('Sky',transport);await app.useIC();assert.equal(app.one('#welcomeTitle').textContent,'Test bench');
 const before=(await workspace()).setup;
 const requests=methods.length;
 const name='DirectOutputConfig.ini',source='[Colors DOF]\nRed=#FF0000FF\n[Config DOF]\n# "Rom","Flipper Left"\npersonal,S98\n';
 const zip=makeZip(new Map([[name,Buffer.from(source)],['Cabinet.xml',Buffer.from('local')]]));
 let download;
 app.w.URL.createObjectURL=blob=>{download=blob;return 'blob:local'};
 app.w.URL.revokeObjectURL=()=>{};
 app.w.HTMLAnchorElement.prototype.click=()=>{};
 app.click('patch');
 for(const cancel of [true,false]){
  app.one('#dropFiles').ondrop({preventDefault(){},dataTransfer:{files:[{
   name:'controller.zip',size:zip.size,arrayBuffer:()=>zip.arrayBuffer()
  }]}});
  await waitFor(()=>app.one('.patch-game'));
  if(cancel){
   app.one('#stepBack').click();
   assert(app.one('#dropFiles'));assert(!download);
  }else{
   app.one('.patch-panel button.primary').click();
   await waitFor(()=>download);
   const result=await dofImporter(db).unzip(new Uint8Array(await download.arrayBuffer()));
   assert.deepEqual(result.map(f=>f.name),[name]);
   const content=new TextDecoder().decode(result[0].bytes);
   assert(content.startsWith(source)&&content.includes('kiki_king_kong_le-1.03.0,S3|S8'));
  }
  assert.equal(methods.length,requests);
 }
 app.one('#stepBack').click();app.click('explore');
 assert.equal(app.one('#welcomeTitle').textContent,'Test bench');
 assert.deepEqual((await workspace()).setup,before);
 console.log('PASS signed-in ZIP cancellation and download leave the saved cabinet untouched without IC requests');
 player='second';
 app.w.dispatchEvent(new app.w.Event('focus'));
 await waitFor(()=>!app.one('#retryIC').hidden&&app.one('#icLock').open);
 player='first';app.one('#retryIC').click();
 await waitFor(()=>!app.one('#icLock').open);
 player=null;
 app.w.document.dispatchEvent(new app.w.Event('visibilitychange'));
 await waitFor(()=>!app.one('#retryIC').hidden&&app.one('#icLock').open);
 assert(app.w.document.body.classList.contains('ic-locked'));
 player='first';app.one('#retryIC').click();
 await waitFor(()=>!app.one('#icLock').open);app.close();
 app=await open('Sky',async()=>{throw Error('unavailable')});
 app.one('#welcome [data-ic]').click();await waitFor(()=>app.one('#checkIC'));
 assert.match(app.one('#modal').textContent,/unchanged/);app.close();
 database.close();
 console.log('PASS DOF to IC contract with simulated sessions and in-memory SQLite');
}
