// Our home page cards that lead straight to Gumroad, and the inventory link on the rental income page. "#test" keeps this out of the visit counts.
import * as pw from 'playwright'; import fs from 'node:fs';
const [, , which, site] = process.argv, b = await pw[which].launch(); fs.mkdirSync('shots', { recursive: true });
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more !== '' ? '  [' + more + ']' : ''}`); };
const SHOP = 'https://traqxuser.gumroad.com/l/', want = { 'tenancy-inventory': 'Tenancy inventory and check-out report', 'changeover-planner': 'Holiday let changeover planner', 'guidebook-maker': 'Holiday home guidebook maker', 'damp-survey-pack': 'Damp, mould and timber survey pack' };
const jobs = ['', 'rental-income-and-expenses-spreadsheet'].flatMap(u => [320, 390, 768, 1280].map(w => [u, w]));
await Promise.all(jobs.map(async ([u, width]) => { const at = `${u || 'home'} ${width}`; try {
  const phone = width < 500, c = await b.newContext({ viewport: { width, height: 850 }, deviceScaleFactor: phone ? 2 : 1, ...(phone && which !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage(), errs = []; let shooting = false; p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !shooting && errs.push(m.text()));
  const pic = async (l, n) => { shooting = true; await l.screenshot({ path: `shots/${u ? 'rental' : 'home'}-${width}-${n}.png` }); await p.waitForTimeout(100); shooting = false; };
  const r = await p.goto(`${site}/${u}#test`); ok(r.status() === 200, `${at}: opens`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at}: doesn’t scroll sideways`);
  if (u) { const s = p.locator('#inventory'); await s.scrollIntoViewIfNeeded(); await pic(s, 'inventory'); ok(await s.locator('a').getAttribute('href') === SHOP + 'tenancy-inventory', `${at}: links the inventory`); }
  else {
    const g = p.locator('#homes'); await g.scrollIntoViewIfNeeded(); await pic(g, 'property'); await pic(p.locator('.chips'), 'chips');
    ok(await g.locator('.card').count() === 4, `${at}: four cards`);
    for (const [k, name] of Object.entries(want)) { const card = g.locator('.card').filter({ hasText: name }); await card.scrollIntoViewIfNeeded();
      const hit = await card.evaluate(e => { const r = e.querySelector('.art').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a')?.href; });
      ok(hit === SHOP + k && await card.locator('.shop a').getAttribute('href') === SHOP + k, `${at}: the ${k} card and link lead to it`, hit);
      ok(await card.evaluate(e => [...e.querySelectorAll('.words, .words *')].every(x => x.scrollWidth <= x.clientWidth + 1 || !x.clientWidth)), `${at}: ${k} text fits`); }
    for (const [q, k] of [['damp', 'damp-survey-pack'], ['holiday let', 'changeover-planner'], ['welcome book', 'guidebook-maker'], ['inventory', 'tenancy-inventory']]) { await p.fill('#q', q); ok(await g.locator('.card').filter({ hasText: want[k] }).isVisible(), `${at}: searching “${q}” finds it`, await p.locator('#found').innerText()); }
  }
  ok(!errs.length, `${at}: no errors`, errs.slice(0, 3).join(' | ')); await c.close();
} catch (e) { ok(false, `${at} stopped`, e.message.slice(0, 500)); } }));
if (which === 'chromium') { const c = await b.newContext(); await Promise.all(Object.keys(want).map(async k => { const s = (await c.request.get(SHOP + k)).status(); [403, 429].includes(s) ? console.log(`look  ${s} ${k}`) : ok(s === 200, `Gumroad page opens: ${k}`, s); })); }
await b.close(); console.log(bad ? '\n' + bad + ' failed' : '\nAll passed'); process.exit(bad ? 1 : 0);
