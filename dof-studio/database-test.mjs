import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { database, page } from './build.mjs';
import registry from './records.js';
import { createEngine } from './engine.js';

const db = database();
assert.equal(page(db), fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'));
assert.equal(db.history.rows.length, 5589);
assert.ok(db.history.rows.every(r => r.length === db.history.columns.length));
const catalog = registry(db).materialize();
const engine = createEngine(catalog);
const cabinet = { ...db.demo, overrides: {}, combos: {}, templates: [] };
const files = await engine.generate(cabinet);
const ini = new TextDecoder().decode(files.get('directoutputconfig.ini'));
const lines = ini.split('[Config DOF]\r\n')[1].trimEnd().split('\r\n').slice(1);
assert.deepEqual(lines.map(l => l.split(',',1)[0]), catalog.order);
const values = new Map(lines.map(l => [l.split(',',1)[0], l.slice(l.indexOf(','))]));
for (const t of catalog.tables) {
  for (const alias of t.aliases) assert.equal(values.get(alias),values.get(t.rom),alias);
}
console.log('PASS offline page, history, ROM ordering and alias outputs');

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
  assert.equal(db.tables.length,1612);
  assert.equal(db.order.length,1794);
  assert.equal(Object.values(db.rules).reduce((sum,r) => sum+Object.keys(r).length,0),48709);
  const expected = {
    'directoutputconfig.ini':'611e2ad28ec73fb85d4287cad5ff3ac9802314c9b9e92149c7651df4d3fd49e7',
    'tablemappings.xml':'0de9092b0faa7b327a57d37ed18430722b8b6fbf948af40489647709a58b0c33',
    'DirectOutputShapes.png':'910ae86ec2eedbf72b40051ca1980b0f39cca2c639c8aa619fb3b4d95c6534b2',
    'DirectOutputShapes.xml':'af486eae26b8e69a002ff3f28db20d7cb40a9242119199984adf1cfdd7a51ecb'
  };
  assert.equal(files.size,Object.keys(expected).length);
  for (const [name,bytes] of files) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected[name],name);
  }
  console.log('PASS r5606 LedWiz reference files');
}
