'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const file='dist/index.html';
const html=fs.readFileSync(path.join(root,file),'utf8');
const db=JSON.parse(z.gunzipSync(Buffer.from(html.match(/id="dataset"[^>]*>([^<]+)/)[1],'base64')));
const check=require('./records.js')(db);
check.validate(db.records);
const example=require('../examples/orbit-lab.json');
A.throws(()=>check.validate([example,{...example,slug:'second',name:'Second'}]),/Duplicate ROM/);
A.throws(()=>check.verify({...example,email:'private'}),/Unexpected/);
A.throws(()=>check.verify({format:'dof-profile-1',name:'Test',slug:'test',controllers:[{id:1,ports:{1:25,3:8}}]}),/Overlapping/);
const dom=new JSDOM(html,{url:'https://offline.invalid/',runScripts:'outside-only'});
const w=dom.window,doc=w.document,one=s=>doc.querySelector(s);
let downloaded;
Object.assign(w,{Response,Blob,TextEncoder,TextDecoder,DecompressionStream,structuredClone,scrollTo(){}});
w.URL.createObjectURL=b=>{downloaded=b;return 'blob:local'};
w.URL.revokeObjectURL=()=>{};
w.HTMLAnchorElement.prototype.click=()=>{};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
function click(k,v){
 const b=one('[data-a="'+k+'"]'+(v===undefined?'':'[data-v="'+v+'"]'));
 A(b&&!b.disabled,k+' '+one('#toast').textContent+' '+(one('#msg')?.textContent||''));b.click();
}
async function wait(fn){
 for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,25))}
 throw Error('Timeout '+one('#toast').textContent);
}
(async()=>{
 await w.eval(doc.scripts[1].textContent);
 A(!one('#welcome').hidden&&one('#layout').hidden);
 const words=[...one('#welcome').querySelectorAll('.logo,h1,button')].flatMap(el=>el.textContent.trim().split(/\s+/));
 A(words.length<20,words.join(' '));
 click('explore');
 A(one('#lookup')&&one('#layout').hidden);
 one('#lookup').value='acd_168';one('#lookup').dispatchEvent(new w.Event('input'));
 click('guide','item0');A.equal(one('#welcomeTitle').textContent,'ACDC');
 click('guide','item0');A(one('#paths details'));A.equal(w.localStorage.length,0);
 one('#stepBack').click();one('#stepBack').click();one('#stepBack').click();
 click('about');
 A.match(one('#engineCode').textContent,/function createEngine/);
 one('#historyQuery').value='Out Of Sight';
 one('#historyQuery').dispatchEvent(new w.Event('input',{bubbles:true}));
 A.match(one('#historyRows').textContent,/Phil_/);
 click('history');A.deepEqual(JSON.parse(await downloaded.text()),db.history);
 click('close');
 click('explore');click('advanced','tables');
 click('cab');click('demo');click('accept');click('nav','tables');
 one('#q').value='acd_168';one('#q').dispatchEvent(new w.Event('input',{bubbles:true}));
 click('table',208);
 function chooseToy(k){
  one('#rule').value=k;one('#rule').dispatchEvent(new w.Event('change'));
 }
 chooseToy(8);one('#expression').value='S555';click('applyRule');
 click('table',208);chooseToy(14);
 A.equal(one('#base').textContent,'S24');
 A.equal(one('#result').textContent,'S24 I60');
 A.match(one('#route').textContent,/port 5/);
 one('#expression').value='S73';one('#expression').dispatchEvent(new w.Event('input',{bubbles:true}));
 A.equal(one('#result').textContent,'S73 I60');
 click('exportTable');
 const proposed=JSON.parse(await downloaded.text());
 const original=require('../database/tables/208.json');
 A.deepEqual(proposed,{...original,rules:{...original.rules,14:'S73'}});
 click('close');
 console.log('PASS generator source, history, rule trace, single-rule export and private edit isolation');
 click('nav','community');
 A(one('a[href$="/database/tables/king-kong-le.json"]'));
 click('newGame');
 one('#gName').value='Lab Test';one('#gRom').value='foo_500';one('#gAlias').value='foo_501';
 click('draftGame');click('addRecord');
 one('#rule').value='1';one('#expression').value='L25 Blink';click('applyRule');
 await Promise.resolve();
 A.equal(one('#toast').textContent,'Table rule updated');
 click('share',db.records.length);click('downloadRecord');
 const game=JSON.parse(await downloaded.text());A.equal(game.rules[1],'L25 Blink');
 click('profileForm');one('#gName').value='Shared outputs';click('draftProfile');click('addRecord');
 click('share',db.records.length+1);click('downloadRecord');
 const profile=JSON.parse(await downloaded.text());check.verify(profile);
 A(!profile.variables&&!profile.overrides&&!profile.templates);
 click('loadWiring',db.records.length+1);click('accept');
 click('nav','export');downloaded=null;click('build');await wait(()=>downloaded);
 const items=await require('./import-core.js')(db).unzip(new Uint8Array(await downloaded.arrayBuffer()));
 A(items.some(x=>new TextDecoder().decode(x.bytes).includes('foo_501,L25 Blink')));
 A(Buffer.from(await downloaded.arrayBuffer()).includes(Buffer.from('<RomName>foo_500</RomName>')));
 console.log(file,'passed game, alias, profile, duplicate, overlap, privacy, ZIP and XML checks');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>w.close());
