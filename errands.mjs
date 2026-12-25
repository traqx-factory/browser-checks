import * as pw from 'playwright';
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [, , which, folder] = process.argv, S = n => path.join(folder, 'samples', n), html = pathToFileURL(path.resolve(folder, 'Ledger-Errands.html')).href;
fs.mkdirSync('shots', { recursive: true }); fs.mkdirSync('work', { recursive: true });
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'pass' : 'FAIL'}  ${what}${more !== '' ? '  [' + more + ']' : ''}`); return c; };
const kind = ['msedge', 'chrome'].includes(which) ? 'chromium' : which, browser = await pw[kind].launch(kind !== which ? { channel: which } : {}); console.log(which, browser.version(), process.platform);
const errs = [], asked = [];
const fresh = async () => { const c = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } }); c.setDefaultTimeout(15000);
  // The print window itself can't be tested here. This notes what would be on the paper.
  await c.addInitScript(() => { window.print = () => { window.printed = [...document.querySelectorAll('main > *')].filter(e => !e.classList.contains('noprint')).map(e => e.innerText).join('\n'); }; });
  const p = await c.newPage(); p.on('pageerror', e => errs.push('error: ' + e.message)); p.on('console', m => { if (/execution of microtasks on this page was reordered/.test(m.text())) console.log('note  Firefox: ' + m.text().slice(0, 110)); else if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) asked.push(r.url()); });
  await c.setOffline(true); await p.goto(html); return p; };
const quiet = what => { ok(!errs.length, what + ': no errors or warnings', errs.slice(0, 4).join(' | ')); errs.length = 0; ok(!asked.length, what + ': nothing asked of the internet', asked.slice(0, 3).join()); asked.length = 0; };
const sha = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex'), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const py = process.platform === 'win32' ? 'python' : 'python3', mails = (...f) => JSON.parse(execFileSync(py, ['-I', 'eml.py', ...f], { encoding: 'utf8' }));
const page = await fresh(), main = page.locator('#main'), tab = n => page.getByRole('tab', { name: n }).click(), button = n => page.getByRole('button', { name: n, exact: typeof n === 'string' });
const load = async (label, file) => { await page.getByLabel(label, { exact: true }).setInputFiles(S(file)); await button('Use this file').click(); };
const save = async (click, name) => { const got = page.waitForEvent('download'); await click(); const d = await got, f = path.join('work', name || d.suggestedFilename()); await d.saveAs(f); ok(await d.failure() === null && fs.statSync(f).size > 0, 'downloads ' + d.suggestedFilename(), fs.statSync(f).size + ' bytes'); return f; };
const type = async (label, v) => { const i = page.getByLabel(label, { exact: true }); await i.fill(v); await i.blur(); };
const article = id => page.locator(`article[data-id="${id}"]`), checked = id => article(id).getByText('I have checked the address, message and attachment').click();
const shot = n => page.screenshot({ path: `shots/${n}.png`, fullPage: true }), part = async (name, f) => { console.log('\n== ' + name); try { await f(); } catch (e) { ok(false, name + ' stopped', e.message.split('\n').slice(0, 3).join(' ')); await shot('stopped-' + name.replace(/\W+/g, '-')).catch(() => {}); } quiet(name); };

const INV = [['0101', 'Birch Lane Cafe', '£480.00'], ['0102', 'Copper Kettle Ltd', '£1,800.00'], ['0103', 'Delta Joinery', '£12,600.00'], ['0104', 'Elm Street Dental', '£240.00'], ['0105', 'Fenwick & Daughters', '£960.00'], ['0106', 'Copper Kettle Ltd', '£360.00']];
const idOf = ([n, c]) => `invoice|${c.toLowerCase()}|inv-${n}`, pdf = n => `Invoice INV-${n}.pdf`;
const toOf = c => c === 'Copper Kettle Ltd' ? ['hello@copper.example', 'accounts@copper.example'] : [`hello@${c.split(' ')[0].toLowerCase()}.example`];
const right = (m, [n, c, total]) => same(m.to, toOf(c)) && m.subject === `Invoice INV-${n} from Test Café Ltd` && m.unsent === '1' && m.body.includes(`invoice INV-${n} for ${total}`) && m.body.includes('Test Café Ltd') && !m.defects.length && same(m.files, [[pdf(n), 'application/pdf', sha(S(pdf(n)))]]);

await part('Opening', async () => { ok(await page.getByRole('heading', { name: 'Ledger Errands' }).waitFor({ timeout: 8000 }).then(() => true, () => false) && await page.getByRole('tab').count() === 5, 'page opens from disk with its five tabs'); await tab('Settings and record'); await type('Business name, as it signs your emails', 'Test Café Ltd'); });

await part('Right email', async () => {
  await tab('Right email'); await load('1. Load your contacts', 'contacts.csv'); ok(await main.getByText('6 contacts loaded.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'contacts load');
  await button(/^Use the main address for everything/).click(); await main.locator('summary', { hasText: 'Copper Kettle Ltd' }).click(); await page.getByLabel('Invoice to accounts@copper.example', { exact: true }).click();
  await load('Load your invoices', 'invoices.csv'); ok(await main.getByText('7 documents loaded.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'invoices load');
  await page.getByLabel('Add PDFs', { exact: true }).setInputFiles(INV.map(([n]) => S(pdf(n)))); ok(await main.getByText('0 PDFs attached. 6 to check.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'six PDFs added, none attached until pressed');
  ok(/Attached\s*Nothing/.test(await article(idOf(INV[0])).innerText()), 'the email says nothing is attached yet');
  for (const v of INV) { await page.waitForTimeout(800); await button(`Attach to invoice INV-${v[0]}, ${v[1]}, ${v[2]}`).click(); }
  await page.waitForTimeout(800); ok(await main.getByText('6 PDFs attached. 0 to check.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'all six attach');
  for (const v of INV) ok((await article(idOf(v)).innerText()).includes(pdf(v[0])), `INV-${v[0]} shows its own PDF`);
  await button('Take off ' + pdf('0106')).click(); await page.waitForTimeout(800); ok(await main.getByText('5 PDFs attached. 1 to check.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'a PDF comes off'); await button(/^Attach to invoice INV-0106/).click(); await page.waitForTimeout(800);
  await checked(idOf(INV[0])); const one = await save(() => article(idOf(INV[0])).getByRole('button', { name: 'Download draft' }).click()); ok(path.basename(one) === 'Birch Lane Cafe INV-0101.eml', 'draft has a sensible name', path.basename(one));
  const m = mails(one)[0]; ok(right(m, INV[0]), 'the draft opens in a mail reader with the right address, words and PDF', JSON.stringify(m.files.map(f => f[0])));
  for (const [n, start] of [['Open in my mail program', 'mailto:hello@birch.example?'], ['Open in Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=hello@birch.example&']]) ok((await article(idOf(INV[0])).getByRole('link', { name: n }).getAttribute('href')).startsWith(start), `“${n}” has the right link`);
  await shot('emails');
  for (const v of INV.slice(1)) await checked(idOf(v)); const zip = await save(() => button('Download 6 checked drafts as a zip').click()); fs.rmSync('work/drafts', { recursive: true, force: true });
  execFileSync(py, ['-I', '-m', 'zipfile', '-e', zip, 'work/drafts']); const names = fs.readdirSync('work/drafts'), all = mails(...names.map(n => path.join('work/drafts', n)));
  ok(names.length === 6, 'the zip holds six drafts', names.join(', ')); for (const v of INV) { const i = names.indexOf(`${v[1]} INV-${v[0]}.eml`); ok(i >= 0 && right(all[i], v), `the zip’s draft for INV-${v[0]} holds only its own PDF`); }
  await article(idOf(INV[0])).getByRole('button', { name: 'I have sent it' }).click(); ok(await article(idOf(INV[0])).getByText(/^Marked sent/).waitFor({ timeout: 8000 }).then(() => true, () => false), 'marks an email as sent');
});

await part('Quote reminders', async () => {
  await tab('Quote reminders'); await load('1. Load your quotes', 'quotes.xlsx'); ok(await main.getByText('4 quotes loaded.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'the Excel file loads');
  ok(await main.getByRole('heading', { name: '3. Due now (3)' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'three reminders are due'); ok(await main.locator('tr', { hasText: 'QU-0033' }).getByText('Marked Accepted').waitFor({ timeout: 8000 }).then(() => true, () => false), 'the accepted quote is left out');
  const id = 'chase|birch lane cafe|qu-0031|1'; await checked(id); const m = mails(await save(() => article(id).getByRole('button', { name: 'Download draft' }).click()))[0];
  ok(same(m.to, ['hello@birch.example']) && m.subject === 'Quote QU-0031: any questions?' && m.body.includes('sent on 9 Dec 2026') && !m.files.length && !m.defects.length, 'the reminder draft is right', m.subject); await shot('quotes');
});

await part('Late interest', async () => {
  await tab('Late interest'); const on = '2026-12-25'; await page.getByLabel('Interest up to and including', { exact: true }).fill(on); await page.keyboard.press('Tab');
  ok(await main.getByRole('heading', { name: '3. Overdue invoices (4)' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'four invoices are overdue'); await button('Tick all: every customer here is a business').click();
  // Worked out here from the law: 8% over Bank Rate on 30 June 2026 (3.75%), simple interest by the day, and £40, £70 or £100.
  const want = [['0101', 480, '2026-11-04', 40], ['0102', 1800, '2026-10-14', 70], ['0103', 10000, '2026-07-01', 100], ['0105', 960, '2026-12-02', 40]].map(([n, owed, due, fixed]) => [n, (owed * 0.1175 * (Date.parse(on) - Date.parse(due)) / 864e5 / 365).toFixed(2), fixed.toFixed(2)]);
  for (const [n, i, f] of want) { const t = await main.locator('tr', { has: page.getByLabel(`Claim on INV-${n}`, { exact: true }) }).innerText(); ok(t.includes('£' + i) && t.includes('£' + f) && t.includes('11.75%'), `INV-${n}: £${i} interest and £${f}`, t.replace(/\s+/g, ' ')); }
  await type('Account code in Xero', '200'); const csv = fs.readFileSync(await save(() => button('Download the import file').click()), 'utf8'), lines = csv.trim().split('\r\n'); ok(lines.length === 9, 'the import file has two lines for each invoice', lines.length - 1);
  for (const [n, i, f] of want) { const l = lines.filter(x => x.includes(`INV-${n}-INT-20261225`)); ok(l.length === 2 && l[0].includes(`,1,${i},`) && l[1].includes(`,1,${f},`), `import lines for INV-${n}`); }
  const id = `interest|${idOf(INV[0])}|${on}`; await checked(id); const m = mails(await save(() => article(id).getByRole('button', { name: 'Download draft' }).click(), 'interest.eml'))[0];
  ok(same(m.to, ['hello@birch.example']) && m.body.includes('£' + want[0][1]) && m.body.includes('£' + (480 + +want[0][1] + 40).toFixed(2)) && !m.files.length && !m.defects.length, 'the interest email has the right sums'); await shot('interest');
});

await part('Bank rules', async () => {
  await tab('Bank rules'); await page.getByLabel('Load a filled-in template (this replaces the list below)').setInputFiles(S('bank-rules.csv')); ok(await main.getByRole('heading', { name: 'Your rules, in order (3)' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'three rules load');
  await load('2. Check against the other organisation', 'chart-other-organisation.csv'); ok(await main.getByText('Account 489 is not in the other organisation').waitFor({ timeout: 8000 }).then(() => true, () => false), 'the missing account is flagged');
  await page.getByLabel('New code for 489', { exact: true }).selectOption('488'); ok(await main.getByText('No problems found in the rules.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'choosing a new account clears it');
  await load('3. Test on a bank statement (optional)', 'bank-statement.csv'); ok(await main.getByText('3 of 4 lines fit a rule.').waitFor({ timeout: 8000 }).then(() => true, () => false), 'the statement test finds 3 of 4');
  await shot('rules'); await button('Print the tick sheet').click(); const paper = await page.evaluate(() => window.printed || ''); ok(/Phone bill/.test(paper) && /488 \(was 489\)/.test(paper) && !/Write down your rules/.test(paper), 'only the tick sheet goes to the printer');
  await save(() => button('Save my rules as CSV').click());
});

await part('Closing and coming back', async () => {
  await tab('Settings and record'); const kept = await save(() => button('Save my settings').click()); await page.reload(); await tab('Settings and record');
  ok(await page.getByLabel('Business name, as it signs your emails', { exact: true }).inputValue() === 'Test Café Ltd' && await main.getByRole('heading', { name: 'Record of what you marked as sent (1)' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'the browser keeps the settings and record');
  const p = await fresh(); await p.getByRole('tab', { name: 'Settings and record' }).click(); await p.getByLabel('Load saved settings (this replaces what is here)').setInputFiles(kept); await p.getByText('Settings loaded.').waitFor();
  ok(await p.getByLabel('Business name, as it signs your emails', { exact: true }).inputValue() === 'Test Café Ltd', 'a saved copy loads in a clean browser');
});
await browser.close(); console.log(`\n${bad ? bad + ' failed' : 'All passed'}`); process.exit(bad ? 1 : 0);
