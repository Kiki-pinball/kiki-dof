import fs from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {database} from './build.mjs';

const origin = 'https://configtool.vpuniverse.com';
function check(ok, message) {
  if (!ok) throw Error(message);
}

export async function version() {
  const response = await fetch(origin+'/api.php?query=version', {redirect:'error', signal:AbortSignal.timeout(30000)});
  const text = (await response.text()).trim();
  check(response.ok && /^[1-9]\d*$/.test(text) && Number.isSafeInteger(+text), 'Invalid Config Tool version response');
  return +text;
}

// These two functions run in the page. Only public fields cross into Node.
export function historyPage() {
  const clean = cell => cell.textContent.trim().replace(/\s+/g,' ');
  const table = document.querySelector('main table');
  const stats = [...document.links].find(a=>a.pathname==='/app/stats');
  // Narrow layouts hide the pagination footer. The accessible count stays in the DOM.
  const count = document.querySelector('main .fi-ta-content-ctn .fi-sr-only');
  const results = (count && clean(count).match(/^([\d,]+) results$/i)) ||
    clean(document.querySelector('main')).match(/of ([\d,]+) results/i);
  const games = stats && clean(stats).match(/([\d,]+) Tables\b/);
  if (!results || !games) throw Error('Missing public history or table count');
  return {
    games: Number(games[1].replaceAll(',','')),
    total: Number(results[1].replaceAll(',','')),
    columns: [...table.querySelectorAll('thead th')].map(clean),
    entries: [...table.tBodies[0].rows].map(tr=>{
      const row = [...tr.cells].map(clean);
      row[0] = Number(row[0]);
      const link = tr.cells[3].querySelector('a');
      const id = link?.pathname==='/app/table-configs' && Number(new URL(link.href).searchParams.get('currentTable'));
      return {row,id};
    })
  };
}

export function publicGame() {
  const [details,config] = document.querySelectorAll('main table');
  const clean = cell => cell.textContent.trim().replace(/\s+/g,' ');
  if (clean(details.rows[0].cells[0])!=='Table Name:' || clean(details.rows[1].cells[0])!=='Roms:' ||
      [...config.rows[0].cells].map(clean).join('|')!=='Toy|Public Configuration|User Configuration')
    throw Error('Unexpected table columns');
  const xml = details.rows[0].cells[1].textContent.trim();
  const roms = clean(details.rows[1].cells[1]);
  const fields = [...config.rows].slice(1).map(tr=>{
    const inputs = tr.cells[1].querySelectorAll('input[disabled][value]');
    if (inputs.length!==1) throw Error('Missing read-only public field');
    return [clean(tr.cells[0]),inputs[0].value];
  });
  return {xml,roms,fields};
}

export function gameRecord({id,row}, {xml,roms,fields}, db) {
  const display = xml.replace(/\s+/g,' ');
  const parts = /^([\w .+-]+?)(?:\s*\(([^()]+)\))?$/.exec(roms);
  check(display===row[3] && parts, 'Table details changed for ID '+id);
  const rom = parts[1].trim();
  const aliases = parts[2]?.split(',').map(s=>s.trim()) ?? [];
  const toys = new Map(Object.entries(db.toys).map(([key,[label]])=>[label,key]));
  check(toys.size===Object.keys(db.toys).length, 'Ambiguous toy names');
  const rules = {};
  for (const [label,value] of fields) {
    const key = toys.get(label);
    check(key && typeof value==='string', 'Unknown or repeated public toy on ID '+id);
    toys.delete(label);
    if (value!=='') rules[key] = value;
  }
  check(!toys.size && Object.keys(rules).length, 'Incomplete or empty public configuration on ID '+id);
  const previous = db.tables.find(t=>t.id===id);
  return {id,display,xml:previous?.display===display ? previous.xml : xml,rom,aliases,rules};
}

export async function collect(db, latest, readPage, readGame) {
  check(latest>=db.revision, 'Upstream version went backwards');
  if (latest===db.revision) {
    const page = await readPage(1);
    const entry = page.entries[0];
    const table = db.tables.find(t=>t.id===entry?.id);
    check(table && isDeepStrictEqual(page.columns,db.history.columns) &&
      isDeepStrictEqual(entry.row,db.history.rows[0]), 'Latest public approval differs from local history');
    const game = gameRecord(entry,await readGame(table.id),db);
    check(isDeepStrictEqual(game,{...table,rules:db.rules[table.id]}), 'Latest public game differs from local data');
    return new Map();
  }
  const rows = [], changed = new Map();
  let first;
  for (let n=1; ; n++) {
    const page = await readPage(n);
    first ??= page;
    check(page.columns.join('|')===db.history.columns.join('|') && page.entries.length &&
      page.total===first.total && page.games===first.games, 'History changed during import');
    let found = false;
    for (const entry of page.entries) {
      const {row,id} = entry;
      const v = row[0];
      if (v===db.revision) { found = true; break; }
      check(Number.isSafeInteger(v) && v>db.revision && (rows.length ? v<rows.at(-1)[0] : v===latest),
        'Unexpected or repeated history version');
      check(row.length===db.history.columns.length && row[1] && row[2] && row[3] && row[5] &&
        Number.isSafeInteger(id) && id>0, 'Incomplete approval or missing table link at r'+v);
      rows.push(row);
      if (!changed.has(id)) changed.set(id,entry);
    }
    if (found) break;
    check(rows.length<=first.total-db.history.rows.length, 'Missing previous revision in history');
  }
  check(rows.length+db.history.rows.length===first.total, 'Incomplete approval history');
  const tables = new Map(db.tables.map(t=>[t.id,t]));
  const files = new Map();
  for (const [id,entry] of changed) {
    const game = gameRecord(entry,await readGame(id),db);
    tables.set(id,game);
    files.set('tables/'+id+'.json',game);
  }
  check(tables.size===first.games, 'Published table count does not match the incremental update');
  const order = [...tables.values()].sort((a,b)=>a.rom.localeCompare(b.rom,'en',{sensitivity:'base'}));
  files.set('order.json',order.map(t=>t.id));
  files.set('history.json',{columns:db.history.columns,rows:[...rows,...db.history.rows]});
  return files;
}

async function download(db,latest) {
  const {VPU_LOGIN,VPU_PASSWORD} = process.env;
  check(VPU_LOGIN && VPU_PASSWORD, 'Configure VPU_LOGIN and VPU_PASSWORD for the DOF sync');
  delete process.env.VPU_LOGIN;
  delete process.env.VPU_PASSWORD;
  const browser = await chromium.launch({channel:'chrome',headless:false,
    args:process.platform==='win32' ? ['--start-minimized'] : []});
  try {
    const page = await browser.newPage({acceptDownloads:false});
    async function visit(path) {
      await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      check(!page.url().startsWith(origin+'/app/email-verification/'), 'Verify the Config Tool account email before syncing.');
      check(page.url()===origin+path, 'Unexpected redirect. Check Config Tool sign-in.');
    }
    await visit('/app/login');
    try {
      await page.locator('[id="form.login"]').fill(VPU_LOGIN);
      await page.locator('[id="form.password"]').fill(VPU_PASSWORD);
      await page.locator('button[type=submit]').click();
      await page.locator('form[action$="/app/logout"]').waitFor({state:'attached'});
    } catch {
      throw Error('Config Tool sign-in failed. Check credentials or interactive verification.');
    }
    check(!page.url().startsWith(origin+'/app/email-verification/'), 'Verify the Config Tool account email before syncing.');
    return await collect(db,latest,async n=>{
      await visit('/app/histories'+(n===1?'':'?page='+n));
      return page.evaluate(historyPage);
    },async id=>{
      await visit('/app/table-configs?currentTable='+id);
      return page.evaluate(publicGame);
    });
  } finally {
    await browser.close();
  }
}

async function main() {
  const db = database();
  const latest = await version();
  console.log('Local r'+db.revision+', VPUniverse r'+latest);
  if (latest===db.revision && process.env.GITHUB_EVENT_NAME!=='workflow_dispatch') return;
  check(latest>=db.revision,'Upstream version went backwards');
  const files = await download(db,latest);
  check(await version()===latest,'Upstream changed during import. Retry from the current revision.');
  if (!files.size) {
    console.log('Authenticated. Latest approval and public game match r'+latest+'.');
    return;
  }
  console.log((files.size-2)+' public game records at r'+latest);
  if (!process.argv.includes('--apply')) return;
  for (const [name,value] of files)
    fs.writeFileSync(new URL('../database/'+name,import.meta.url),JSON.stringify(value,null,2)+'\n');
  check(database().revision===latest, 'Imported revision mismatch');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT,'revision='+latest+'\n');
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  main().catch(error=>{
    console.error(error.message.split('\n')[0]);
    process.exitCode=1;
  });
}
