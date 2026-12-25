// UK subscription notices: used as a buyer would, opened from disk with the network off.
import assert from 'node:assert/strict'; import { readFileSync, writeFileSync } from 'node:fs';
import { which, folder, py, fs, path, execFileSync, unpack, open as openTool, save as keepFile, ok, part, start, finish, reopened } from './common.mjs';
const name = which, tool = path.join(folder, 'subscription-notices.html'), tmp = path.resolve('work') + path.sep;
const SETTINGS = { business: 'Test Ltd', reply: 'help@example.com', cancelWords: 'Use your account page.', from: '14', to: '7', earlyFrom: '35', earlyTo: '28', cutoff: '1', refund: 'All of it.', refundLess: 'It won’t be reduced.' };
await start();
const kit = (page) => {
  page.on('dialog', (d) => d.accept());
  const press = (t) => page.getByRole('button', { name: t, exact: true }).click(), tab = (t) => page.locator(`nav [data-tab=${t}]`).click(), text = () => page.locator('main').innerText();
  const choose = async (t, file) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), press(t)]); await c.setFiles(file); };
  const openNotice = async (who) => { const d = page.locator('details.notice', { hasText: who }).first(); if (!(await d.evaluate((n) => n.open))) await d.locator('summary').click(); await d.locator('pre').waitFor(); return d; };
  const settings = async () => { await tab('settings'); for (const [k, v] of Object.entries(SETTINGS)) { await page.fill(`#s-${k}`, v); await page.locator(`#s-${k}`).blur(); } await page.check('#s-noMinimum'); await page.selectOption('#s-goods', 'none'); };
  return { press, tab, text, choose, openNotice, settings };
};

await part('A first go, with the template', async () => {
  const page = await openTool(tool, { clock: '2027-11-24T11:00:00Z' }), { press, tab, text, choose, openNotice, settings } = kit(page);
  const first = await page.locator('body').innerText(); ok(/Older contracts aren’t covered, even when they renew/.test(first) && /not legal advice/.test(first) && /Not connected with Stripe/.test(first), 'opens from disk, with its notes on what it covers');
  await settings(); ok(/Your settings are complete/.test(await text()), 'settings fill in');
  await tab('customers'); await choose('Choose a CSV file', path.join(folder, 'customers-example.csv')); await page.getByText('Check customers-example.csv').waitFor(); if (await page.locator('#ok-unusedOk').count()) await page.check('#ok-unusedOk'); await page.check('#ok-pricesOk'); await press('Use these customers');
  const t = await text(); ok(/Ready \(\d+\)/.test(t) && /Not covered \(1\)/.test(t), 'the template example loads', (t.match(/(Needs you|Ready|Ended or ending|Not covered) \(\d+\)/g) || []).join(', '));
  await page.screenshot({ path: 'shots/notices-customers.png', fullPage: true });
  await tab('notices'); const d = await openNotice('Ben Sample'), message = (await d.locator('pre').last().innerText()).trim();
  await d.getByRole('button', { name: 'Copy message' }).click(); await page.getByText(/^Message copied\.$/).waitFor(); ok(true, 'Copy says it worked');
  await tab('settings'); const box = page.locator('#s-refund'); await box.fill(''); await box.focus(); await page.keyboard.press('ControlOrMeta+V'); await page.waitForTimeout(300); const got = await box.inputValue(), flat = (s) => s.replace(/\s+/g, ' ').trim(); ok(flat(got).length > 100 && (flat(got) === flat(message) || flat(message).includes(flat(got)) || flat(got).includes(flat(message))), 'the copied message pastes', `${flat(got).length} of ${flat(message).length} characters`);
  await page.screenshot({ path: 'shots/notices-settings.png', fullPage: true }); await page.context().close();
});

await part('Closing the browser and coming back', async () => {
  await reopened(tool, async (p) => { const k = kit(p); await k.settings(); }, async (p) => { const k = kit(p); await k.tab('settings'); ok(await p.inputValue('#s-business') === 'Test Ltd', 'settings are still there after the browser is closed'); });
});

await part('Every screen, with about 60 harder cases', async () => {
  const page = await openTool(tool, { clock: null, timezoneId: 'America/New_York', viewport: { width: 1280, height: 720 } });
  const { press, tab, text, choose, openNotice } = kit(page), save = (t) => keepFile(page, () => press(t), `${t.replace(/\W+/g, '-')}${/draft/.test(t) ? '.zip' : /merge/.test(t) ? '.csv' : '.json'}`), shot = (n) => page.screenshot({ path: `shots/notices-${n}.png` });
  let t;
  // The example
  await press('Try the example');
  t = await text();
  assert.doesNotMatch(t, /Missed/);
  for (const w of ['Late (1)', 'Due now (5)', 'Coming up']) assert.ok(t.includes(w), `${name}: ${w}\n${t}`);
  await shot('1-notices-due');
  const ben = await openNotice('Ben Sample');
  t = await text();
  assert.match(t, /Your discounted period is ending\. Your Weekly Veg Box subscription will renew automatically on 3 December 2027/);
  assert.match(t, /£15\.00 more than the previous one/);
  await ben.evaluate((n) => n.scrollIntoView());
  await shot('2-reminder-written');
  const zip = await save('Download all as email drafts');
  unpack(zip, 'work/drafts'); const drafts = fs.readdirSync('work/drafts'), mails = JSON.parse(execFileSync(py, ['-I', '-X', 'utf8', 'eml.py', ...drafts.map((n) => path.join('work/drafts', n))], { encoding: 'utf8' }));
  assert.equal(mails.length, 6); for (const m of mails) assert.ok(m.to.length === 1 && /@example\.com$/.test(m.to[0]) && m.subject && m.body.length > 200 && m.unsent === '1' && !m.defects.length, JSON.stringify(m));
  assert.ok(mails.some((m) => m.to[0] === 'ben@example.com' && /£15\.00 more/.test(m.body)));
  const csv = readFileSync(await save('Download all for mail merge'), 'utf8');
  assert.match(csv, /Your 14-day right to cancel Recipe Club \(yearly\)/);
  await tab('customers');
  t = await text();
  for (const w of ['Needs you (2)', 'Ready (7)', 'Ended or ending (2)', 'Not covered (1)']) assert.ok(t.includes(w), `${name}: ${w}\n${t}`);
  await shot('3-customers-checked');
  await tab('notices');
  await press('Mark all 6 as sent');
  await page.locator('dialog').getByRole('button', { name: 'Mark as sent' }).click();
  assert.match(await text(), /Nothing is ready to send today/);
  await tab('record');
  await openNotice('Chloe');
  await page.waitForFunction(() => !document.getElementById('toast').textContent, null, { timeout: 8000 });
  assert.match(await text(), /Last day: 8 December 2027/);
  await shot('4-record-kept');
  await press('Leave the example');
  assert.equal(await page.evaluate(() => localStorage.length), 0, 'the example saves nothing');

  // Real use, with the clock set
  await page.clock.setFixedTime(new Date('2027-11-24T11:00:00Z'));
  await page.reload();
  await tab('settings');
  for (const [k, v] of Object.entries(SETTINGS)) { await page.fill(`#s-${k}`, v); await page.locator(`#s-${k}`).blur(); }
  await page.check('#s-noMinimum'); await page.selectOption('#s-goods', 'none');
  assert.match(await text(), /Your settings are complete/);
  await tab('customers');
  await choose('Choose a CSV file', path.join(folder, 'stripe-style-example.csv'));
  const use = page.getByRole('button', { name: 'Use these customers' });
  await use.waitFor();
  assert.ok(await use.isDisabled(), 'both checks must be ticked first');
  assert.match(await text(), /Columns this tool isn’t using[\s\S]*Customer ID \(for example “cus_Example01”\)/);
  await page.check('#ok-unusedOk'); assert.ok(await use.isDisabled()); await page.check('#ok-pricesOk');
  await press('Use these customers');
  t = await text();
  assert.match(t, /discount \(HALF3\)/); assert.match(t, /1 April|doesn’t fit the start date/);
  assert.match(t, /Needs you \(2\)/); assert.match(t, /Not covered \(1\)/);
  await page.getByRole('button', { name: 'Change Ben Sample' }).click();
  await page.fill('#e-introPrices', '15; 15; 15'); await page.fill('#e-coupon', '');
  await page.locator('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  assert.match(await text(), /Needs you \(1\)/);
  await page.getByRole('button', { name: 'Change Ella Pretend' }).click();
  await page.selectOption('#e-how', 'online');
  await page.locator('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await page.reload();
  await tab('notices');
  t = await text();
  assert.match(t, /End-of-contract notice/); assert.match(t, /Send by 16:00 on 24 November 2027/); assert.match(t, /Ben Sample/);
  await press(`Mark all ${t.match(/Send (\d+) now/)[1]} as sent`);
  await page.fill('#sent-t', '23:59');
  await page.locator('dialog').getByRole('button', { name: 'Mark as sent' }).click();
  assert.match(await page.locator('dialog').innerText(), /hasn’t happened yet/);
  await page.fill('#sent-t', '10:30');
  await page.locator('dialog').getByRole('button', { name: 'Mark as sent' }).click();
  await tab('record');
  const file = await save('Save the record file');
  const kept = JSON.parse(readFileSync(file, 'utf8')).record;
  assert.ok(kept.length >= 3 && kept.every((r) => r.time === '10:30' && r.body.includes('Test Ltd')));
  await tab('start'); await press('Delete everything stored in this browser');
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  await tab('record'); await choose('Load a record file', file);
  await page.getByText(`${kept.length} added, 0 already here. Your settings came back too.`).waitFor();
  assert.ok((await text()).includes(kept[0].name));
  await choose('Load a record file', file);
  await page.getByText(`0 added, ${kept.length} already here.`).waitFor();
  assert.equal(await page.locator('details.notice').count(), kept.length, 'loading twice adds nothing');

  // A hostile file is shown as text; ambiguous dates are asked about
  const bad = `${tmp}bad.csv`;
  writeFileSync(bad, 'name,email,plan,start_date,renews_every,price,currency,status\n"<img src=x onerror=alert(1)>",a@example.com,"=1+1",03/06/2027,1 month,10,GBP,active\n');
  await tab('customers'); await choose('Choose a CSV file', bad);
  await page.getByText('Check bad.csv').waitFor();
  assert.match(await text(), /What does 03\/04\/2027 mean/);
  await page.getByLabel('3 April 2027 (day first)').check();
  await page.check('#ok-pricesOk');
  await press('Use these customers');
  t = await text();
  assert.match(t, /<img src=x/); assert.match(t, /Started 3 June 2027/);
  assert.equal(await page.locator('main img').count(), 0);

  // A price that differs from the last file is asked about, and the answer reaches the reminder
  const priced = (n, p) => { const f = `${tmp}price${n}.csv`; writeFileSync(f, `email,plan,start_date,renews_every,price,currency,status,Trial finish\np@example.com,Club,2027-01-20,1 year,${p},GBP,active,x\n`); return f; };
  for (const [n, p] of [[1, 60], [2, 72]]) {
    await tab('customers'); await choose('Choose a CSV file', priced(n, p)); await page.getByText(`Check price${n}.csv`).waitFor();
    assert.match(await text(), /Trial finish \(for example “x”\)/);
    await page.check('#ok-unusedOk'); await page.check('#ok-pricesOk'); await press('Use these customers');
  }
  assert.match(await text(), /Their payment was £60\.00 and is now £72\.00/);
  await press('Change p@example.com'); await page.fill('#e-lastPrice', '60');
  await page.locator('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await page.clock.setFixedTime(new Date('2028-01-10T11:00:00Z'));
  await tab('notices'); await (await openNotice('p@example.com')).locator('pre').waitFor();
  assert.match(await text(), /Previous payment: £60\.00 on 20 January 2027\s+Change: this payment is £12\.00 more/);
  // Changing the price by hand asks too, and won't be satisfied without an answer
  await tab('customers'); await press('Change p@example.com'); await page.fill('#e-price', '80');
  const saveRow = () => page.locator('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await saveRow();
  await page.locator('dialog', { hasText: 'Their payment was £72.00 and is now £80.00' }).waitFor();
  await page.fill('#e-lastPrice', 'lots'); await saveRow();
  assert.match(await page.locator('dialog').innerText(), /isn’t a clear amount/);
  await page.locator('dialog').getByRole('button', { name: 'Cancel' }).click();
  assert.match(await text(), /Needs you \(1\)/);
  await page.reload(); await tab('customers');
  assert.match(await text(), /Their payment was £72\.00 and is now £80\.00/);
  await press('Change p@example.com'); await page.fill('#e-lastPrice', '60'); await saveRow();
  await tab('notices'); await openNotice('p@example.com');
  assert.match(await text(), /Previous payment: £60\.00 on 20 January 2027\s+Change: this payment is £20\.00 more/);

  // A record file loaded after the customers still brings back the old price
  await tab('record'); const history = await save('Save the record file');
  await tab('start'); await press('Delete everything stored in this browser');
  await tab('customers'); await choose('Choose a CSV file', priced(3, 95)); await page.getByText('Check price3.csv').waitFor();
  await page.check('#ok-unusedOk'); await page.check('#ok-pricesOk'); await press('Use these customers');
  assert.match(await text(), /Ready \(1\)/);
  await tab('record'); await choose('Load a record file', history); await page.getByText('Your settings came back too.').waitFor();
  await tab('customers'); assert.match(await text(), /Their payment was £80\.00 and is now £95\.00/);
  // A quantity typed in by hand, when no quantity in the file was above 1
  await press('Change p@example.com'); await page.fill('#e-lastPrice', '80'); await saveRow();
  await press('Change p@example.com'); await page.fill('#e-quantity', '2'); await page.locator('dialog summary', { hasText: 'Free, discounted or fixed' }).click(); await page.fill('#e-newPrice', '99'); await page.fill('#e-newPriceFrom', '2028-01-20'); await saveRow();
  assert.match(await text(), /The quantity is 2/);
  await page.getByLabel('for one, so multiply them by the quantity').check();
  assert.match(await text(), /Their payment was £95\.00 and is now £190\.00/);
  await press('Change p@example.com'); await page.fill('#e-lastPrice', '80'); await saveRow();
  await tab('notices'); await openNotice('p@example.com');
  assert.match(await text(), /Amount: £198\.00\s+Previous payment: £80\.00[\s\S]*£118\.00 more/);
  await page.clock.setFixedTime(new Date('2027-11-24T11:00:00Z'));

  // Phone
  await page.setViewportSize({ width: 375, height: 700 });
  for (const k of ['start', 'settings', 'customers', 'notices', 'record']) {
    await tab(k);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 0, `${name}: ${k} is ${over}px too wide on a phone`);
  }
  if (which === 'chromium') { await tab('start'); await press('Try the example'); await page.screenshot({ path: `${tmp}phone.png`, fullPage: true }); await press('Leave the example'); }

  // Many customers
  const many = `${tmp}many.csv`;
  writeFileSync(many, `email,plan,start_date,renews_every,price,currency,status\n${Array.from({ length: 3000 }, (_, i) => `c${i}@example.com,Box,2027-${String((i % 9) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')},1 ${i % 2 ? 'week' : 'month'},10,GBP,active`).join('\n')}\n`);
  await tab('customers');
  const began = Date.now();
  await choose('Choose a CSV file', many); await page.check('#ok-pricesOk'); await press('Use these customers'); await tab('notices');
  await page.locator('details.notice').first().waitFor();
  console.log(`${name}: 3,000 customers took ${Date.now() - began} ms`);

  // Older records and trials
  await page.setViewportSize({ width: 1280, height: 720 });
  const reminderSays = async (day, re) => { await page.clock.setFixedTime(new Date(`${day}T11:00:00Z`)); await tab('notices'); await openNotice('q@example.com'); assert.match(await text(), re); };
  const load = async (n, body) => {
    const f = `${tmp}${name}-${n}.csv`; writeFileSync(f, body);
    await tab('customers'); await choose('Choose a CSV file', f); await page.getByText(`Check ${name}-${n}.csv`).waitFor(); await page.check('#ok-pricesOk'); await press('Use these customers');
  };
  const head = 'email,plan,start_date,renews_every,price,currency,status,free_trial_ends,last_payment\n';
  await page.clock.setFixedTime(new Date('2028-03-01T11:00:00Z'));
  await load('old', `${head}q@example.com,Club,2027-03-20,1 year,60,GBP,active,,\n`);
  await tab('record'); const older = await save('Save the record file');
  await page.clock.setFixedTime(new Date('2028-03-10T11:00:00Z'));
  await load('new', `${head}q@example.com,Club,2027-03-20,1 year,72,GBP,active,,60\n`);
  await page.clock.setFixedTime(new Date('2029-03-10T11:00:00Z'));
  await tab('record'); await choose('Load a record file', older); await page.getByText('already here.').waitFor();
  await reminderSays('2029-03-10', /Previous payment: £72\.00 on 20 March 2028\s+Change: none/);
  await page.clock.setFixedTime(new Date('2028-04-15T11:00:00Z'));
  await load('trial', `${head}t@example.com,Club,2028-04-01,1 year,60,GBP,active,2028-04-20,\n`);
  await page.clock.setFixedTime(new Date('2028-04-21T11:00:00Z'));
  await press('Change t@example.com'); await page.fill('#e-price', '72'); await saveRow();
  await page.locator('dialog', { hasText: 'Their payment was £60.00 and is now £72.00' }).waitFor();
  await page.locator('dialog').getByRole('button', { name: 'Cancel' }).click();

  // undone changes stay undone, and separate changes are asked about
  const bring = async (f) => { await tab('record'); await choose('Load a record file', f); await page.getByText('already here.').waitFor(); await page.reload(); };
  const change = async (fields) => {
    await tab('customers'); await press('Change q@example.com');
    await page.locator('dialog').evaluate((d) => d.querySelectorAll('details').forEach((x) => { x.open = true; }));
    for (const [k, v] of Object.entries(fields)) await (k === 'how' ? page.selectOption('#e-how', v) : page.fill(`#e-${k}`, v));
    await saveRow();
  };
  const keep = async (n) => { await tab('record'); const f = `${tmp}${name}-${n}.json`; writeFileSync(f, readFileSync(await save('Save the record file'))); return f; };
  const wipe = async () => { await tab('start'); await press('Delete everything stored in this browser'); await tab('settings'); };
  const undo = async () => { await tab('customers'); await press('Change q@example.com'); await press('Go back to the file'); };
  const q60 = `${head}q@example.com,Club,2027-03-20,1 year,60,GBP,active,,\n`;
  await page.clock.setFixedTime(new Date('2028-02-01T11:00:00Z'));
  const clean = await keep('settings'); { const { type, version, settings } = JSON.parse(readFileSync(clean)); writeFileSync(clean, JSON.stringify({ type, version, settings, record: [] })); } await wipe(); await bring(clean); await load('q60', q60);
  await change({ newPrice: '72', newPriceFrom: '2028-03-20' }); const planned = await keep('planned'); await undo();
  await change({ told: '2028-02-01', how: 'online' }); assert.match(await text(), /Ended or ending \(1\)/); const ended = await keep('ended'); await undo();
  for (const f of [planned, ended]) { await bring(f); await reminderSays('2028-03-10', /Amount: £60\.00/); }
  // Two browsers: 72 here, 80 in the record file
  await page.clock.setFixedTime(new Date('2028-02-10T11:00:00Z'));
  await change({ newPrice: '80', newPriceFrom: '2028-03-20' }); const other = await keep('other');
  await wipe(); await load('q60', q60); await change({ newPrice: '72', newPriceFrom: '2028-03-20' });
  await bring(other); await tab('customers'); assert.match(await text(), /Needs you \(1\)[\s\S]*changed by hand both here and in a record file[\s\S]*80/);
  await press('Change q@example.com'); await press('Use the record file’s changes');
  await reminderSays('2028-03-10', /Amount: £80\.00/);
  // Rows that wait: a quantity question alone doesn't look like a price change, but a new price in the file does
  await page.clock.setFixedTime(new Date('2028-03-01T11:00:00Z'));
  const seats = (p, e, every) => `email,plan,start_date,renews_every,price,quantity,currency,status\n${e}@example.com,Club,2027-03-20,${every},${p},3,GBP,active\n`;
  const answerFor = () => page.getByLabel('for one, so multiply them by the quantity').check();
  await load('seats1', seats(10, 's', '1 year')); assert.match(await text(), /Needs you \(1\)[\s\S]*The quantity is 3/); await answerFor(); assert.match(await text(), /Ready \(1\)/);
  await load('seats2', seats(10, 'u', '1 year')); await load('seats3', seats(12, 'u', '1 year')); await answerFor(); assert.match(await text(), /Their payment changed and nobody said/);
  await load('wait1', seats(10, 'w', 'often').replace(',3,', ',1,')); await load('wait2', seats(12, 'w', '1 year').replace(',3,', ',1,')); assert.match(await text(), /Their payment was £10\.00 and is now £12\.00/);
  await load('q60', q60); await reminderSays('2028-03-10', /Amount: £80\.00/);
  // a planned price that has started, a change the file has moved past, and the record file's price
  const yearly = (p) => `${head}q@example.com,Club,2027-03-20,1 year,${p},GBP,active,,\n`;
  const at = (d) => page.clock.setFixedTime(new Date(`${d}T11:00:00Z`));
  const start = async (d, p) => { await wipe(); await at(d); await bring(clean); await load(`y${p}`, yearly(p)); };
  const paid = async (v) => { await page.locator('dialog', { hasText: 'Enter the full amount they last paid' }).waitFor(); await page.fill('#e-lastPrice', v); await saveRow(); };
  await start('2028-02-01', 60); await change({ newPrice: '72', newPriceFrom: '2028-03-20' });
  await at('2028-04-10'); await load('y72', yearly(72)); assert.match(await text(), /Ready \(1\)/); assert.doesNotMatch(await text(), /from 20 March 2028/);
  await at('2029-02-20'); await load('y80', yearly(80)); assert.match(await text(), /Their payment was £72\.00 and is now £80\.00/);
  await change({ lastPrice: '72' }); await reminderSays('2029-03-10', /Amount: £80\.00\s+Previous payment: £72\.00[\s\S]*£8\.00 more/);
  await start('2028-02-01', 60); await change({ newPrice: '72', newPriceFrom: '2028-03-20' });
  await at('2029-02-20'); await load('y80', yearly(80)); assert.match(await text(), /The price is £80\.00, but there’s also a new price of £72\.00 from 20 March 2028/);
  await change({ newPrice: '', newPriceFrom: '' }); await paid('72'); await reminderSays('2029-03-10', /Amount: £80\.00\s+Previous payment: £72\.00/);
  await start('2028-02-01', 60); await change({ price: '72' }); await paid('60');
  await at('2028-04-10'); await load('y72', yearly(72)); assert.doesNotMatch(await text(), /You changed this row/);
  await at('2029-02-20'); await load('y60', yearly(60)); assert.match(await text(), /Their payment was £72\.00 and is now £60\.00/);
  await start('2028-02-01', 60); await change({ price: '80' }); await paid('60'); const eighty = await keep('eighty');
  await start('2028-02-01', 72); await change({ newPrice: '90', newPriceFrom: '2028-03-20' }); await bring(eighty);
  await tab('customers'); await press('Change q@example.com'); await press('Use the record file’s changes');
  assert.match(await text(), /£80\.00 every year/);
  await start('2028-02-01', 60); await change({ newPrice: '72', newPriceFrom: '2028-03-20' });
  await at('2029-02-20'); await change({ price: '90' }); await page.locator('dialog', { hasText: 'The price is £90.00, but there’s also a new price of £72.00' }).waitFor();
  await page.locator('dialog').getByRole('button', { name: 'Cancel' }).click();
  // unclear rows beside a new price that has started, and first questions left open
  const both = (every, email = 'q@example.com', from = '2027-03-20') => `email,plan,start_date,renews_every,price,currency,status,new_price,new_price_from\n${email},Club,${from},${every},72,GBP,active,72,2028-03-01\nz@example.com,Club,2027-03-20,1 year,50,GBP,active,,\n`;
  await start('2028-03-08', 50);
  for (const [n, body] of [['every', both('1 yeer')], ['blank', both('')], ['nostart', both('1 year', 'q@example.com', '')]]) {
    await load(n, body); assert.match(await text(), /Needs you \(1\)[\s\S]*Ready \(1\)/); assert.doesNotMatch(await text(), /couldn’t work this row out/);
  }
  await wipe(); await at('2028-03-07'); await bring(clean); await load('first', both('1 year')); assert.match(await text(), /nobody said what they had paid/);
  await at('2028-03-10'); await load('y72', yearly(72)); assert.match(await text(), /nobody said what they had paid/);
  await change({ lastPrice: '60' }); await reminderSays('2028-03-10', /Amount: £72\.00\s+Previous payment: £60\.00/);
  // an unclear first file asks the same as a clear one
  const full = 'email,plan,start_date,renews_every,price,currency,status,new_price,new_price_from,last_payment\n';
  const line = (o = {}) => { const c = { every: '1 year', price: 72, cur: 'GBP', plan: '72,2028-03-01', last: '', ...o }; return `q@example.com,Club,2027-03-20,${c.every},${c.price},${c.cur},active,${c.plan},${c.last}\n`; };
  await wipe(); await at('2028-04-05'); await bring(clean); await load('ey', full + line({ every: '1 yeer', last: 60 })); await change({ every: '1 year' });
  await page.locator('dialog', { hasText: 'but also that the price was already £72.00 by then' }).waitFor(); await paid('72'); await reminderSays('2029-03-08', /Previous payment: £72\.00/);
  await wipe(); await at('2028-04-05'); await bring(clean); await load('ew', full + line({ price: 80, cur: 'XX' }));
  await at('2028-04-12'); await load('y80', yearly(80)); assert.match(await text(), /nobody said what they had paid/);
  await wipe(); await at('2028-03-07'); await bring(clean); await load('ez', full + line() + line()); assert.match(await text(), /Another row has the same/); const twice = await keep('twice');
  await at('2028-03-10'); await load('y72', yearly(72)); assert.match(await text(), /nobody said what they had paid/);
  await wipe(); await bring(twice); await load('y72', yearly(72)); assert.match(await text(), /nobody said what they had paid/);
  await wipe(); await at('2028-03-07'); await bring(clean); await load('open', full + line()); const open = await keep('open');
  await wipe(); await at('2028-03-10'); await bring(clean); await load('y72', yearly(72)); await bring(open); await tab('customers'); assert.match(await text(), /nobody said what they had paid/);
  // a price typed while the row is unclear, and two different problems in turn
  const asks = async () => { await tab('customers'); assert.match(await text(), /Their payment changed and nobody said what they had paid/); };
  const fresh = async (d) => { await wipe(); await at(d); await bring(clean); };
  const shut = () => page.locator('dialog').getByRole('button', { name: 'Cancel' }).click();
  const at60 = (o) => full + line({ price: 60, plan: ',', ...o });
  await fresh('2028-03-01'); await load('t1', at60({ cur: 'XX' })); await change({ currency: 'GBP', price: '72' }); await paid('60'); await reminderSays('2028-03-08', /Amount: £72\.00\s+Previous payment: £60\.00/);
  await fresh('2028-03-01'); await load('t2', at60({ cur: 'XX' })); await change({ currency: 'GBP' }); await tab('customers'); assert.match(await text(), /Ready \(1\)/, 'only the currency was fixed');
  await fresh('2028-03-01'); await load('t3', at60() + line({ price: 60, plan: ',' })); await tab('customers'); await page.getByRole('button', { name: 'Change q@example.com' }).first().click(); await page.fill('#e-price', '72'); await saveRow();
  await at('2028-03-08'); await load('t4', at60()); await asks();
  const units = (n, p = 10) => `email,plan,start_date,renews_every,price,currency,status,quantity\nq@example.com,Club,2027-03-20,1 year,${p},GBP,active,${n}\n`;
  await fresh('2028-03-01'); await load('t5', units('one', 60)); await change({ quantity: '1', price: '72' }); await shut(); await asks();
  await fresh('2028-03-01'); await load('t6', units(3)); await change({ quantity: '4' }); await answerFor(); await asks();
  await fresh('2028-03-01'); await load('t7', units(3)); await answerFor(); await tab('customers'); assert.match(await text(), /Ready \(1\)/);
  for (const [n, body] of [['u1', full + line({ cur: 'XX' })], ['u2', full + line() + line()]]) {
    await fresh('2028-03-05'); await load(n, body); const saved = await keep(n);
    await at('2028-03-07'); await load('u3', full + line({ every: '1 yeer', plan: ',' })); await at('2028-03-10'); await load('y72', yearly(72)); await asks();
    await fresh('2028-03-07'); await load('u3', full + line({ every: '1 yeer', plan: ',' })); await bring(saved); await at('2028-03-10'); await load('y72', yearly(72)); await asks();
  }
  await fresh('2028-04-05'); await load('u4', full + line({ price: 80, cur: 'XX' })); await at('2028-04-12'); await load('u5', full + line({ price: 80, every: '1 yeer', plan: ',' })); await at('2028-04-19'); await load('y80', yearly(80)); await asks();
  // A dip in the file still counts when the currency was typed by hand long ago
  const dipped = (p) => full + line({ price: p, cur: 'XX', plan: ',' });
  await fresh('2028-02-01'); await load('v1', dipped(60)); await change({ currency: 'GBP' });
  await at('2028-03-25'); await load('v2', dipped(40)); await at('2028-04-10'); await load('v3', dipped(60)); await asks();
  // A coming price typed over a finished one lasts when the file drops the finished one
  await fresh('2028-04-05'); await load('w1', full + line({ last: 60 })); await change({ newPrice: '90', newPriceFrom: '2029-03-01' }); await paid('72');
  await at('2028-08-01'); await load('w2', yearly(72)); await reminderSays('2029-03-08', /Amount: £90\.00\s+Previous payment: £72\.00/);
  // A price typed by mistake and taken back needs no answer
  await start('2028-02-01', 60); await at('2028-04-05'); await change({ price: '72' }); await shut(); await undo(); await tab('customers'); assert.match(await text(), /Ready \(1\)/);
  await start('2028-02-10', 60); await change({ newPrice: '80', newPriceFrom: '2028-03-20' }); await reminderSays('2028-03-10', /Amount: £80\.00/);
  // A notice removed from the record stays removed
  await press('Mark as sent'); await page.locator('dialog').getByRole('button', { name: 'Mark as sent' }).click();
  const marked = await keep('marked'); await page.locator('details.notice summary').first().click(); await press('Remove from the record');
  await tab('record'); await choose('Load a record file', marked); await page.getByText('1 left out, because it was removed').waitFor();
  await tab('record'); assert.match(await text(), /Nothing yet/);

  ok(true, 'all of them came out right');
});
await finish();
