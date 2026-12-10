import http from 'node:http';
import { buildViewer } from './build-viewer.mjs';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const dist = new URL('./dist/', import.meta.url);
const data = new URL('layout.json', dist);
const port = Number(process.env.STUDIO_PORT || 8186);
const origin = 'http://127.0.0.1:' + port;
const execute = promisify(execFile);
const git = (...args) => execute('git', args, {cwd, timeout: 18000,
  env: {...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never'}});
const revision = bytes => '"' + createHash('sha256').update(bytes).digest('hex') + '"';
const within = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
function valid(layout) {
  const room = layout?.room;
  if (!room) return false;
  const length = room.totalLength ?? 11.6, width = room.width ?? 6.5;
  if (!within(length,4,100) || !within(width,3,100) ||
      !within(room.reception,1,length-2) || !within(room.height,2.1,8)) return false;
  if (!layout.placements || Object.keys(layout.placements).length !== 5) return false;
  return [1,2,3,4,5].every(id => {
    const item = layout.placements[id];
    return within(item?.x, 0, width) && within(item.position, 0, 1) &&
      (item.placed === undefined || typeof item.placed === 'boolean') &&
      Number.isInteger(item.turns) && within(item.turns, 0, 3);
  });
}
const hasRemote = !!(await git('remote').then(r => r.stdout.split(/\s+/).includes('origin')));
if (hasRemote) {
  try {
    await git('fetch','origin','main');
    try { await git('merge','--ff-only','FETCH_HEAD'); }
    catch (fastForwardError) {
      // The first browser upload created an independent Git history.
      // Join it only while the remote tree exactly matches a recorded local publication.
      const published = (await git('config','--get','studio.webPublished')).stdout.trim();
      if (!/^[a-f0-9]{40}$/.test(published) || (await git('status','--porcelain')).stdout.trim()) throw fastForwardError;
      await git('merge-base','--is-ancestor',published,'HEAD');
      await git('diff','--quiet','--ignore-cr-at-eol',published,'FETCH_HEAD','--');
      await git('merge','--allow-unrelated-histories','--strategy=ours','--no-edit','-m','Connect matching GitHub publication','FETCH_HEAD');
    }
  }
  catch { console.warn('Remote update unavailable; serving the local revision.'); }
}
let queue = Promise.resolve();
async function save(request, response) {
  let incoming = '';
  for await (const chunk of request) {
    incoming += chunk;
    if (incoming.length > 8000) { response.writeHead(413).end(); return; }
  }
  let layout;
  try { layout = JSON.parse(incoming); } catch {}
  if (!valid(layout)) { response.writeHead(400).end(); return; }
  const previous = await readFile(data);
  if (request.headers['if-match'] !== revision(previous)) { response.writeHead(409).end(); return; }
  const bytes = JSON.stringify(layout,null,2) + '\n';
  if (JSON.stringify(JSON.parse(previous)) !== JSON.stringify(layout)) {
    const temp = new URL('layout.json.tmp', dist);
    await writeFile(temp,bytes);
    await rename(temp,data);
  }
  const version = revision(await readFile(data));
  let state = 'local';
  try {
    await buildViewer();
    if ((await git('status','--porcelain','--','dist/layout.json','Workshop.html')).stdout.trim()) {
      await git('add','--','dist/layout.json','Workshop.html');
      await git('commit','-m','Save workshop layout','--','dist/layout.json','Workshop.html');
    }
    if (hasRemote) {
      state = 'pending';
      await git('push','origin','HEAD:main');
      state = 'synced';
    }
  } catch { if (state !== 'pending') state = 'disk'; }
  response.writeHead(200, {'Content-Type':'application/json', ETag:version}).end(JSON.stringify({state}));
}
http.createServer(async (req,res) => {
  try {
    if (req.headers.host !== '127.0.0.1:' + port) { res.writeHead(403).end(); return; }
    res.setHeader('Cache-Control','no-store');
    const path = new URL(req.url,origin).pathname;
    if (path === '/api/layout' && req.method === 'PUT') {
      if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
        res.writeHead(403).end(); return;
      }
      const task = queue.then(() => save(req,res));
      queue = task.catch(() => {});
      await task;
      return;
    }
    const files = {'/':'index.html','/index.html':'index.html','/room.js':'room.js','/layout.json':'layout.json','/api/layout':'layout.json'};
    if (req.method !== 'GET' || !Object.hasOwn(files,path)) { res.writeHead(404).end(); return; }
    const name = files[path];
    const bytes = await readFile(new URL(name,dist));
    const mime = name.endsWith('.html') ? 'text/html' : name.endsWith('.js') ? 'text/javascript' : 'application/json';
    res.writeHead(200,{'Content-Type':mime+'; charset=utf-8',ETag:revision(bytes)}).end(bytes);
  } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
}).listen(port,'127.0.0.1',() => console.log(origin));
