import assert from 'node:assert/strict';
import fs from 'node:fs';
import { existsSync } from 'node:fs';

const localPW = new URL('../../playtime/node_modules/playwright/index.mjs', import.meta.url);
const worktreePW = new URL('../../../playtime/node_modules/playwright/index.mjs', import.meta.url);
const { chromium } = await import(existsSync(localPW) ? localPW : worktreePW);
const base = process.env.HOMEPAGE_URL || 'http://127.0.0.1:8789/';
const out = process.env.HOMEPAGE_QA_OUTPUT || 'output/playwright/privacy-summary-local';
fs.mkdirSync(out, { recursive: true });

const results = [];
for (const [language, width, height] of [['zh', 390, 844], ['en', 1600, 900]]) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 821, hasTouch: width < 821 });
  const page = await context.newPage();
  const errors = [];
  const summaryRequests = [];
  const leadRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('https://www.googletagmanager.com/**', route => route.fulfill({ body: '' }));
  await page.route('https://ai-customer-service.timux.site/api/widget/lead-summary', async route => {
    summaryRequests.push(route.request().postDataJSON());
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ success: true, summary: language === 'en'
        ? 'Current workflow: Manual handoffs\nMain friction: Information is scattered\nWhat to validate first: Intake and owner assignment'
        : '目前流程：人工交接\n主要卡點：資訊分散\n建議先驗證：需求分類與負責人指派' }),
    });
  });
  await page.route('https://ai-customer-service.timux.site/api/widget/lead', async route => {
    leadRequests.push(route.request().postDataJSON());
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, submissionId: 'TMX-20261112-QATEST01' }),
    });
  });

  const path = language === 'en' ? 'en/' : '';
  await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.classList.contains('full-scripts-ready'));
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await page.locator('#leadEmail').fill('qa@example.com');
  await page.locator('#leadName').fill('QA Name');
  await page.locator('#leadPhone').fill('0912345678');
  await page.locator('#workflow').fill(language === 'en' ? 'Manual handoffs' : '客服人工交接');
  await page.locator('#context').fill(language === 'en' ? 'Information is scattered.' : '需求資訊分散在不同訊息。');
  await page.evaluate(() => {
    window.__qaEvents = [];
    window.timuxTrack = (event, params) => window.__qaEvents.push({ event, params });
    window.timuxGetAdvisorHistory = () => [{ role: 'user', content: 'We want clearer ownership.' }];
  });
  await page.locator('#generateLeadSummary').click();
  await page.waitForFunction(() => !document.querySelector('#leadSummaryField').hidden);
  assert.equal(summaryRequests.length, 1);
  assert.equal('email' in summaryRequests[0], false);
  assert.equal('name' in summaryRequests[0], false);
  assert.equal('phone' in summaryRequests[0], false);
  assert.equal(summaryRequests[0].messages.length, 1);
  await page.locator('#leadSummary').fill((await page.locator('#leadSummary').inputValue()) + '\n' + (language === 'en' ? 'Edited by visitor.' : '已由訪客確認。'));
  const privacyHref = await page.locator('.form-note a').getAttribute('href');
  assert.equal(privacyHref, language === 'en' ? '/en/privacy/' : '/privacy/');
  await page.screenshot({ path: `${out}/${language}-${width}-form.png`, fullPage: false });
  await page.locator('#contactDraft > button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#leadResult').hidden);
  assert.equal(leadRequests.length, 1);
  assert.match(leadRequests[0].summary, language === 'en' ? /Edited by visitor/ : /訪客確認/);
  const events = await page.evaluate(() => window.__qaEvents);
  assert(events.some(item => item.event === 'lead_summary_generated'));
  assert(events.some(item => item.event === 'lead_summary_edited'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.deepEqual(errors, []);
  results.push({ language, width, summaryRequest: true, leadSummaryPersisted: true, privacyLink: privacyHref, events: events.map(item => item.event) });
  await browser.close();
}

for (const [path, language] of [['privacy/', 'zh'], ['en/privacy/', 'en']]) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL(path, base).href, { waitUntil: 'load' });
  assert.equal(await page.locator('h1').count(), 1);
  assert.match(await page.locator('main').innerText(), language === 'en' ? /12 months after the last contact/ : /最後聯繫後 12 個月/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.screenshot({ path: `${out}/${language}-privacy-1600x900.png`, fullPage: false });
  assert.deepEqual(errors, []);
  results.push({ language, privacyPage: true });
  await browser.close();
}

fs.writeFileSync(`${out}/results.json`, JSON.stringify({ base, checkedAt: new Date().toISOString(), results }, null, 2));
console.log(JSON.stringify({ ok: true, results }));
