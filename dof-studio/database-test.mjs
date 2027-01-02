import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { database, page } from './build.mjs';
import registry from './records.js';
import { createEngine } from './engine.js';

const db = database();
assert.equal(page(db), fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'));
assert.equal(db.revision, db.history.rows[0][0]);
assert.ok(db.history.rows.every((r,i,rows) => r.length === db.history.columns.length &&
  Number.isSafeInteger(r[0]) && (!i || r[0] < rows[i-1][0])));
const catalog = registry(db).materialize();
const engine = createEngine(catalog);
const cabinet = { ...db.demo, overrides: {}, combos: {}, templates: [] };
const files = await engine.generate(cabinet);
const ini = new TextDecoder().decode(files.get('directoutputconfig.ini'));
assert.ok(ini.includes('\r\nversion='+db.revision+'\r\n'));
const lines = ini.split('[Config DOF]\r\n')[1].trimEnd().split('\r\n').slice(1);
assert.deepEqual(lines.map(l => l.split(',',1)[0]), catalog.order);
const values = new Map(lines.map(l => [l.split(',',1)[0], l.slice(l.indexOf(','))]));
for (const t of catalog.tables) {
  for (const alias of t.aliases) assert.equal(values.get(alias),values.get(t.rom),alias);
}
console.log('PASS offline page, history, ROM ordering and alias outputs');

// The named editions use manual numbers. A legacy emulator may renumber coils.
const mappings=new TextDecoder().decode(files.get('tablemappings.xml'));
for(const record of db.records.filter(r=>r.rules)){
  assert.ok(mappings.includes('<RomName>'+record.rom+'</RomName>'));
  assert.ok(values.has(record.rom));
}
assert.equal(catalog.rules[1859][8],'S48');
assert.equal(catalog.rules[registry(db).stableId('john-wick-le')][8],'S3');

// RGB and addressable toys share one three-port span, including on unlit rows.
const device = {controller_id:1, name:db.devices[1][0], outputs:db.devices[1][1], assignments:{1:1001,4:8}};
const lighting = {...cabinet,devices:[device],combos:{1001:{name:'Back lighting',toys:[25,83]}},
  variables:{...cabinet.variables,no_feedback:true,alpha_rgb_channel:'70',alpha_rgb_mx_channel:'90'}};
const mixedFiles = await engine.generate(lighting);
for (const [name,bytes] of mixedFiles) {
  if (!name.endsWith('.ini')) continue;
  const rows=new TextDecoder().decode(bytes).split('\r\n');
  const row=rows.find(line=>line.startsWith('kkong_le,'));
  const [,combined,flipper,...extra]=row.split(',');
  assert.match(combined,/^ON #06241190 /);
  assert.match(combined,/W67 LWhite 120/);
  assert.match(combined,/L171\|L176 LGold .*\/L171\|L176 CGold F150$/);
  assert.equal(flipper,name.includes('nofeedback')?'0':'S3|S8');
  assert.deepEqual(extra,[]);
  assert.ok(rows.includes(row.replace('kkong_le,','kiki_king_kong_le-1.03.0,')));
}
const combo=(members,assignment=device.assignments)=>({...lighting,devices:[{...device,assignments:assignment}],
  combos:{1001:{name:'Test',toys:members}}});
assert.deepEqual(engine.validate(combo([25,26])),[]);
assert.deepEqual(engine.validate(combo([76,83])),[]);
assert.match(engine.validate(combo([8,25]))[0],/mono/);
assert.match(engine.validate(combo([25,26],{1:1001,3:9}))[0],/overlaps/);
assert.match(engine.validate(combo([76,83],{[device.outputs-1]:1001}))[0],/out of range/);
const lights=combo([25,26]);
const expression=changes=>engine.expression(lights,208,1001,false,changes);
assert.equal(expression({25:'',26:''}),'0,0,0');
assert.equal(expression({25:'S3 Red',26:''}),'S3 CRed');
assert.equal(expression({25:'@rgbsimple@ L1|L2|L3',26:'@rgbsimple@ L4|L5|L6'}),'L4/L1,L5/L2,L6/L3');
assert.throws(()=>expression({25:'S3 Red',26:'@rgbsimple@ L4|L5|L6'}),/split channels/);
console.log('PASS RGB and MX combinations, dimming, no-feedback, channel routing and overlap checks');

const relayBoard={controller_id:41,name:db.devices[41][0],outputs:db.devices[41][1],assignments:{7:18,8:17}};
const relays=await engine.generate({...cabinet,devices:[relayBoard]});
assert.match(new TextDecoder().decode(relays.get('directoutputconfig41.ini')), /\r\njw_le,0,0,0,0,0,0,S6,S5\r\n/);

// Check the cabinet's MX layout for games using the flasher and strobe toys.
const mxGames=db.records.filter(g=>g.rules?.[76] && g.rules[82]);
const potter=mxGames.find(g=>g.slug==='harry-potter-ae');
assert.equal(potter.rom,'harrypotter_ae');
assert.ok(potter.aliases.includes('kiki_harrypotter_ae-01.27'));
assert.match(new TextDecoder().decode(relays.get('directoutputconfig41.ini')),
  /\r\nkiki_harrypotter_ae-01\.27,0,0,0,0,0,0,S32,S31\r\n/);
for(const [name,bytes] of mixedFiles){
  if(!name.endsWith('.ini'))continue;
  const row=new TextDecoder().decode(bytes).split('\r\n').find(line=>line.startsWith('kiki_harrypotter_ae-01.27,'));
  assert.equal(row.split(',')[2],name.includes('nofeedback')?'0':'S10|S24');
  assert.match(row,/S56 LGold 300 F200 AH100 L5/);
}
const mxProject={...lighting,customVariables:'cabHit=70 I32\nhue=Gold',combos:{1001:{name:'Matrix',toys:[76,82]}},
  mx:db.mapping.filter(m=>m.group==='Flasher MX Center'&&m.field==='AW').map(m=>({...m,default:32}))};
const positions=['flshemulo','flshemuli','flshemuc','flshemuri','flshemuro'];
assert.equal(mxProject.mx.length,1);
for(const [name,bytes] of await engine.generate(mxProject)){
  if(!name.endsWith('.ini'))continue;
  const text=new TextDecoder().decode(bytes);
  assert.match(text,/flshemuc = .* AW32 /);
  assert.match(text,/cabHit = 70 I32\r\nhue = Gold\r\n/);
  const output=new Map(text.split('[Config DOF]\r\n')[1].split('\r\n').map(line=>line.split(',',2)));
  for(const g of mxGames){
    const row=output.get(g.rom);
    assert.deepEqual([...row.matchAll(/@(\w+)@/g)].map(m=>m[1]),['strblft','strbrgt',...positions]);
    assert(!row.includes('AW20'));
    assert(row.startsWith(g.rules[19].split(' ')[0]+' @strblft@'));
    for(const alias of g.aliases)assert.equal(output.get(alias),row);
  }
}
const checks=registry(db);
const kong=mxGames.find(g=>g.slug==='king-kong-le');
const game={...kong,rules:{...kong.rules,65:'hue=Green/hits={S1/S2}',25:'S5 @hue@ @cabHit@'}};
const gameId=checks.stableId(game.slug);
const local=createEngine(checks.materialize([game]));
const project={...mxProject,combos:{},devices:[{...device,assignments:{1:25}}]};
const tableRows=overrides=>local.render({...project,overrides},project.devices[0]).split('[TableVariables]\r\n')[1].split('\r\n\r\n')[0].split('\r\n');
const original=tableRows({}),changed=tableRows({[gameId]:{65:'hue=Orange'}}),cleared=tableRows({[gameId]:{65:''}});
for(const rom of [game.rom,...game.aliases]){
  assert(original.includes(rom+',hue=Green/hits={S1/S2}'));
  assert(changed.includes(rom+',hue=Orange'));
  assert(!cleared.some(line=>line.startsWith(rom+',')));
}
assert.equal(original.find(s=>s.startsWith('got,')),original.find(s=>s.startsWith('goonies,')).replace('goonies,','got,'));
assert.match(local.render(project,project.devices[0]),/kkong_le,S5 @hue@ @cabHit@/);
assert.equal(registry.parseVariables('trigger=(W43=0)/hits={S1/S2}',true).get('hits'),'S1/S2');
for(const invalid of ['missing','a=1/a=2','a=','a={S1/S2','a=A,B','a=1\nb=2','a=1/']){
  assert.throws(()=>checks.verify({...game,rules:{65:invalid}}));
  assert(local.validate({...project,overrides:{[gameId]:{65:invalid}}}).length);
}
for(const invalid of ['t=5','flshemuc=Green','x=1\nx=2','x=1,2','x=1\n[Config DOF]']){
  assert(local.validate({...project,customVariables:invalid}).length);
}
console.log('PASS named cabinet settings, shared MX positions, custom variables and table overrides across aliases');

// A board's number determines its file even if the user starts with board 2.
const pair = [1,2].map(id => ({
  controller_id:id, name:db.devices[id][0], outputs:db.devices[id][1],
  assignments:{1:id === 1 ? 8 : 14}
}));
const normal = await engine.generate({...cabinet,devices:pair});
const reverse = await engine.generate({...cabinet,devices:[...pair].reverse()});
assert.ok(normal.has('directoutputconfig.ini') && normal.has('directoutputconfig2.ini'));
assert.deepEqual(reverse,normal);
console.log('PASS identical generated files in both controller orders');

// The reference check is separate so contributors can intentionally change game rules.
if (process.argv.includes('--reference')) {
  assert.equal(db.revision,5606,'The LedWiz hashes apply to the r5606 snapshot.');
  assert.equal(db.history.rows.length,5589);
  assert.equal(db.tables.length,1612);
  assert.equal(db.order.length,1794);
  assert.equal(Object.values(db.rules).reduce((sum,r) => sum+Object.keys(r).length,0),48709);
  const expected = {
    'directoutputconfig.ini':'611e2ad28ec73fb85d4287cad5ff3ac9802314c9b9e92149c7651df4d3fd49e7',
    'tablemappings.xml':'0de9092b0faa7b327a57d37ed18430722b8b6fbf948af40489647709a58b0c33',
    'DirectOutputShapes.png':'910ae86ec2eedbf72b40051ca1980b0f39cca2c639c8aa619fb3b4d95c6534b2',
    'DirectOutputShapes.xml':'af486eae26b8e69a002ff3f28db20d7cb40a9242119199984adf1cfdd7a51ecb'
  };
  const reference=await createEngine(db).generate(cabinet);
  assert.equal(reference.size,Object.keys(expected).length);
  for (const [name,bytes] of reference) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected[name],name);
  }
  console.log('PASS r5606 LedWiz reference files');
}
