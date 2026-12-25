// Workflow Keeper: opened from disk with the network off, on made-up exports. Then its project is installed and listed with Node.
import { folder, fs, path, execFileSync, ok, open, save, part, start, finish, unpack, drop, py } from './common.mjs';
import { write } from './workflow-export.mjs';
const tool = path.join(folder, 'workflow-keeper.html'); await start();
for (const [d, only] of [['work/export', false], ['work/python', true]]) { fs.rmSync(d, { recursive: true, force: true }); write(d, only); fs.rmSync(d + '.zip', { force: true });
  execFileSync(py, ['-I', '-m', 'zipfile', '-c', path.resolve(d + '.zip'), ...fs.readdirSync(d)], { cwd: d, stdio: 'inherit' }); }
const files = d => fs.readdirSync(d, { recursive: true }).map(f => String(f).replaceAll('\\', '/'));
for (const [id, file, n, how] of [['workflow-sample', path.join(folder, 'sample-pipedream-export.zip'), 2, 'choosing'], ['workflow-shop', 'work/export.zip', 3, 'dropping'], ['workflow-python', 'work/python.zip', 1, 'choosing']]) await part(`An export with ${n} workflow${n > 1 ? 's' : ''}, by ${how} it`, async () => {
  const p = await open(tool), out = p.locator('#out'); ok(await p.locator('#drop').isVisible(), 'opens from disk');
  if (how === 'dropping') await drop(p, '#drop', file); else await p.setInputFiles('#file', file);
  await out.locator('h2').waitFor(); const said = await out.locator('h2').innerText(); ok(said.startsWith(`${n} workflow${n > 1 ? 's' : ''}, `), 'the export loads', said); ok(await out.locator('details').count() === n, 'lists every workflow');
  await out.locator('details').first().locator('summary').click(); await p.screenshot({ path: `shots/${id}.png`, fullPage: true });
  await save(p, () => p.getByRole('button', { name: 'Download this list as a CSV' }).click(), id + '.csv');
  const zip = await save(p, () => p.getByRole('button', { name: n > 1 ? `Convert all ${n} workflows` : 'Convert the workflow' }).click(), id + '.zip'), dir = 'work/' + id; unpack(zip, dir); const got = files(dir);
  for (const f of ['README.md', 'TO-DO.md', 'Dockerfile', '.env.example', '.dockerignore', 'package.json', 'run.mjs', 'platform/package.json']) ok(got.includes(f), 'has ' + f);
  ok(got.filter(f => /^workflows\/[^/]+\/workflow\.mjs$/.test(f)).length === n, 'has a folder for every workflow'); JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  await p.setViewportSize({ width: 360, height: 800 }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone-sized window'); await p.context().close();
  // As README.md says: npm install, then list.
  const sh = { cwd: dir, encoding: 'utf8', shell: true }; execFileSync('npm', ['install', '--no-audit', '--no-fund'], { ...sh, stdio: 'ignore' }); const list = execFileSync('node', ['run.mjs', 'list'], sh); ok(list.split('\n').filter(l => /^\S/.test(l)).length === n && (n === 1 || /TO DO: /.test(list)), 'npm install works, and the project lists every workflow and what’s left to do'); console.log(list);
});
await part('A file that isn’t an export', async () => { const p = await open(tool); fs.writeFileSync('work/not.zip', 'hello'); await p.setInputFiles('#file', 'work/not.zip'); await p.locator('#out .note.bad').waitFor(); ok(true, 'says so', (await p.locator('#out .note.bad').innerText()).replace(/\s+/g, ' ').slice(0, 160)); });
await finish();
