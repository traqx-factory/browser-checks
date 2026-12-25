// The free tool on our own page, and the list of closing dates, at phone and computer width. "#test" keeps this out of the visit counts.
import * as pw from 'playwright'; import fs from 'node:fs';
const [, , which, site] = process.argv, kind = ['msedge', 'chrome'].includes(which) ? 'chromium' : which, b = await pw[kind].launch(kind !== which ? { channel: which } : {}); fs.mkdirSync('shots', { recursive: true });
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more ? '  [' + more + ']' : ''}`); };
for (const width of [320, 1280]) for (const u of ['pipedream-workflows-shutdown', 'closing-services']) try {
  const c = await b.newContext({ viewport: { width, height: 900 }, acceptDownloads: true }), p = await c.newPage(), errs = [], out = []; p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => { if (/^http/.test(r.url()) && !r.url().startsWith(site)) out.push(r.url()); });
  const r = await p.goto(`${site}/${u}#test`); ok(r.status() === 200, `${u} at ${width} opens`); const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  if (u.startsWith('pipedream')) { await p.click('#sample'); await p.locator('#out h2').waitFor(); const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Convert this one' }).click()]); ok(fs.statSync(await d.path()).size > 5000, 'the sample converts and downloads', d.suggestedFilename()); }
  else for (const a of await p.locator('ul.products h3 a').evaluateAll(x => x.map(y => y.href))) ok((await c.request.get(a)).status() === 200, 'its link opens', a);
  ok(await wide(), 'doesn’t scroll sideways'); ok(!errs.length, 'no errors', errs.join(' | ')); ok(!out.length, 'asks nothing of other sites', out.join()); await p.screenshot({ path: `shots/page-${u}-${width}.png`, fullPage: true }); await c.close();
} catch (e) { ok(false, `${u} at ${width} stopped`, e.message.slice(0, 500)); }
await b.close(); console.log(bad ? bad + ' failed' : 'All passed'); process.exit(bad ? 1 : 0);
