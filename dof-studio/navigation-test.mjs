import fs from 'node:fs';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const dist=new URL('../dist/',import.meta.url);
const html=fs.readFileSync(new URL('index.html',dist),'utf8');
const {window:w}=new JSDOM(html,{url:'https://offline.invalid/',runScripts:'outside-only'});
const doc=w.document,one=s=>doc.querySelector(s);
Object.assign(w,{Response,Blob,TextEncoder,TextDecoder,DecompressionStream,structuredClone,scrollTo(){}});
w.HTMLDialogElement.prototype.close=function(){this.open=false};
await w.eval(doc.scripts[1].textContent);
assert(one('.logo img').src.startsWith('data:image/webp;base64,'));
assert.equal(one('aside .logo img').src,one('.logo img').src);
assert.equal(one('#welcomeTitle').textContent,'Where to begin?');
assert(!one('.playfield,#wing,#streak'));
const landing=one('#welcome').cloneNode(true);
one('[data-a=explore]').click();one('[data-a=advanced]').click();
assert(!one('#layout').hidden);
assert.equal(doc.documentElement.dataset.theme,'dark');
for(const tab of Array.from(doc.querySelectorAll('#nav button'),b=>b.dataset.v)){
 const b=one('#nav [data-v="'+tab+'"]');
 assert(b.tabIndex===0 && b.textContent.trim() && b.querySelector('svg'));
 assert.equal(b.getAttribute('aria-label'),b.textContent);
 b.focus();b.click();
 assert.equal(one('#nav [aria-current=page]').dataset.v,tab);
 assert.equal(doc.activeElement,one('#nav [aria-current=page]'));
}
one('#nav [data-v=tables]').click();
one('#themeToggle').click();assert.equal(doc.documentElement.dataset.theme,'light');one('#themeToggle').click();
console.log('PASS advanced navigation, tab focus after render, branding and themes');
if(process.argv.includes('--preview')){
 // Use the rendered app markup, without its dataset or any project storage.
 const layout=one('#layout').cloneNode(true);
 layout.querySelector('#main').remove();
 layout.querySelector('footer').remove();
 layout.querySelector('[data-ic]').hidden=false;
 layout.querySelector('[data-ic]').textContent='Use Kiki login';
 const css=one('style').textContent.replace(/\b\d+(?:\.\d+)?s?vh\b/g,'640px');
 const head='<!doctype html><html data-theme="dark"><meta charset="utf-8"><style>'+css+
 'body{background:transparent}#welcome,#layout{min-height:0;border-radius:var(--radius,12px);overflow:hidden}aside{height:auto;position:static}header{height:auto}.welcome-center{padding:24px 0 42px}</style><body>';
 const preview=head+'<div>'+layout.outerHTML+'</div>';
 landing.querySelector('[data-ic]').hidden=false;
 landing.querySelector('[data-ic]').textContent='Use Kiki login';
 fs.writeFileSync(new URL('landing.html',dist),head+'<div>'+landing.outerHTML+'</div></body></html>');
 fs.writeFileSync(new URL('navigation.html',dist),preview+'<script>('+measure.toString()+')()</script></body></html>');
}
w.close();
function measure(){
 const groups=['#nav','header','#actions'];
 for(const sel of groups){
  const parent=document.querySelector(sel);
  const nodes=[...parent.querySelectorAll('button')].filter(b=>b.offsetWidth);
  const boxes=nodes.map(b=>b.getBoundingClientRect());
  for(const [i,b] of nodes.entries()){
   const rect=boxes[i];
   if(b.scrollWidth>b.clientWidth+1||rect.right>innerWidth||rect.left<0)throw Error('Overflow '+b.textContent);
   const icon=b.querySelector('svg');
   if(icon){
    const range=document.createRange();
    range.selectNodeContents(b.lastChild);
    if(range.getBoundingClientRect().left<icon.getBoundingClientRect().right)throw Error('Icon collision '+b.textContent);
   }
   if(boxes.slice(i+1).some(r=>r.left<rect.right&&r.right>rect.left&&r.top<rect.bottom&&r.bottom>rect.top))throw Error('Collision '+b.textContent);
  }
 }
 console.log('PASS',innerWidth,document.querySelectorAll('#nav button').length,'navigation controls');
}
