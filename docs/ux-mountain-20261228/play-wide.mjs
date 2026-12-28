// Run against Vite. The isolated fixture installs memory storage before loading App.
// Use ANCHAO_BROWSER for a system Chrome and ANCHAO_PLAYWRIGHT_PATH for a local Playwright entry.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { mkdir, readFile } from 'node:fs/promises';

const { ANCHAO_PLAYWRIGHT_PATH, ANCHAO_BROWSER, ANCHAO_PREVIEW_URL, ANCHAO_SCREENSHOTS } = process.env;
const { chromium } = await import(ANCHAO_PLAYWRIGHT_PATH ? pathToFileURL(ANCHAO_PLAYWRIGHT_PATH).href : 'playwright');
const origin = ANCHAO_PREVIEW_URL ?? 'http://127.0.0.1:5482';
const documents = await Promise.all(Array.from({ length: 8 }, async (_, i) => {
  const file = new URL('../../data/act3_t0' + i + '.json', import.meta.url);
  return JSON.parse(await readFile(file, 'utf8'));
}));
const browser = await chromium.launch({ executablePath: ANCHAO_BROWSER });
const scene = '.field-cinema';
const dialog = '.investigation-detail';
const close = '.investigation-detail__header button';
const forward = '.field-action--forward button[data-action-id]';
const routes = '.field-routes > summary';
const record = '.act3-investigation__field-record > summary';
const byAction = id => '[data-action-id="' + id + '"]';
const byClue = id => '[data-clue-id="' + id + '"]';

async function run(width, height, reduce, full, direct = false) {
  const page = await browser.newPage({
    viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference',
    colorScheme: reduce ? 'dark' : 'light',
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const q = selector => page.locator(selector);
  const wait = selector => q(selector).waitFor({ state: 'visible' });
  const focused = selector => page.waitForFunction(sel => document.activeElement?.matches(sel), selector);
  const escape = () => page.keyboard.press('Escape');
  const action = id => q(byAction(id)).click();
  const shot = async name => {
    if (!ANCHAO_SCREENSHOTS) return;
    await mkdir(ANCHAO_SCREENSHOTS, { recursive: true });
    await page.waitForTimeout(370);
    await page.screenshot({ path: ANCHAO_SCREENSHOTS + '/' + width + '-' + name + '.jpg', quality: 90 });
  };
  const enter = async () => {
    await page.goto(new URL('/docs/ux-designeer-20261110/fixture.html?mode=finale', origin).href);
    await action('A2_T07_CURRENT_TRIP_CONVERSATION');
    await action('A2_T07_CURRENT_PLAN_TRIP');
    const curtain = '[data-story-transition="TRANSITION_A3_T00"] button';
    await wait(curtain);
    await shot('intro');
    await q(curtain).click();
    await wait(byClue('CLUE_A3_T00_DEPART'));
    await wait(scene + ' .chapter-navigation__trigger');
    await shot('road');
  };
  const assertFits = async selector => {
    const clip = await q(selector).evaluate(element => {
      const box = element.getBoundingClientRect();
      return Math.max(-box.left, -box.top, box.right - innerWidth, box.bottom - innerHeight,
        element.scrollWidth - element.clientWidth, element.scrollHeight - element.clientHeight);
    });
    assert.ok(clip < 2, selector + ' clipped by ' + clip + ' px');
  };
  const ensureMarker = async clue => {
    const selector = byClue(clue);
    await wait(selector);
    // The plane is resized after the image decodes. Check the reticle's actual
    // center rather than Playwright's first clickable point in the hit region.
    await page.waitForFunction(sel => {
      const target = document.querySelector(sel);
      const marker = target.getBoundingClientRect();
      const photo = document.querySelector('.field-cinema .photo-viewport__plane').getBoundingClientRect();
      const caption = document.querySelector('.field-cinema .act3-investigation__scene-caption').getBoundingClientRect();
      const x = marker.x + marker.width / 2;
      const y = marker.y + marker.height / 2;
      const px = parseFloat(target.style.getPropertyValue('--marker-x')) / 100;
      const py = parseFloat(target.style.getPropertyValue('--marker-y')) / 100;
      return Math.abs(x - photo.x - px * photo.width) < 1 && Math.abs(y - photo.y - py * photo.height) < 1
        && target.contains(document.elementFromPoint(x, y)) && y < caption.top - 12;
    }, selector);
  };
  const closeAndCheck = async (selector, method = 'escape') => {
    await focused(close);
    await assertFits(dialog);
    await page.keyboard.press('Tab');
    await focused(close);
    if (method === 'shade') await page.mouse.click(9, 9);
    else if (method === 'button') await q(close).click();
    else await escape();
    await q(dialog).waitFor({ state: 'hidden' });
    await focused(selector);
  };
  const testTools = async () => {
    const first = byClue('CLUE_A3_T00_DEPART');
    const controls = scene + ' .photo-viewport__controls';
    await q(controls + ' [aria-label^="放大"]').click();
    assert.equal(await q(controls + ' span').innerText(), '125%');
    await q(controls).getByText('复位').click();
    assert.equal(await q(controls + ' span').innerText(), '100%');
    const toggle = q(controls + ' .photo-viewport__full-image');
    if (await toggle.isVisible()) {
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      await ensureMarker('CLUE_A3_T00_DEPART');
      await toggle.click();
    }
    const description = '.act3-investigation__narration > summary';
    await q(description).click();
    await wait('.act3-investigation__narration-panel');
    await q(record).click();
    assert.equal(await q('.act3-investigation__narration-panel').isVisible(), false);
    await q('.field-notes__locate').click();
    await focused(first);
    assert.equal(await q(dialog).count(), 0);
    assert.equal(await q('.field-notes__count').innerText(), '0 / 1');
    await page.keyboard.press('Enter');
    await wait(dialog);
    await shot('detail');
    await closeAndCheck(first);
    assert.equal(await q('.field-notes__count').innerText(), '1 / 1');
    await q(routes).click();
    await action('A3_T00_LEAVE_AND_CONTINUE');
    await wait('.field-reason');
    assert.doesNotMatch(await q('.field-reason').innerText(), /电缆|排水沟/);
    await escape();
    assert.equal(await q('.field-reason').count(), 0);
    await escape();
    await focused(routes);
    await q('.investigation-shell__exit').click();
    const resume = '.desktop-task-card--field .desktop-task-card__resume';
    await wait(resume);
    await shot('desktop');
    if (width === 1280) {
      await q('.desktop-task-card__progress').click();
      await q('.investigation-progress__open-app').click();
    } else await q(resume).click();
    await wait(first + '.photo-viewport__marker--active');
  };
  const inspect = async (lens, clue) => {
    const point = byClue(clue);
    await ensureMarker(clue);
    if (clue === 'CLUE_A3_T00_DEPART') return; // Already inspected using Enter.
    const oneWay = ['CLUE_A3_T02_BLACKBOARD', 'CLUE_A3_T02_SLOGAN_SPEAKER'].includes(clue);
    const paperEdge = clue === 'CLUE_A3_T04_PAPER_EDGE';
    if (oneWay || paperEdge) {
      const route = lens.routes.find(edge => edge.kind === 'move');
      await q(routes).click();
      assert.equal(await q(byAction(route.actionId)).getAttribute('data-action-state'), 'blocked');
      await action(route.actionId);
      await wait('.field-reason');
      assert.equal(await q(point + '.photo-viewport__marker--active').count(), 0);
      if (oneWay) assert.match(await q('.field-reason').innerText(), /原路返回/);
      await q('.field-reason button').click();
    } else if (clue === 'CLUE_A3_T07_NOTEBOOK_PICKUP') {
      await action('A3_OBSERVE_' + clue);
    } else {
      await q(point).click();
    }
    await wait(dialog);
    await q(dialog + ' img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())));
    assert.equal(await q(scene + ' .investigation-shell__operations[inert]').count(), 1);
    if (clue.endsWith('SIGN_REVEALED')) {
      assert.equal(await q(dialog + ' img').count(), 2);
      await shot('gate');
    }
    if (clue.endsWith('_PAPER')) {
      assert.equal(await q('.act3-investigation__paper-transcript li').count(), 6);
      await shot(clue.slice(8, 11) + '-paper');
    }
    await closeAndCheck(point, oneWay ? 'button' : paperEdge ? 'shade' : 'escape');
    await wait(point + '.photo-viewport__marker--active');
  };
  let photos = 0;
  let clues = 0;
  let location = 'departure';
  try {
    await enter();
    if (direct) {
      // Walk with the primary control alone. An all-clues playthrough would
      // miss a mandatory observation that was accidentally moved off this path.
      const actions = new Set();
      for (;;) {
        await wait(forward);
        const button = q(forward);
        const actionId = await button.getAttribute('data-action-id');
        assert.ok(actionId && !actions.has(actionId), 'Primary route stalled at ' + actionId);
        actions.add(actionId);
        assert.equal(await button.getAttribute('data-action-state'), 'ready');
        const kind = await button.getAttribute('data-action-kind');
        await q(scene + ' [data-clue-id]').first().waitFor();
        if (kind === 'observe') {
          await button.click();
          await wait(dialog);
          await escape();
          await q(dialog).waitFor({ state: 'hidden' });
          clues++;
        } else {
          await button.click();
          if (kind === 'memory') break;
          photos++;
        }
      }
      await page.getByRole('button', { name: '翻开小 A 的笔记' }).waitFor();
      assert.deepEqual([photos, clues], [58, 21]);
      assert.deepEqual(errors, []);
      console.log('PASS direct', width, height, photos, 'photos', clues, 'observations');
      return;
    }
    await testTools();
    for (const doc of documents) {
      for (const lens of doc.lenses) {
        if (lens.id.endsWith('_000')) continue;
        location = lens.id;
        const here = scene + ' [data-act3-stage="' + doc.stage + '"][data-asset-id="' + lens.assetId + '"]';
        await wait(here);
        if (location === 'LENS_A3_T03_001') {
          await action('A3_ROUTE_T03_001_000');
          await wait(scene + ' [data-act3-stage="T03"][data-asset-id="IMG_A3_T02_006"]');
          await action('A3_ROUTE_T03_000_001');
          await wait(here);
          photos++;
        }
        if (location === 'LENS_A3_T00_006') {
          assert.equal(await q('.field-action--back button').getAttribute('data-action-id'), 'A3_ROUTE_T00_006_005');
          await q(routes).click();
          assert.equal(await q(byAction('A3_ROUTE_T00_006_003')).isVisible(), true);
          await escape();
        }
        if (location === 'LENS_A3_T06_008') {
          await q('.act3-investigation__comparison-record > summary').click();
          const zoom = q('.act3-investigation__temple-compare button');
          assert.equal(await zoom.count(), 2);
          await shot('compare');
          for (const button of await zoom.all()) {
            await button.click();
            await wait('.act3-investigation__comparison-zoom');
            await escape();
            await q(dialog).waitFor({ state: 'hidden' });
            assert.ok(await button.evaluate(el => el === document.activeElement));
          }
          await q('.act3-investigation__exterior-photo > summary').click();
          await wait('.act3-investigation__exterior-photo img');
          await escape();
          await wait('.act3-investigation__scene-caption');
          assert.equal(await q('.field-notes__count').innerText(), '0 / 1');
        }
        await assertFits('.field-trail');
        await assertFits('.act3-investigation__scene-caption');
        if (['LENS_A3_T04_001', 'LENS_A3_T05_004', 'LENS_A3_T07_008'].includes(location)) await shot(location.slice(8));
        if (location === 'LENS_A3_T05_005') assert.equal(await q('.act3-investigation__paper-compare').count(), 0);
        for (const item of lens.hotspots) {
          await inspect(lens, item.clueId);
          clues++;
        }
        photos++;
        if (location === 'LENS_A3_T05_005') {
          await q('.act3-investigation__paper-compare > summary').click();
          await wait('.act3-investigation__paper-compare-content');
          await shot('words');
          await escape();
        }
        const move = lens.routes.find(edge => edge.kind === 'move');
        const expected = move?.actionId ?? (doc.stage === 'T07' ? 'A3_T07_LEAVE_SITE' : 'A3_' + doc.stage + '_LEAVE_AND_CONTINUE');
        assert.equal(await q(forward).getAttribute('data-action-id'), expected);
        assert.equal(await q(forward).getAttribute('data-action-state'), 'ready');
        await action(expected);
      }
      if (!full && doc.stage === 'T01') break;
    }
    if (full) {
      await wait('.act3-investigation__departure-note');
      if (width === 960) {
        await q('.investigation-shell__exit').click();
        await q('.desktop-task-card--field').getByRole('button', { name: /翻开笔记/ }).click();
      } else await action('A3_T07_OPEN_NOTEBOOK');
      await page.getByRole('button', { name: '翻开小 A 的笔记' }).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, reduce ? 'reduced' : 'normal', photos, 'photos', clues, 'observations');
  } catch (error) {
    console.error('FAIL', width, height, location, errors);
    await shot('failure');
    throw error;
  } finally {
    await page.close();
  }
}

async function checkImageRecovery() {
  const page = await browser.newPage({ viewport: { width: 960, height: 630 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let interrupt = true;
  try {
    // Block the full, substitute and original photos, then the separate detail.
    await page.route(/A3_(T04_001|DETAIL_T04_SIGN)/, route =>
      interrupt && route.request().resourceType() === 'image' ? route.abort() : route.continue());
    await page.goto(new URL('/docs/ux-designeer-20261110/fixture.html?mode=a3-t04', origin).href);
    const retry = page.locator('.photo-viewport__retry');
    const textEntry = page.locator('.photo-viewport__fallback button:not(.photo-viewport__retry)');
    await retry.waitFor();
    await page.locator(record).click();
    await page.locator('.field-notes__locate').click();
    assert.ok(await textEntry.evaluate(el => el === document.activeElement));
    assert.equal(await page.locator('.field-notes__count').innerText(), '0 / 1');
    await textEntry.click();
    const detailRetry = page.locator('.scene-clue-focus__image-fallback button');
    await detailRetry.waitFor();
    assert.match(await page.locator(dialog).innerText(), /值班表/);
    interrupt = false;
    await detailRetry.click();
    await page.locator(dialog + ' img').evaluate(img => img.decode());
    assert.ok(await page.locator(close).evaluate(el => el === document.activeElement));
    await page.keyboard.press('Escape');
    await page.locator(dialog).waitFor({ state: 'hidden' });
    await retry.click();
    await page.locator(byClue('CLUE_A3_T04_SIGN') + '.photo-viewport__marker--active').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS photo and detail recovery via keyboard and text alternatives');
  } finally {
    await page.close();
  }
}

try {
  if (process.argv.includes('--direct')) {
    await run(1440, 900, false, true, true);
  } else {
    await checkImageRecovery();
    await run(960, 630, true, true);
    await run(1280, 720, false, true);
    await run(1440, 900, false, false);
    await run(1920, 810, true, true);
  }
} finally {
  await browser.close();
}
