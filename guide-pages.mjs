// Our closing-service guides at phone, tablet and computer width: layout, free tools, downloads and links. "#test" keeps this out of the visit counts.
import * as pw from 'playwright'; import fs from 'node:fs';
const [, , which, site] = process.argv, b = await pw[which].launch(); fs.mkdirSync('shots', { recursive: true });
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more !== '' ? '  [' + more + ']' : ''}`); };
const pages = ['zendesk-sell-export', 'pipedream-workflows-shutdown', 'smartsheet-desktop-app-replacement', 'closing-services'], links = new Map();
const layout = p => p.evaluate(() => {
  const w = document.documentElement.clientWidth, scroller = e => { for (; e && e !== document.body; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
  const off = [...document.querySelectorAll('main *, header *, footer *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.classList.contains('skip') && (r.right > w + 1 || r.left < -1 && r.right > 0) && !scroller(e); }).map(e => `${e.tagName}.${e.className} ${e.textContent.trim().slice(0, 40)}`);
  const cut = [...document.querySelectorAll('main *')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && /hidden|clip/.test(getComputedStyle(e).overflowX) && e.textContent.trim()).map(e => e.tagName + ' ' + e.textContent.trim().slice(0, 40));
  return { wide: document.documentElement.scrollWidth - w, off: off.slice(0, 5), cut: cut.slice(0, 5), scrolls: [...document.querySelectorAll('.scroll, pre')].map(e => `${e.className || e.tagName} ${e.clientWidth} of ${e.scrollWidth}`) };
});
for (const u of pages) for (const width of [320, 390, 768, 1280]) try {
  const phone = width < 500, c = await b.newContext({ viewport: { width, height: phone ? 800 : 900 }, acceptDownloads: true, deviceScaleFactor: phone ? 2 : 1, ...(phone && which !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage(), errs = [], out = []; let shooting = false; p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !shooting && errs.push(m.text())); p.on('request', r => { if (/^http/.test(r.url()) && !r.url().startsWith(site)) out.push(r.url()); });
  console.log(`\n== ${u} at ${width}`); const r = await p.goto(`${site}/${u}#test`); ok(r.status() === 200, 'opens');
  const shape = async when => { const l = await layout(p); ok(l.wide <= 0, `${when}: doesn’t scroll sideways`, l.wide); ok(!l.off.length, `${when}: nothing past the edge`, l.off.join(' | ')); ok(!l.cut.length, `${when}: nothing cut off`, l.cut.join(' | ')); if (l.scrolls.length) console.log('note  ' + l.scrolls.join('; ')); };
  const pic = async (n, o = {}) => { shooting = true; await p.screenshot({ path: `shots/${u}-${width}-${n}.png`, ...o }); await p.waitForTimeout(100); shooting = false; }; // Playwright adds its own style for a picture, which the page rightly refuses.
  await shape('page'); await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } scrollTo(0, 0); });
  ok(await p.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth)), 'pictures load'); await pic('top'); await pic('full', { fullPage: true });
  if (u.startsWith('zendesk')) {
    const t = p.locator('.scroll table').first(), box = p.locator('.scroll').first(); await box.scrollIntoViewIfNeeded(); await pic('table');
    console.log('note  columns ' + (await t.locator('th').evaluateAll(x => x.map(e => Math.round(e.getBoundingClientRect().width)))).join(', ') + '; height ' + Math.round((await t.boundingBox()).height));
    await box.evaluate(e => { e.scrollLeft = 9999; }); await pic('table-end');
    ok(await t.locator('tr').evaluateAll(rows => rows.every(x => [...x.cells].every(c => c.scrollWidth <= c.clientWidth + 1))), 'no word is wider than its table cell');
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('a[href$="sales-archive-maker-free.zip"]').click()]); const f = await d.path(); ok(fs.readFileSync(f).subarray(0, 2).toString() === 'PK', 'the free version downloads', `${d.suggestedFilename()} ${fs.statSync(f).size}`);
  }
  if (u.startsWith('pipedream')) {
    await p.click('#sample'); await p.locator('#out h2').waitFor(); await shape('with results'); await pic('result', { fullPage: true });
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Convert this one' }).click()]); const f = await d.path(); ok(fs.statSync(f).size > 5000, 'the sample converts and downloads', `${d.suggestedFilename()} ${fs.statSync(f).size}`);
    await p.setInputFiles('#file', 'sample-pipedream-export.zip'); await p.locator('#out h2').waitFor(); ok(await p.locator('#out h2').count() > 0, 'a chosen file gives a list');
  }
  if (u.startsWith('smartsheet')) for (const sys of ['windows', 'mac']) for (const br of ['Edge', 'Chrome']) {
    await p.selectOption('#system', sys); await p.selectOption('#browser', br); const f = p.locator('#rows input'); console.log('note  boxes: ' + await f.count());
    if (sys === 'windows' && br === 'Edge') { await f.nth(0).fill('My sheet'); await f.nth(1).fill('https://example.com/x'); await p.click('#make'); await p.waitForTimeout(500); ok(/isn’t a Smartsheet address/.test(await p.locator('#tool, #out').allInnerTexts().then(x => x.join())), 'a wrong address is explained'); await shape('with an error'); await pic('error', { fullPage: true }); }
    await f.nth(0).fill('My sheet'); await f.nth(1).fill('https://app.smartsheet.com/sheets/abc123');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#make')]); const k = await d.path(); ok(fs.statSync(k).size > 2000, `the ${sys} ${br} kit downloads`, `${d.suggestedFilename()} ${fs.statSync(k).size}`); if (br === 'Chrome') { await shape('with a kit'); await pic('kit-' + sys, { fullPage: true }); }
  }
  if (width === 1280) for (const [h, t] of await p.locator('a[href]').evaluateAll(x => x.map(a => [a.href, a.textContent.trim()]))) links.set(h.split('#')[0] === `${site}/${u}` && h.includes('#') ? `${site}/${u}#${h.split('#')[1]}` : h, `${u}: ${t}`);
  ok(!errs.length, 'no errors', errs.slice(0, 3).join(' | ')); ok(!out.length, 'asks nothing of other sites', out.slice(0, 3).join()); await c.close();
} catch (e) { ok(false, `${u} at ${width} stopped`, e.message.slice(0, 600)); }
if (which === 'chromium') { console.log('\n== links'); const c = await b.newContext(), p = await c.newPage();
  for (const [h, t] of links) { if (/^mailto:/.test(h)) { console.log('note  ' + h); continue; }
    try { if (h.startsWith(site)) { const [a, id] = h.split('#'); if (a.endsWith('.zip')) { ok((await c.request.get(a)).status() === 200, a.slice(site.length), t); continue; } await p.goto('about:blank'); const r = await p.goto(a + '#test'); ok(r.status() === 200 && (!id || await p.evaluate(i => !!document.getElementById(i), id)), h.slice(site.length), t); }
      else { const r = await c.request.get(h, { timeout: 25000 }), s = r.status(); if ([401, 403, 429].includes(s)) console.log(`look  ${s} ${h}  [${t}]`); else ok(s < 400, `${s} ${h}`, t); } } catch (e) { console.log(`look  ${h} ${e.message.slice(0, 120)}`); } } }
await b.close(); console.log(bad ? '\n' + bad + ' failed' : '\nAll passed'); process.exit(bad ? 1 : 0);
