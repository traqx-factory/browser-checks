// Price Drop File Maker: used as a seller would, opened from disk with the network off. All listings are made up.
import { folder, fs, path, ok, open, save, part, start, finish, reopened } from './common.mjs';
const tool = path.join(folder, 'Price Drop File Maker.html'), read = f => fs.readFileSync(f, 'utf8');
await start();
const csv = (p1, p2, p3 = '16.50') => `#INFO,x,,,,,,,,,\r\nAction,Item number,Title,Listing site,Currency,Start price,Buy It Now price,Available quantity,Relationship,Relationship details,Custom label (SKU)\r\nRevise,123456789012,<img src=x onerror=alert(1)> mug,US,USD,${p1},,5,,,MUG\r\nRevise,123456789013,Shirt,US,USD,,,,,Size=S;M,\r\n,,,,,${p2},,2,Variation,Size=S,SH-S\r\n,,,,,${p3},,0,Variation,Size=M,SH-M\r\nRevise,123456789014,Coin,US,USD,5.00,50.00,1,,,\r\n`;
const kit = page => { page.on('dialog', d => d.accept());
  const t = s => page.textContent(s), put = (n, s) => { const f = path.join('work', n); fs.writeFileSync(f, s); return f; }, says = (sel, re) => page.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s).textContent), [sel, re.source]).then(() => ok(true, `says “${re.source}”`), async () => ok(false, `should say “${re.source}”`, (await t(sel)).slice(0, 300)));
  const load = async f => { await page.evaluate(() => { document.querySelector('#pd-file-msg').textContent = ''; }); await page.setInputFiles('#pd-file', f); await page.waitForFunction(() => /prices? found/.test(document.querySelector('#pd-file-msg').textContent)).catch(async e => { throw new Error('The file didn’t load. The tool says: ' + (await t('#pd-file-notes')).slice(0, 300)); }); };
  const rule = async (name, drop, floor) => { await page.fill('#r-name', name); await page.fill('#r-drop', drop); await page.fill('#r-floor', floor); await page.click('#pd-rule button:not(.plain)'); await page.locator('#pd-rules li', { hasText: name }).waitFor(); };
  const all = async name => { await page.check('#pd-all'); await page.selectOption('#pd-use', { label: `Use the rule “${name}”` }); await page.click('#pd-apply'); };
  return { t, put, says, load, rule, all }; };
const page = await open(tool, { clock: null }), k = kit(page), { t, put, says, load } = k;

await part('Practice file: rules, new prices and the file for eBay', async () => {
  ok(await page.locator('#pd-h1').isVisible(), 'opens from disk'); await page.click('#pd-sample'); await says('#pd-due', /7 prices ready/); await page.screenshot({ path: 'shots/prices-sample.png', fullPage: true }); await page.click('#pd-stop');
  await load(path.join(folder, 'practice-listings.csv')); await says('#pd-file-msg', /found/); await k.rule('Everything', '10', '50'); await page.check('#pd-noauction'); await k.all('Everything'); await page.screenshot({ path: 'shots/prices-ready.png', fullPage: true });
  const up = read(await save(page, () => page.click('#pd-make'))), rows = up.split(/\r?\n/);
  // Worked out here from the practice file: 10% off, to the nearest penny.
  for (const [what, id, was, now] of [['the jacket', '100000000001', 24.99, '22.49'], ['the scarf', '100000000003', 9.5, '8.55'], ['the book', '100000000004', 6, '5.40'], ['the atlas', '100000000005', 4.5, '4.05'], ['the lamp', '100000000006', 38, '34.20']]) ok(rows.some(r => r.includes(id) && r.includes(',' + now)) && Math.abs(was * .9 - now) < .011, `${what}: ${was.toFixed(2)} becomes ${now}`, rows.find(r => r.includes(id)));
  ok(rows.filter(r => /Size=[SM],?/.test(r) && r.includes('13.50') && r.includes('Variation')).length === 2 && rows.some(r => r.includes('14.85') && r.includes('Size=L')), 'every size of the shirt'); ok(!/quantity/i.test(up), 'quantities are left alone'); await page.screenshot({ path: 'shots/prices-made.png', fullPage: true });
  await page.click('#pd-wipe'); ok(await page.locator('#pd-rules li').count() === 0, 'Stop practising clears the practice rules');
});
await part('A shop, week by week', async () => {
  await load(put('a.csv', csv('20.00', '15.00'))); await says('#pd-file-msg', /4 prices found in 3 listings/); ok(await page.locator('#pd-table img').count() === 0, 'a title with code in it is shown as text');
  await page.click('#pd-rule button:not(.plain)'); ok(/name/.test(await t('#pd-rule-error')), 'a rule needs a name'); await k.rule('All', '10', '85'); await k.all('All'); await says('#pd-due', /auctions question/); ok(await page.isDisabled('#pd-make'), 'no file until the auctions question is answered');
  await page.check('#pd-noauction'); await says('#pd-due', /3 prices ready/); const up = read(await save(page, () => page.click('#pd-make'))); ok(up.includes('Revise,123456789012,US,USD,18.00') && up.includes('13.50,Variation,Size=S') && !up.includes('123456789014'), 'the file is right');
  await says('#pd-table', /17\.00/); await says('#pd-due', /Nothing to drop today/); ok(/BEGIN:VEVENT/.test(read(await save(page, () => page.click('#pd-cal')))), 'the calendar file has the next dates');
  await page.reload(); await page.setInputFiles('#pd-file', put('b.csv', csv('18.00', '15.00'))); await page.waitForTimeout(1500); console.log('note  a file saved in the same second as the last change:', (await t('#pd-file-msg')) || (await t('#pd-file-notes')).slice(0, 120));
  // Some browsers round a file's time down to the second, so save each file a moment after the change, as a real download would be.
  await page.waitForTimeout(1100); await load(put('b.csv', csv('18.00', '15.00'))); await page.check('#pd-noauction'); await says('#pd-file-notes', /1 price change from last time is on eBay/); await says('#pd-file-notes', /2 price changes from last time aren’t in this file/); await says('#pd-due', /2 prices ready/);
  await save(page, () => page.click('#pd-make')); await page.waitForTimeout(1100); await load(put('c.csv', csv('20.00', '13.50'))); await says('#pd-file-notes', /isn’t what this tool last set/);
  await load(put('d.csv', csv('18.00', '13.50', '14.85'))); await page.check('#pd-noauction'); await says('#pd-due', /Nothing to drop today/);
  await page.locator('#pd-table input[type=checkbox]').first().check(); await page.selectOption('#pd-use', 'start'); ok(read(await save(page, () => page.click('#pd-apply'))).includes('123456789012,US,USD,20.00'), 'puts back the first price'); await says('#pd-table', /paused/); ok(/Put back/.test(read(await save(page, () => page.click('#pd-csv')))), 'the spreadsheet of changes has it');
  await page.click('details:has(#pd-paste) summary'); await page.fill('#pd-paste', 'mug, 17\nnope, 3\nSH-S'); await page.click('#pd-paste-go'); await says('#pd-paste-msg', /1 lowest price set.*line 2.*line 3/);
  const kept = await save(page, () => page.click('#pd-save')); await page.click('#pd-wipe'); ok(await page.locator('#pd-rules li').count() === 0, 'the record is gone after Delete everything'); await page.setInputFiles('#pd-load', kept); await page.waitForSelector('#pd-rules li'); ok(true, 'a saved copy brings it back');
  await page.setInputFiles('#pd-file', put('x.csv', 'Action,Item number,Start price\nRevise,1.2E+11,5\n')); await says('#pd-file-notes', /Excel has shortened/);
});
await part('10,000 listings, and a phone-sized window', async () => {
  await page.setInputFiles('#pd-file', put('big.csv', 'Action,Item number,Title,Start price\n' + Array.from({ length: 10000 }, (_, i) => `Revise,${200000000001 + i},Thing ${i},${10 + i % 50}.99`).join('\n'))); await says('#pd-file-msg', /10.000 prices/); await page.check('#pd-noauction'); const t0 = Date.now(); await k.all('All'); await says('#pd-due', /10.000 prices ready/); console.log('      took', Date.now() - t0, 'ms');
  await page.setViewportSize({ width: 375, height: 800 }); ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'fits a phone-sized window');
});
await part('Closing the browser and coming back', async () => { await reopened(tool, async p => { await kit(p).rule('Kept', '5', '60'); }, async p => { ok(await p.locator('#pd-rules li', { hasText: 'Kept' }).count() === 1, 'rules are still there after the browser is closed'); }); });
await part('The instructions', async () => { const p = await open(path.join(folder, 'Instructions.html')); ok(/Your first price drop/.test(await p.locator('body').innerText()), 'open and read properly'); });
await finish();
