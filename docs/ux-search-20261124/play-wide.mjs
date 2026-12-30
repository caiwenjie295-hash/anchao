// Start Vite first. Use a local Playwright installation or set ANCHAO_PLAYWRIGHT_PATH to its entry file.
// ANCHAO_PREVIEW_URL sets the dev server origin. ANCHAO_BROWSER optionally selects Chrome or Edge.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const { ANCHAO_PLAYWRIGHT_PATH, ANCHAO_BROWSER, ANCHAO_PREVIEW_URL } = process.env;
const { chromium } = await import(ANCHAO_PLAYWRIGHT_PATH ? pathToFileURL(ANCHAO_PLAYWRIGHT_PATH).href : 'playwright');
const origin = ANCHAO_PREVIEW_URL || 'http://127.0.0.1:5480';
const browser = await chromium.launch({ executablePath: ANCHAO_BROWSER });
const preview = '/docs/ux-search-20261124/preview.html?stage=';
const saved = '/docs/ux-designeer-20261110/fixture.html?mode=';

async function visit(width, height, path, run, reduce = false) {
  const page = await browser.newPage({
    viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference',
    colorScheme: reduce ? 'dark' : 'light',
  });
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  try {
    await page.goto(new URL(path, origin).href);
    await run(page);
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, path, reduce ? 'reduced motion' : 'standard motion');
  } finally {
    await page.close();
  }
}

async function checkLayout(page) {
  const panels = '.browser-app, .browser-content, .browser-qiming-workspace, .qiming-notes, .t07-site, .t07-desk, .t07-compare';
  const clipped = await page.locator(panels).evaluateAll(nodes => nodes
    .filter(node => node.clientWidth && node.scrollWidth - node.clientWidth > 2)
    .map(node => node.className));
  assert.deepEqual(clipped, [], 'horizontal overflow');
}

async function expectFocus(page, selector) {
  await page.waitForFunction(css => document.activeElement?.matches(css), selector);
}

async function fromSchool(page) {
  for (const selector of [
    '[data-school-action="continue"]', '[data-paper="ranks"]', '[data-quote="leave"]',
    '[data-action-id="A2_T05_CONFIRM_TIMELINE"]', '[data-school-topic="students"]', '[data-action-id="A2_T05_TO_QIMING"]',
  ]) await page.locator(selector).click();
  await expectFocus(page, '#browser-search');
  assert.equal(await page.locator('#browser-search').inputValue(), '启明 经历');
  assert.equal(await page.locator('.chacha-search__drop').count(), 0);
  await page.keyboard.press('Enter');
  await page.locator('.browser-results').waitFor();
}

async function research(page, restore) {
  const button = name => page.getByRole('button', { name });
  const action = name => page.locator(`[data-case-action="${name}"]:visible`);
  const note = '.qiming-notes .school-journey__original-open';
  await page.locator(note).click();
  await page.keyboard.press('Escape');
  await expectFocus(page, note);
  if (restore) {
    await button('还原 浏览器').click();
    await button('最大化 浏览器').click();
    await button('最小化 浏览器').click();
    await page.locator('.qiming-notes__resume').click();
  }
  await button('打开共用宣传案例').click();
  await button('搜索钟子月的后续').click();
  await page.locator('.chacha-result__read:visible').first().waitFor();
  const query = page.locator('#browser-search');
  await query.fill('启明 投诉');
  await query.press('Enter');
  await page.locator('[href="#record-PAGE_A2_T06_006"]').click();
  await button('继续查钟子月的后续').click();
  await page.locator('[href="#record-PAGE_A2_T06_009"]').click();
  const compare = button('对照钟子月的两份材料');
  await compare.click();
  await checkLayout(page);
  const tops = await page.locator('.browser-case-review__source-card').evaluateAll(cards =>
    cards.map(card => card.getBoundingClientRect().top));
  assert.equal(tops.length, 2);
  assert.equal(tops[0], tops[1], 'clippings should be side by side');
  await action('overclaim').click();
  await page.waitForFunction(() => {
    const item = document.querySelector('.browser-case-review__feedback');
    return item && item.getBoundingClientRect().bottom <= item.closest('.browser-qiming-workspace').getBoundingClientRect().bottom + 1;
  });
  if (restore) {
    await page.locator('.browser-new-tab').click();
    await expectFocus(page, '#browser-search');
    await page.keyboard.insertText('启明 黄子山');
    const tabs = page.locator('.browser-tab__select');
    await tabs.first().click();
    await page.locator('[data-qiming-view="review"][data-qiming-person="zhong"]').waitFor();
    await tabs.last().click();
    assert.equal(await query.inputValue(), '启明 黄子山');
    await tabs.first().click();
    await page.locator('.browser-tab__close').last().click();
    await expectFocus(page, '.browser-tab__select[aria-current="page"]');
    assert.match(await tabs.first().innerText(), /钟子月/);
  }
  await page.keyboard.press('Escape');
  await expectFocus(page, '.qiming-source h1');
  await compare.click();
  await button('后退').click();
  await expectFocus(page, '.qiming-source h1');
  await compare.click();
  await action('record').click();
  await action('next-person').click();
  await page.locator('[href="#record-PAGE_A2_T06_008"]').click();
  await button('对照黄子山的两份材料').click();
  await action('record').click();
  await expectFocus(page, '[data-case-action="continue"]');
  assert.equal(await page.locator('.qiming-notes h2 small').innerText(), '2 / 2');
  await action('continue').click();
}

async function archive(page, useText) {
  const click = selector => page.locator(selector).click();
  const mark = '.t07-finale__photo-confirm';
  if (useText) await click(mark);
  await click('.t07-finale__video-open');
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  const seek = page.locator('.t07-finale__seek');
  const capture = async ms => {
    await seek.fill(String(ms));
    await page.waitForFunction(time => {
      const video = document.querySelector('video');
      return !video.seeking && Math.abs(video.currentTime * 1000 - time) < 100 && !document.querySelector('.t07-finale__capture').disabled;
    }, ms);
    await seek.press('s');
    await page.locator('.t07-finale__filmstrip-select[aria-pressed="true"]').waitFor();
  };
  const compare = '[data-action-id="A2_T07_COMPARE_CAPTURE"]';
  if (!useText) {
    await capture(5100);
    await click(compare);
    await click('.t07-compare__back');
  }
  await capture(9000);
  await page.waitForFunction(() => {
    const line = document.querySelector('.t07-player__lines [aria-current="true"]');
    const row = line.getBoundingClientRect();
    const box = line.parentElement.getBoundingClientRect();
    return row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
  });
  await checkLayout(page);
  const zoom = '.t07-finale__screenshot-zoom';
  await click(zoom);
  await page.keyboard.press('Escape');
  await expectFocus(page, zoom);
  await click(compare);
  const text = '.t07-compare__text-button';
  await click(text);
  await page.keyboard.press('Escape');
  await expectFocus(page, text);
  await checkLayout(page);
  if (useText) {
    await click(text);
    await page.locator('[data-feature="square-opening"]').press('Enter');
  } else {
    for (const [side, x, y] of [['video', 0.445, 0.35], ['exterior', 0.334, 0.382]]) {
      const plane = page.locator(`[data-side="${side}"] .photo-viewport__plane`);
      await plane.waitFor();
      const box = await plane.boundingBox();
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    }
  }
  await page.locator('.t07-site').waitFor();
  if (!useText) await click(mark);
  await checkLayout(page);
  await click('[data-action-id="A2_T07_CURRENT_TRIP_CONVERSATION"]');
  await click('[data-action-id="A2_T07_CURRENT_PLAN_TRIP"]');
  await expectFocus(page, '.t07-finale__ending-continue');
}

try {
  await visit(960, 630, saved + 'school&at=notes', async page => {
    await fromSchool(page);
    await research(page, false);
    await archive(page, true);
  });
  await visit(1280, 720, preview + 'qiming', async page => {
    await research(page, true);
    await archive(page, false);
  });
  await visit(1440, 900, saved + 'qiming-legacy', async page => {
    await page.locator('[data-case-action="continue"]').click();
    await archive(page, true);
  }, true);
  await visit(1920, 1080, saved + 'qiming-zhong', async page => {
    await page.locator('.qiming-notes [data-step="t06-zhong"][data-complete="true"]').waitFor();
    await page.locator('[data-case-action="open-followup"]').click();
    await page.locator('[href="#record-PAGE_A2_T06_008"]').click();
    await page.getByRole('button', { name: '对照黄子山的两份材料' }).click();
    await page.locator('[data-case-action="record"]').click();
    await page.locator('[data-case-action="continue"]').click();
    await page.locator('.t07-site').waitFor();
    await checkLayout(page);
  });
} finally {
  await browser.close();
}
