import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import registry from './records.js';
import {publication} from './patch-bundle.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const list = dir => fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.json')).sort();
const fail = message => { throw new Error(message); };
const escapeXml = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&apos;');

export function database() {
  const history = json('database/history.json');
  const revision = history.rows[0]?.[0];
  if (!Number.isSafeInteger(revision) || revision <= 0) fail('Invalid Config Tool history');
  const db = {
    ...json('database/catalog.json'), revision, tables: [], rules: {}, order: [],
    normalized: {}, dimmed: {}, buttons: {}, assets: {}, records: [],
    history, demo: json('examples/ledwiz.json')
  };
  db.palette = db.palette.join('\r\n');

  const names = new Set(), roms = new Set(), byId = new Map();
  for (const file of list('database/tables')) {
    const row = json('database/tables/' + file);
    if (row.format === 'dof-game-1') {
      if (file !== row.slug + '.json' || !Object.keys(row.rules).length) fail('Check game ' + file);
      db.records.push(row);
      continue;
    }
    const { rules, ...table } = row;
    const { id, display, rom, aliases, xml } = table;
    if (Object.keys(row).sort().join() !== 'aliases,display,id,rom,rules,xml' ||
        !Number.isSafeInteger(id) || id <= 0 || file !== id + '.json' ||
        !Array.isArray(aliases) || typeof xml !== 'string' || !xml ||
        typeof display !== 'string' || !display || names.has(display.toLowerCase()) ||
        !rules || typeof rules !== 'object' || Array.isArray(rules)) fail('Check table ' + file);
    names.add(display.toLowerCase());
    for (const name of [rom, ...aliases]) {
      if (typeof name !== 'string' || !/^[\w .+-]+$/.test(name) || roms.has(name.toLowerCase()))
        fail('Invalid or duplicate ROM in ' + file);
      roms.add(name.toLowerCase());
    }
    for (const [key, value] of Object.entries(rules)) {
      const inherited = id === 1806 && ((key === '11' && value === 'E105, E106') ||
                                          (key === '13' && value === 'E101, E102'));
      if (!Object.hasOwn(db.toys, key) || typeof value !== 'string' || !value ||
          /[\r\n\0]/.test(value) || (!inherited && value.includes(','))) fail('Check toy ' + key + ' in ' + file);
    }
    db.tables.push(table);
    byId.set(id, table);
    db.rules[id] = rules;
  }
  for (const id of json('database/order.json')) {
    const table = byId.get(id);
    if (!table) fail('Unknown or repeated table in ROM order: ' + id);
    db.order.push(table.rom, ...table.aliases);
    byId.delete(id);
  }
  if (byId.size) fail('Missing ROM order for ' + [...byId.keys()]);
  for (const file of list('database/outputs')) {
    const id = file.slice(0,-5);
    if (!Object.hasOwn(db.rules,id)) fail('Unknown table in outputs: ' + id);
    for (const [toy, entry] of Object.entries(json('database/outputs/' + file))) {
      const { source, ...values } = entry;
      if (!Object.hasOwn(db.toys,toy) || typeof source !== 'string') fail('Invalid output in ' + file);
      // These expansions only apply to the exact rule that produced them.
      if ((db.rules[id][toy] ?? '') !== source) continue;
      for (const [type,value] of Object.entries(values)) {
        if (!['normalized','dimmed','buttons'].includes(type) || typeof value !== 'string' || /[\r\n]/.test(value))
          fail('Invalid expansion in ' + file);
        (db[type][id] ??= {})[toy] = value;
      }
    }
  }
  for (const file of list('database/profiles')) {
    const row = json('database/profiles/' + file);
    if (row.format !== 'dof-profile-1' || file !== row.slug + '.json') fail('Check wiring ' + file);
    db.records.push(row);
  }
  db.tables.sort((a,b) => a.id - b.id);
  db.tableVars = db.tables.filter(t => db.rules[t.id][65]).map(t =>
    t.rom + ',' + (db.normalized[t.id]?.[65] ?? db.rules[t.id][65])).join('\r\n');
  const rows = db.tables.map(t => '\t<Mapping>\r\n\t\t<TableName>' + escapeXml(t.xml) +
    '</TableName>\r\n\t\t<RomName>' + escapeXml(t.rom) + '</RomName>\r\n\t</Mapping>\r\n');
  db.assets['tablemappings.xml'] = Buffer.from('<TableNameMappings>\r\n' + rows.join('') +
    '</TableNameMappings>').toString('base64');
  for (const name of ['DirectOutputShapes.xml','DirectOutputShapes.png'])
    db.assets[name] = fs.readFileSync(path.join(root,'database',name)).toString('base64');
  registry(db).materialize();
  return db;
}

function controllerPhotos(devices) {
  const dir = 'dof-studio/controllers/';
  return json(dir + 'photos.json').map(({file, ...photo}) => {
    if (!/^[a-z0-9-]+\.(jpeg|png|webp)$/.test(file) || !photo.alt || !photo.label || !photo.credit || !photo.maker ||
        new URL(photo.source).protocol !== 'https:' || !photo.ids.length ||
        !photo.ids.every(id => Number.isInteger(id) && Object.hasOwn(devices, id)))
      fail('Check controller photo ' + file);
    const image = path.join(root, dir, file);
    if (!fs.existsSync(image)) {
      console.warn('Controller photo unavailable:', file);
      return {...photo, src:null};
    }
    const data = fs.readFileSync(image).toString('base64');
    return {...photo, src: 'data:image/' + file.split('.')[1] + ';base64,' + data};
  });
}

const icPolicy='connect-src https://ic.kiki-pinball.com/api/dof/setup;';
export function page(db,{mockIC=false,hostedIC=false,previewIC=false}={}) {
  if(mockIC&&hostedIC)fail('Choose one account mode.');
  if(previewIC&&!mockIC)fail('The interactive preview needs simulated players.');
  const source = name => read('dof-studio/' + name);
  const asset = name => fs.readFileSync(path.join(root,'dof-studio/brand',name)).toString('base64');
  const css = [source('brand/brand.css'),
    '@font-face{font-family:Anton;src:url(data:font/ttf;base64,'+asset('Anton.ttf')+') format("truetype");font-display:swap}',
    source('style.css'),source('cabinet.css'),source('patch.css')].join('\n');
  const client=hostedIC?source('ic-client.mjs').replace('export function icWorkspace','function icWorkspace'):
    mockIC?source('mock-ic.inc'):'';
  // Photos belong to the offline editor, never to the cabinet's output files.
  const snapshot = {...db, controllerPhotos: controllerPhotos(db.devices)};
  const scripts = ['import-core.js','engine.js','records.js','patch.js','patch-view.js','vpx.js','app.js'].map(source).join('\n')
    .replace('/*HOSTED_IC*/',()=>hostedIC||previewIC?source('ic-session.inc'):'')
    .replace('/*ACCOUNT*/null',()=>hostedIC?
      "location.origin==='https://dof.kiki-pinball.com'?icWorkspace(window.fetch.bind(window)):null,true":
      previewIC?'mockIC(true),true':mockIC?'mockIC()':'null')
    .replace('/*LIBRARY*/', () => ['library.inc','inspect.inc','welcome.inc','patch-guide.inc','guide.inc','game-guide.inc','vpx-guide.inc','cabinet-model.inc','cabinet-devices.inc','cabinet.inc'].map(source).join('\n'));
  return source('index.html').replace('/*STYLE*/', () => css)
    .replace('@@LICENSE',()=>source('brand/OFL.txt'))
    .replaceAll('@@MARK','data:image/webp;base64,'+asset('kiki-mark.webp'))
    .replace("default-src 'none';",m=>hostedIC?m+' '+icPolicy:m)
    .replace('/*SCRIPTS*/', () => client+'\n'+scripts)
    .replace('__SNAPSHOT__', gzipSync(JSON.stringify(snapshot), {level: 6}).toString('base64'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const db = database();
  console.log(db.tables.length, 'tables,', db.order.length, 'ROM names,', db.history.rows.length,
              'history entries,', db.records.length, 'additional records');
  if (!process.argv.includes('--check')) {
    fs.mkdirSync(path.join(root,'dist'), {recursive:true});
    const file = path.join(root,'dist/index.html');
    fs.writeFileSync(file, page(db));
    if(process.argv.includes('--mock-ic')){
      fs.writeFileSync(path.join(root,'dist/mock-ic.html'),page(db,{mockIC:true}));
      fs.writeFileSync(path.join(root,'dist/ic-preview.html'),page(db,{mockIC:true,previewIC:true}));
    }
    const hostedIC=process.argv.includes('--ic-site');
    if (process.argv.includes('--site')||hostedIC) {
      const site = path.join(root,hostedIC?'dist/ic-site':'dist/site');
      fs.mkdirSync(site, {recursive:true});
      for (const entry of fs.readdirSync(site, {withFileTypes:true})) {
        if (!entry.isFile() || !['index.html','_headers','dof-games.json'].includes(entry.name)) {
          fail('Unexpected site file: ' + entry.name);
        }
      }
      const headers=read('dof-studio/_headers');
      fs.writeFileSync(path.join(site,'dof-games.json'),JSON.stringify(publication(db)));
      fs.writeFileSync(path.join(site,'index.html'),hostedIC?page(db,{hostedIC}):fs.readFileSync(file));
      fs.writeFileSync(path.join(site,'_headers'),hostedIC?headers.replace("default-src 'none';",m=>m+' '+icPolicy):headers);
      if(hostedIC){
        const config=json('wrangler.jsonc');
        config.assets.directory='./ic-site';
        fs.writeFileSync(path.join(root,'dist/wrangler.ic.json'),JSON.stringify(config,null,2)+'\n');
      }
    }
  }
}
