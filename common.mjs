import * as pw from 'playwright';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
export { fs, path, execFileSync, pathToFileURL };
export const [, , which, folder] = process.argv, kind = ['msedge', 'chrome'].includes(which) ? 'chromium' : which, engine = pw[kind], launch = kind !== which ? { channel: which } : {}, py = process.platform === 'win32' ? 'python' : 'python3';
fs.mkdirSync('shots', { recursive: true }); fs.mkdirSync('work', { recursive: true });
let bad = 0; export const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more !== '' ? '  [' + more + ']' : ''}`); return c; };
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), expected = () => JSON.parse(fs.readFileSync(path.join(folder, 'expect.json'), 'utf8'));
const errs = [], asked = [];
export const watch = p => { p.on('pageerror', e => errs.push('error: ' + e.message)); p.on('console', m => { if (/execution of microtasks on this page was reordered/.test(m.text())) console.log('note  Firefox: ' + m.text().slice(0, 110)); else if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) asked.push(r.url()); }); };
export const quiet = what => { ok(!errs.length, what + ': no errors or warnings', errs.slice(0, 4).join(' | ')); errs.length = 0; ok(!asked.length, what + ': nothing asked of the internet', asked.slice(0, 3).join()); asked.length = 0; };
let browser; export const open = async (file, { clock = '2026-12-25T12:00:00Z', ...more } = {}) => {
  browser ??= await engine.launch(launch); const c = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/London', locale: 'en-GB', ...more }); c.setDefaultTimeout(20000);
  const p = await c.newPage(); watch(p); if (clock) await p.clock.setFixedTime(new Date(clock)); await c.setOffline(true); await p.goto(pathToFileURL(path.resolve(file)).href); return p; };
export const save = async (p, click, name) => { const got = p.waitForEvent('download', { timeout: 120000 }); await click(); const d = await got, f = path.join('work', name || d.suggestedFilename()); await d.saveAs(f); ok(await d.failure() === null && fs.statSync(f).size > 0, 'downloads ' + d.suggestedFilename(), fs.statSync(f).size + ' bytes'); return f; };
// Unpacks with the computer's own tool, as a buyer would.
export const unpack = (z, d) => { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath '${path.resolve(z)}' -DestinationPath '${path.resolve(d)}'`], { stdio: 'inherit' });
  else if (process.platform === 'darwin') execFileSync('ditto', ['-x', '-k', z, d], { stdio: 'inherit' }); else execFileSync('unzip', ['-q', z, '-d', d], { stdio: 'inherit' }); };
export const compare = (dir, want, what) => { const got = JSON.parse(execFileSync(py, ['-I', '-X', 'utf8', 'tree.py', dir], { encoding: 'utf8', maxBuffer: 1e8 })), names = [...new Set([...Object.keys(got), ...Object.keys(want)])], off = names.filter(n => got[n] !== want[n]).map(n => (!want[n] ? 'extra ' : !got[n] ? 'missing ' : 'different ') + n);
  ok(!off.length, `${what}: all ${Object.keys(want).length} files are exactly as expected`, off.slice(0, 8).join('; ')); };
export const drop = async (p, sel, file) => { const b64 = fs.readFileSync(file).toString('base64'), dt = await p.evaluateHandle(([b, n]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], n)); return d; }, [b64, path.basename(file)]); await p.dispatchEvent(sel, 'drop', { dataTransfer: dt }); };
export const part = async (name, f) => { console.log('\n== ' + name); try { await f(); } catch (e) { ok(false, name + ' stopped', e.message.split('\n').slice(0, 6).join(' ')); } quiet(name); };
// Closes the whole browser and opens it again, to see whether what was saved is still there.
export const reopened = async (file, first, then) => { const d = path.resolve('work/profile-' + path.basename(file).replace(/\W+/g, '-')); fs.rmSync(d, { recursive: true, force: true }); for (const f of [first, then]) { const c = await engine.launchPersistentContext(d, { ...launch, offline: true, viewport: { width: 1280, height: 900 }, locale: 'en-GB' }); c.setDefaultTimeout(20000); const p = c.pages()[0] || await c.newPage(); watch(p); await p.goto(pathToFileURL(path.resolve(file)).href); await f(p); await c.close(); } };
export const start = async () => { browser ??= await engine.launch(launch); console.log(which, browser.version(), process.platform); };
export const finish = async () => { await browser?.close(); console.log(`\n${bad ? bad + ' failed' : 'All passed'}`); process.exit(bad ? 1 : 0); };
