import * as pw from 'playwright'; import { PNG } from 'pngjs';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [, , which, tool] = process.argv, shots = 'shots'; fs.mkdirSync(shots, { recursive: true });
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more !== '' ? '  [' + more + ']' : ''}`); return c; };
const kind = ['msedge', 'chrome'].includes(which) ? 'chromium' : which;
const browser = await pw[kind].launch(kind !== which ? { channel: which } : {}); console.log(which, browser.version(), process.platform);
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } }); await ctx.setOffline(true);
const errs = [], asked = [], watch = p => { p.on('pageerror', e => errs.push('error: ' + e.message)); p.on('console', m => { if (/execution of microtasks on this page was reordered/.test(m.text())) console.log('note  Firefox: ' + m.text().slice(0, 110)); else if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) asked.push(r.url()); }); };
const quiet = what => { ok(!errs.length, what + ': no errors or warnings', errs.slice(0, 4).join(' | ')); errs.length = 0; ok(!asked.length, what + ': nothing asked of the internet', asked.slice(0, 3).join()); asked.length = 0; };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const unpack = (z, d) => { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath '${path.resolve(z)}' -DestinationPath '${path.resolve(d)}'`], { stdio: 'inherit' });
  else if (process.platform === 'darwin') execFileSync('ditto', ['-x', '-k', z, d], { stdio: 'inherit' }); else execFileSync('unzip', ['-q', z, '-d', d], { stdio: 'inherit' }); };
const ink = p => { const s = new Set(); let n = 0; for (let i = 0; i < p.data.length; i += 4) { const k = p.data[i] << 16 | p.data[i + 1] << 8 | p.data[i + 2]; if (p.data[i + 3] && k !== 0xffffff) n++; if (s.size < 500) s.add(k); } return { n, colours: s.size }; };
const excal = await browser.newPage(); await excal.goto('about:blank'); await excal.addScriptTag({ path: 'ex.js' });

async function trial(name, input, full) {
  console.log(`\n== ${name}`); const page = await ctx.newPage(); watch(page);
  await page.goto(pathToFileURL(path.resolve(tool)).href); ok(await page.locator('#file').count() === 1 && await page.locator('#tool').isVisible(), 'page opens from disk'); quiet('opening');
  await page.setInputFiles('#file', input); await page.locator('#out h2').first().waitFor({ timeout: 60000 }).catch(() => {});
  const head = (await page.locator('#out h2').first().textContent().catch(() => '')) || await page.locator('#out').textContent(); ok(/\d+ boards? in \d+ project/.test(head), 'projects load', head);
  ok(await page.locator('.drawing svg').first().isVisible(), 'first board is drawn'); ok(await page.evaluate(() => [...document.fonts].some(f => f.status === 'loaded')), 'handwriting font loaded'); quiet('loading');
  if (full) await page.screenshot({ path: `${shots}/${name}-tool.png`, fullPage: true });
  const t = Date.now(), got = page.waitForEvent('download', { timeout: 240000 }); await page.getByRole('button', { name: 'Save everything' }).click();
  const dl = await got, zip = `work/${name}-out.zip`; await dl.saveAs(zip); ok(await dl.failure() === null, 'zip downloads', `${dl.suggestedFilename()}, ${fs.statSync(zip).size} bytes, ${Date.now() - t} ms`);
  await page.getByText('Your zip is downloading').waitFor({ timeout: 10000 }).catch(() => {}); const said = await page.locator('#out [role=status]').allTextContents(); ok(/Your zip is downloading/.test(said.join()) && !/couldn’t/.test(said.join()), 'page says it worked', said.join(' ')); quiet('saving'); await page.close();

  const dir = `work/${name}-out`; unpack(zip, dir); const files = walk(dir), of = e => files.filter(f => f.endsWith(e)), boards = of('.html').filter(f => path.basename(f) !== 'index.html');
  const count = +/^\d+/.exec(head)?.[0]; ok(count > 0 && boards.length === count, 'unpacks, one page a board', `${files.length} files, ${boards.length} pages`);
  const svgs = files.filter(f => path.basename(path.dirname(f)) === 'svg'), pngs = files.filter(f => path.basename(path.dirname(f)) === 'png'), exs = of('.excalidraw');
  ok(svgs.length === count && pngs.length === count && exs.length === count, 'an SVG, PNG and Excalidraw file for each', [svgs.length, pngs.length, exs.length].join());

  const v = await ctx.newPage(); watch(v); const index = pathToFileURL(path.resolve(dir, 'index.html')).href, all = v.locator('li[data-t]'); await v.goto(index);
  ok(await all.count() === count, 'index lists every board'); await v.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode().catch(() => {}); } });
  ok(await v.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth > 0)), 'index pictures show'); ok(await v.evaluate(() => getComputedStyle(document.querySelector('.grid')).display) === 'grid', 'index styling works');
  if (full) await v.screenshot({ path: `${shots}/${name}-index.png`, fullPage: true });
  for (const [word, n] of full?.search || []) { await v.fill('#q', word); const seen = await v.locator('li[data-t]:visible').count(); ok(seen === n, `search “${word}” finds ${n}`, `${seen}, says “${await v.locator('#n').textContent()}”`); }
  await v.fill('#q', ''); ok(await v.locator('li[data-t]:visible').count() === count, 'clearing the search brings all back');
  await v.locator('li[data-t] a').first().click(); await v.waitForLoadState(); ok(v.url() !== index && await v.locator('.board svg').first().isVisible(), 'clicking a board opens it'); await v.getByRole('link', { name: 'All boards' }).click(); await v.waitForLoadState(); ok(v.url() === index, 'link back to the index'); quiet('index');

  const some = l => full ? l : l.filter((_, i) => i % 15 === 0); let inner = 0, web = 0; const dead = [], blank = [], fontless = [];
  for (const [i, b] of some(boards).entries()) {
    await v.goto(pathToFileURL(path.resolve(b)).href); await v.evaluate(() => document.fonts.ready);
    if (!await v.locator('.board svg').first().isVisible()) blank.push(b); if (await v.locator('.board svg text').count() && !await v.evaluate(() => [...document.fonts].some(f => f.status === 'loaded'))) fontless.push(b);
    for (const h of await v.evaluate(() => [...document.querySelectorAll('a')].map(a => typeof a.href === 'string' ? a.href : new URL(a.getAttribute('href') || a.getAttribute('xlink:href'), document.baseURI).href))) if (h.startsWith('file:')) { inner++; if (!fs.existsSync(new URL(h))) dead.push(h); } else web++;
    if (full) await v.screenshot({ path: `${shots}/${name}-page-${i}.png`, fullPage: true });
  }
  ok(!blank.length, 'every page shows its board', blank.join()); ok(!fontless.length, 'pages use the saved font', fontless.join()); ok(!dead.length, 'every link leads to a file', `${inner} inside, ${web} web${dead.length ? ', dead: ' + dead : ''}`); quiet('board pages');
  // A button is a shadow, a face and a label, each with the link. Click the face and the label as a person would, not the covered shadow.
  for (const [from, to, spots] of full?.links || []) for (const spot of spots) { await v.goto(pathToFileURL(path.resolve(boards.find(b => path.basename(b) === from + '.html') || 'missing')).href); await v.locator(`.board svg a ${spot}`).first().click({ timeout: 5000, ...(spot === 'rect' ? { position: { x: 8, y: 8 } } : {}) }).catch(e => ok(false, 'click', e.message.split('\n')[0])); await v.waitForLoadState(); const h = (await v.locator('h1').textContent()).trim(); ok(h === to, `clicking the ${spot === 'rect' ? 'button' : 'words'} on “${from}” opens “${to}”`, h); }

  for (const [i, s] of some(svgs).entries()) {
    const base = path.basename(s, '.svg'), xml = fs.readFileSync(s, 'utf8'), [, w, h] = /<svg[^>]*?\swidth="([\d.]+)"[^>]*?\sheight="([\d.]+)"/.exec(xml) || []; await v.setViewportSize({ width: Math.max(300, Math.ceil(+w || 800)), height: Math.max(300, Math.ceil(+h || 600)) }); await v.goto(pathToFileURL(path.resolve(s)).href);
    const root = await v.evaluate(() => document.documentElement.nodeName + (document.querySelector('parsererror') ? ' parsererror' : '')), shot = await v.screenshot(), a = ink(PNG.sync.read(shot));
    const f = path.join(path.dirname(path.dirname(s)), 'png', base + '.png'), p = PNG.sync.read(fs.readFileSync(f)), q = ink(p);
    if (root !== 'svg' || a.n < 100 || q.n < 100 || q.colours < 5 || Math.abs(p.width - 2 * w) > 2 || Math.abs(p.height - 2 * h) > 2) ok(false, 'pictures of ' + base, JSON.stringify({ root, a, q, w, h, pw: p.width, ph: p.height }));
    if (full) { fs.writeFileSync(`${shots}/${name}-svg-${i}.png`, shot); fs.copyFileSync(f, `${shots}/${name}-png-${i}.png`); }
  }
  ok(true, `SVGs and PNGs opened and measured: ${some(svgs).length} of each (faults are listed above)`); quiet('SVG files');
  for (const [i, x] of some(exs).entries()) { const r = await excal.evaluate(t => window.openIt(t), fs.readFileSync(x, 'utf8')).catch(e => ({ why: e.message.split('\n')[0] })); const p = r.png && PNG.sync.read(Buffer.from(r.png.split(',')[1], 'base64')); if (!r.png || r.got !== r.asked || ink(p).n < 100) ok(false, 'Excalidraw ' + path.basename(x), JSON.stringify({ ...r, png: undefined })); else if (full) { console.log(`      ${path.basename(x)}: ${r.got} of ${r.asked} parts, ${r.texts.length} texts, ${r.images} pictures`); fs.writeFileSync(`${shots}/${name}-excalidraw-${i}.png`, Buffer.from(r.png.split(',')[1], 'base64')); } }
  ok(true, `Excalidraw files opened: ${some(exs).length} (faults are listed above)`); await v.close();
  if (full?.png) { const f = files.find(f => /pictures used/.test(f) && f.endsWith('.png')); ok(f && PNG.sync.read(fs.readFileSync(f)).width === 200, 'the project’s own picture is saved'); }
}
const trials = [
  ['sample', 'work/sample.zip', { search: [['bird’s nest', 1], ['zzz', 0]], links: [['Shop', 'Home', ['text']], ['Home', 'Shop', ['rect', 'text']]] }],
  ['folder', 'work/folder.zip', { search: [['KAYAK', 1], ['crème', 1], ['harbour', 1]], links: [['Start', 'Café & prices #1 50%', ['rect', 'text']]], png: true }],
  ['big', 'work/big.zip', null]];
for (const t of trials) try { await trial(...t); } catch (e) { ok(false, t[0] + ' stopped', e.message.split('\n').slice(0, 3).join(' ')); }
await browser.close(); console.log(`\n${bad ? bad + ' failed' : 'All passed'}`); process.exit(bad ? 1 : 0);
