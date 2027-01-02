import {execFileSync} from 'node:child_process';
import {readFileSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';

const root = fileURLToPath(new URL('../',import.meta.url));
const config = root+'dist/wrangler.ic.json';
const {name,assets,routes} = JSON.parse(readFileSync(config,'utf8'));
const site = new URL('https://'+routes[0].pattern.replace(/\/\*$/,'/'));
const dir = root+'dist/ic-site/';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

function wrangler(args,output) {
  return execFileSync(process.execPath,[
    root+'dof-studio/node_modules/wrangler/bin/wrangler.js', ...args,'--config',config
  ],{
    cwd:root,encoding:'utf8',stdio:['ignore',args.includes('--json')?'pipe':'inherit','inherit'],
    env:output?{...process.env,WRANGLER_OUTPUT_FILE_PATH:output}:process.env
  });
}

function current() {
  const deployments = JSON.parse(wrangler(['deployments','list','--json']));
  const {versions} = deployments.sort((a,b)=>Date.parse(b.created_on)-Date.parse(a.created_on))[0];
  if (versions.length!==1 || versions[0].percentage!==100 || !uuid.test(versions[0].version_id))
    throw Error('Expected a single fully active DOF Worker version');
  return versions[0].version_id;
}

// Uploads can return an ID before Cloudflare's version lookup can resolve it.
async function waitForVersion(id) {
  for (let attempt=1;attempt<=6;attempt++) {
    await wait(5000);
    try {
      const version = JSON.parse(wrangler(['versions','view',id,'--json']));
      if (version.id===id) return;
    } catch (error) {
      if (attempt===6) throw error;
      console.warn('Waiting for Cloudflare to make the uploaded version available');
    }
  }
  throw Error('Cloudflare did not return the uploaded Worker version');
}

async function verify() {
  const headers = readFileSync(dir+'_headers','utf8').trim().split(/\r?\n/).slice(1);
  for (const [path,file] of [['','index.html'],['dof-games.json','dof-games.json']]) {
    const response = await fetch(new URL(path,site),{redirect:'error',signal:AbortSignal.timeout(15000)});
    if (!response.ok || !readFileSync(dir+file).equals(Buffer.from(await response.arrayBuffer())))
      throw Error('Live content differs for '+file);
    for (const line of headers) {
      const i = line.indexOf(':');
      const key = line.slice(0,i).trim();
      if (response.headers.get(key)!==line.slice(i+1).trim()) throw Error('Unexpected '+key+' on '+file);
    }
  }
}

async function publish() {
  if (assets.directory!=='./ic-site') throw Error('Build the hosted site with --ic-site first');
  if (process.env.GITHUB_ACTIONS && !(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID))
    throw Error('Missing dof-production credentials');
  const commit = execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const previous = current();
  console.log('Publishing',commit,'to',site.origin,'previous version',previous);
  const output = root+'dist/upload-'+process.pid+'.jsonl';
  let next;
  try {
    wrangler(['versions','upload','--keep-vars','--message',commit],output);
    const uploads = readFileSync(output,'utf8').trim().split('\n').map(line=>JSON.parse(line))
      .filter(entry=>entry.type==='version-upload' && entry.worker_name===name);
    next = uploads[0]?.version_id;
    if (uploads.length!==1 || !uuid.test(next)) throw Error('Cannot confirm the uploaded version');
  } finally {
    rmSync(output,{force:true});
  }
  await waitForVersion(next);
  if (current()!==previous) throw Error('Active deployment changed during upload');
  wrangler(['versions','deploy',next+'@100%','--yes','--message',commit]);
  for (let attempt=0;attempt<6;attempt++) {
    await wait(5000);
    try {
      await verify();
      if (current()===next) {
        console.log('Verified live DOF page, headers and game feed on version',next);
        return;
      }
    } catch (error) {
      console.warn(error.message);
    }
  }
  if (current()===next) {
    wrangler(['versions','deploy',previous+'@100%','--yes','--message','Restore after failed DOF site verification']);
    if (current()!==previous) throw Error('Check the DOF rollback in Cloudflare');
  }
  throw Error('Could not verify the new DOF site');
}

if (process.argv.includes('--verify')) await verify();
else await publish();
