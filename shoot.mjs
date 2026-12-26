// Takes the shop pictures in pages/. The screen comes first, because the cover and square show it. Nothing is saved if a font is missing or words don't fit.
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path';
fs.mkdirSync('shots', { recursive: true }); const b = await chromium.launch(), n = 'workflow-keeper', all = ['damp-survey', 'tenancy-inventory', 'changeover-planner', 'guidebook-maker'];
const jobs = [...(all.includes(n) ? [['0-screen', n, 620, 900, 2.25], ['0-screen', n + '-narrow', 470, 900, 2.25]] : []), ...(all.includes('guidebook-maker') ? [['guidebook', 'guidebook', 620, 900, 2.25], ['guidebook', 'guidebook-narrow', 470, 900, 2.25]] : []), ...all.flatMap(x => [['cover-' + x, 'cover-' + x, 1280, 720, 1], ['square-' + x, 'square-' + x, 600, 600, 2]])];
const go = async (url, out, w, h, s) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: s })).newPage(); let bad = 1;
  for (let i = 0; i < 15 && bad; i++) { await p.goto('file://' + path.resolve(url), { waitUntil: 'load' }); bad = await p.evaluate(async () => { const f = [...document.fonts]; await Promise.all(f.map(x => x.load().catch(() => 0))); await document.fonts.ready; return f.filter(x => x.status !== 'loaded').length; }); }
  const wrong = await p.evaluate(() => window.problems?.() ?? []); if (bad || wrong.length) { console.error(out, bad ? 'font missing' : '', wrong.join('; ')); process.exitCode = 1; return; }
  await p.screenshot({ path: out }); console.log(out); };
for (const [page, out, w, h, s] of jobs) await go(`pages/${page}.html`, `shots/${out}.png`, w, h, s);
fs.writeFileSync('pages/phone.html', `<!doctype html><body style="margin:16px;background:#fff">${all.map(x => `<div style="display:flex;gap:16px;align-items:start;margin-bottom:16px"><img src="../shots/cover-${x}.png" width="358"><img src="../shots/square-${x}.png" width="165"></div>`).join('')}`);
if (!process.exitCode) await go('pages/phone.html', 'shots/phone.png', 580, 700, 2); await b.close();
