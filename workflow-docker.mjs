// Follows the converted project's README.md as a buyer would: fills in what's left, builds its Docker image, and sends it real web requests.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const dir = path.resolve('work/workflow-shop'), edit = (f, g) => fs.writeFileSync(path.join(dir, f), g(fs.readFileSync(path.join(dir, f), 'utf8')));
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more ? '  [' + more + ']' : ''}`); }, wait = ms => new Promise(r => setTimeout(r, ms));
const docker = (...a) => execFileSync('docker', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 }), logs = () => execFileSync('sh', ['-c', 'docker logs my-workflows 2>&1'], { encoding: 'utf8' });
const start = async () => { try { docker('rm', '-f', 'my-workflows'); } catch {} docker('run', '-d', '--name', 'my-workflows', '--restart', 'unless-stopped', '-p', '127.0.0.1:3000:3000', '-v', `${dir}/.env:/app/.env:ro`, '-v', `${dir}/accounts.json:/app/accounts.json:ro`, '-v', 'my-workflows-data:/data', 'my-workflows'); for (let i = 0; i < 40; i++) { try { if ((await fetch('http://127.0.0.1:3000/healthz')).ok) return; } catch {} await wait(500); } throw new Error('It didn’t start: ' + logs()); };
const address = s => /"address": "([^"]+)"/.exec(fs.readFileSync(path.join(dir, `workflows/${s}/workflow.mjs`), 'utf8'))[1], send = async (s, body) => { const r = await fetch(`http://127.0.0.1:3000/${address(s)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, head: r.headers.get('x-made-by'), text: await r.text() }; };
try {
  fs.copyFileSync(path.join(dir, '.env.example'), path.join(dir, '.env')); fs.copyFileSync(path.join(dir, 'accounts.example.json'), path.join(dir, 'accounts.json'));
  console.log(fs.readFileSync(path.join(dir, 'Dockerfile'), 'utf8')); docker('build', '-t', 'my-workflows', '.'); ok(true, 'the image builds');
  await start(); let r = await send('form-to-list', { name: 'Zoë', email: 'z@example.com' }); ok(r.status === 404, 'before anything is filled in, the workflow is held back', String(r.status)); ok(/set SHOP_NAME in \.env first/.test(logs()), 'the log says what to fill in');
  edit('.env', t => t.replace(/^SHOP_NAME=.*/m, 'SHOP_NAME="Zoë’s shop"')); edit('workflows/form-to-list/workflow.mjs', t => t.replace(/\n\s*"todo": "fill in a name[^\n]*/, '').replace('"store": ""', '"store": "customers"'));
  docker('build', '-t', 'my-workflows', '.'); await start();
  const want = times => ({ email: 'zoe@example.com', day: 'Monday', from: 'Zoë’s shop', upper: 'ZOË LEE', letters: 7, word: 'hello', times });
  for (const n of [1, 2]) { r = await send('form-to-list', { name: ' Zoë Lee ', email: ' Zoe@Example.com ' }); let got; try { got = JSON.parse(r.text); } catch {} ok(r.status === 201 && r.head === 'test' && JSON.stringify(got) === JSON.stringify(want(n)), `web request ${n}: Node, a package, Python, shell and the data store all worked`, `${r.status} ${r.text}`); }
  r = await send('form-to-list', { name: 'No email' }); ok(r.status === 400, 'a run that ends early says so', `${r.status} ${r.text}`);
  r = await send('tell-the-team', {}); ok(r.status === 404, 'the workflow with a part to rebuild stays held back', String(r.status)); ok((await fetch('http://127.0.0.1:3000/nothing-here')).status === 404, 'an unknown address gets nothing');
  await start(); r = await send('form-to-list', { name: 'Zoë Lee', email: 'zoe@example.com' }); ok(/"times":3\b/.test(r.text), 'records are still there in a new container', r.text);
  await wait(62000); ok(/"workflow":"tick"[^\n]*"result":"finished"/.test(logs()), 'the every-minute schedule ran');
  for (const c of ['curl --version', 'jq --version', 'python3 --version']) { let v = ''; try { v = docker('exec', 'my-workflows', 'sh', '-c', c).split('\n')[0]; } catch {} ok(v, 'the image has ' + c.split(' ')[0], v); }
  ok(docker('run', '--rm', '--entrypoint', 'sh', 'my-workflows', '-c', 'ls -a /app').split('\n').every(f => !['.env', 'accounts.json'].includes(f)), 'no secrets inside the image');
  // A project with one Python step and no packages must still reach an https address.
  const lone = path.resolve('work/workflow-python'), at = /"address": "([^"]+)"/.exec(fs.readFileSync(path.join(lone, 'workflows/fetch/workflow.mjs'), 'utf8'))[1]; docker('build', '-t', 'lone', lone); docker('run', '-d', '--name', 'lone', '-p', '127.0.0.1:3001:3000', 'lone');
  let said = ''; for (let i = 0; i < 20 && !said; i++) { await wait(500); try { said = await (await fetch(`http://127.0.0.1:3001/${at}`)).text(); } catch {} } ok(said === '200', 'a Python step with no packages can open an https address', said); if (said !== '200') console.log(execFileSync('sh', ['-c', 'docker logs lone 2>&1'], { encoding: 'utf8' }));
} catch (e) { ok(false, 'stopped', (e.stderr || e.message).slice(-1500)); }
console.log('\nThe container’s log:'); try { console.log(logs()); } catch {}
// Containers left running change the runner's network, which breaks the browser check that comes next.
for (const c of ['lone', 'my-workflows']) try { docker('rm', '-f', c); } catch {}
await wait(5000);
console.log(bad ? bad + ' failed' : 'All passed'); process.exit(bad ? 1 : 0);
