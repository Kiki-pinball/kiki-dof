import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {collect,gameRecord,historyPage,publicGame} from './upstream.mjs';

const columns = ['Version','Submitted By','Approved By','Table','Comment','Recorded'];
const db = {revision:10,history:{columns,rows:[[10,'A','B','Old','','Jan 1, 2027']]},
  toys:{1:['Start'],2:['Lamp'],3:['MX']},tables:[{id:5,display:'Old',xml:' Old ',rom:'ZZ',aliases:[]}]};
const entry = (v,id,name)=>({id,row:[v,'A','B',name,'Credit','Jan 2, 2027']});
const game = new JSDOM('<main><table><tr><td>Table&nbsp;Name:</td><td>New</td></tr>'+
  '<tr><td>Roms:</td><td>aaa (aaa2, aaa3)</td></tr></table>'+
  '<table><tr><th>Toy</th><th>Public Configuration</th><th>User Configuration</th></tr>'+
  [['Lamp',''],['MX',' '],['Start','L2 Blink']].map(([label,value])=>
    '<tr><td>'+label+'</td><td><input disabled value="'+value+'"></td>'+
    '<td><input value="PRIVATE"></td></tr>').join('')+'</table></main>');
const read = (dom,fn)=>dom.window.Function('document','return ('+fn+')()')(dom.window.document);
const data = read(game,publicGame);
const approval = entry(14,6,'New');
const history = new JSDOM('<a href="/app/stats">Stats 2 Tables</a><main><table><thead><tr>'+
  columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody><tr>'+
  approval.row.map((v,i)=>i===3?'<td><a href="/app/table-configs?currentTable=6">New</a></td>':'<td>'+v+'</td>').join('')+
  '</tr></tbody></table></main>',{url:'https://example.org/app/histories'});
const main = history.window.document.querySelector('main');
main.insertAdjacentHTML('beforeend','<footer>Showing 1 to 1 of 4 results</footer>');
const page = read(history,historyPage);
assert.deepEqual(JSON.parse(JSON.stringify(page)),{games:2,total:4,columns,entries:[approval]});
main.querySelector('footer').remove();
assert.throws(()=>read(history,historyPage),/Missing public history/);
main.insertAdjacentHTML('afterbegin','<div class="fi-ta-content-ctn"><div class="fi-sr-only">4 results</div></div>');
assert.equal(read(history,historyPage).total,4);
const pages = n=>n===1?page:{...page,entries:[entry(13,5,'Old'),entry(11,6,'New'),entry(10,5,'Old')]};
const reads = [];
const files = await collect(db,14,pages,id=>{
  reads.push(id);
  return id===6?data:{...data,xml:'Old',roms:'ZZ'};
});
assert.deepEqual(reads,[6,5]);
assert.deepEqual([...files.keys()],['tables/6.json','tables/5.json','order.json','history.json']);
assert.deepEqual(files.get('order.json'),[6,5]);
assert.deepEqual(files.get('tables/6.json'),{id:6,display:'New',xml:'New',rom:'aaa',aliases:['aaa2','aaa3'],rules:{1:'L2 Blink',3:' '}});
assert.equal(files.get('tables/5.json').xml,' Old ');
assert.deepEqual(files.get('history.json').rows.map(r=>r[0]),[14,13,11,10]);
assert.ok(!JSON.stringify([...files]).includes('PRIVATE'));
const {rules,...table} = files.get('tables/6.json');
const current = {...db,revision:14,history:files.get('history.json'),tables:[table],rules:{6:rules}};
assert.equal((await collect(current,14,pages,()=>data)).size,0);
await assert.rejects(collect(current,14,pages,()=>({...data,roms:'other'})),/differs from local data/);
await assert.rejects(collect(current,14,()=>pages(2),assert.fail),/differs from local history/);
await assert.rejects(collect(db,9),/backwards/);
await assert.rejects(collect(db,14,()=>page,assert.fail),/repeated/);
await assert.rejects(collect(db,14,n=>({...pages(n),total:5}),assert.fail),/Incomplete approval history/);
await assert.rejects(collect(db,14,()=>({...page,entries:[{...approval,id:null}]}),assert.fail),/missing table link/);
await assert.rejects(collect(db,14,n=>({...pages(n),games:3}),id=>id===6?data:{...data,xml:'Old',roms:'ZZ'}),/table count/);
assert.throws(()=>gameRecord(approval,{...data,fields:data.fields.slice(1)},db),/Incomplete/);
assert.throws(()=>gameRecord(approval,{...data,fields:[...data.fields,['New toy','']]},db),/Unknown/);
assert.throws(()=>gameRecord(approval,{...data,xml:'Wrong game'},db),/details/);
game.window.document.querySelector('input').disabled=false;
assert.throws(()=>read(game,publicGame),/read-only/);
game.window.document.querySelectorAll('th')[1].textContent='User Configuration';
assert.throws(()=>read(game,publicGame),/columns/);
console.log('PASS public-only DOF updates, attribution, pagination, aliases and incomplete import rejection');
