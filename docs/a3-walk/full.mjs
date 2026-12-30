// Run only from a local Vite server. The fixture replaces localStorage before importing App.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : 'playwright');
const base = process.env.ANCHAO_URL || 'http://127.0.0.1:5177';
const url = new URL('/docs/a3-walk/full.html', base);
assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
const out = resolve(process.env.ANCHAO_OUTPUT || tmpdir());
await mkdir(out, { recursive: true });
const dir = await mkdtemp(join(out, 'anchao-full-'));
console.log(dir);
const log = async line => {
  console.log(line);
  await appendFile(join(dir, 'run.log'), new Date().toISOString() + ' ' + line + '\n');
};
const browser = await chromium.launch({ executablePath: process.env.ANCHAO_BROWSER });
const page = await browser.newPage({
  viewport: { width: Number(process.env.ANCHAO_WIDTH || 1280), height: Number(process.env.ANCHAO_HEIGHT || 720) },
  reducedMotion: process.env.ANCHAO_REDUCE ? 'reduce' : 'no-preference',
});
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const q = selector => page.locator(selector);
const press = key => page.keyboard.press(key);
const snapshot = () => page.evaluate(() => localStorage.getItem('anchao.save.v1'));
const progress = async () => JSON.parse(await snapshot()).modules.act3;
const shot = async name => {
  if (name !== 'failure') {
    await page.waitForFunction(() => [...document.querySelectorAll('.walk-back, .investigation-detail img')]
      .every(img => img.complete && img.naturalWidth > 0));
    await q('.walk-back, .investigation-detail img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  }
  await page.waitForTimeout(350);
  await page.screenshot({path: join(dir, name + '.png')});
};
const room = id => q('[data-walk-room="' + id + '"]').first().waitFor();
const evidence = q('[data-evidence]');
const close = async () => {
  await press('Escape');
  await q('.investigation-detail').waitFor({state: 'hidden'});
};
async function enter() {
  await page.goto(url.href);
  await q('html[data-ux-casepath-storage-isolation=memory]').waitFor({state:'attached'});
  const curtain = q('[data-story-transition="TRANSITION_A3_T00"] button');
  await curtain.waitFor();
  if (await curtain.isVisible()) await curtain.click();
  await curtain.waitFor({state:'hidden'});
}
async function restore(id) {
  const save = await snapshot();
  const before = JSON.parse(save).modules.act3;
  await page.evaluate(value => sessionStorage.setItem('walkReplay', value), save);
  await page.reload();
  await room(id);
  assert.deepEqual((await progress()).inspectedClueIds, before.inspectedClueIds);
  await page.getByRole('button', {name:'返回桌面',exact:true}).click();
  await page.getByText(/回到现场，继续调查/).first().click();
  await room(id);
  assert.deepEqual((await progress()).inspectedClueIds, before.inspectedClueIds);
  await log('reload + desktop ' + id);
}
async function journal(id) {
  const before = await progress();
  await page.getByRole('button', {name:/现场记录/}).first().click();
  await q('[data-record="' + id + '"]').click();
  await q('[data-evidence="' + id + '"]').waitFor();
  await press('Escape');
  await q('.walk-notes').waitFor();
  await shot('journal');
  await close();
  assert.deepEqual(await progress(), before);
}
async function actionAt(id, action, hotspot = 0) {
  await room(id);
  const stage = (await progress()).stage;
  // Read authored coordinates only. Movement and investigation go through real inputs.
  const spot = await page.evaluate(async ({id, stage, action, hotspot}) => {
    const { locations } = await import('/src/scenes/act3/walk/locations/index.ts');
    const { spots } = await import('/src/scenes/act3/walk/rooms.ts');
    const found = JSON.parse(localStorage.getItem('anchao.save.v1')).modules.act3.inspectedClueIds;
    const choices = locations.find(place => place.id === id)?.spots ?? spots(id, stage, found, true);
    return choices.find(s => s.action === action && (s.hotspot ?? 0) === hotspot);
  }, {id, stage, action, hotspot});
  assert(spot, [id,action,hotspot].join(' '));
  await log(stage + '/' + id + ' ' + spot.label);
  const button = q('[data-walk-action="' + action + '"]').first();
  if (['ride','temple','altar'].includes(id)) return button.click();
  await page.waitForTimeout(340);
  const world = q('.walk-world');
  const rect = await world.boundingBox();
  await page.mouse.click(rect.x + rect.width * spot.x / 1000, rect.y + rect.height * spot.y / 1000);
  await page.waitForTimeout(120);
  if (stage !== 'T07' || ![6,7].includes(action)) await q('.walk-destination').waitFor({state:'hidden'});
  if (spot.low || (stage === 'T07' && action === 5)) {
    await q('[data-walk-action]').first().waitFor();
    await press('c');
  }
  await button.waitFor();
  if (stage === 'T01' && action === 6) assert.equal(await button.getAttribute('data-hotspot'), String(hotspot));
  if (typeof action === 'number' && action % 2) await press('e');
  else await button.click();
}
async function inspect(id, n, hotspot) {
  await actionAt(id, n, hotspot);
  await evidence.waitFor();
  const key = await evidence.getAttribute('data-evidence');
  const stage = (await progress()).stage;
  const expected = await page.evaluate(async ({stage,n,hotspot}) => {
    const { act3StageDoc } = await import('/src/data/act3Data.ts');
    const lens = act3StageDoc(stage).lenses.find(l => Number(l.id.slice(-3)) === n);
    return lens.hotspots[hotspot ?? 0]?.clueId ?? lens.id;
  }, {stage,n,hotspot});
  assert.equal(key, expected);
  if (key === 'CLUE_A3_T00_CABLE' || key === 'CLUE_A3_T00_CABLE_BREAK') {
    const detail = evidence.locator('img');
    await detail.waitFor();
    await shot(key === 'CLUE_A3_T00_CABLE' ? 'cable' : 'cable-break');
    assert.equal(await q('.investigation-detail .walk-actor').count(), 0);
    assert(await detail.evaluate(img => {
      const box = img.getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === img;
    }), '电缆近景被遮挡');
  }
  if (key.endsWith('SIGN_REVEALED')) {
    assert.equal(await evidence.locator('figure').count(), 2);
    await shot('gate-comparison');
  }
  if (key.endsWith('BLACKBOARD')) {
    assert.doesNotMatch(await evidence.innerText(), /双 S/);
    await q('.walk-evidence button').filter({hasText:'仔细看划痕'}).click();
    await q('[data-evidence=CLUE_A3_T02_SS_SCRATCH]').waitFor();
    await shot('scratch');
  }
  if (key.endsWith('VVAKE_PAPER')) {
    assert.equal(await q('[data-compare]').count(), 0);
    await shot('first-paper');
  }
  if (key.endsWith('13ACK_PAPER')) {
    await q('[data-compare=words]').click();
    await q('[data-comparison=words]').waitFor();
    assert.match(await q('[data-comparison=words]').innerText(), /VVaKe[\s\S]*13aCK/);
    await shot('words');
    await press('Escape');
    await evidence.waitFor();
  }
  if (key.endsWith('TEMPLE_COMPARE')) {
    await shot('temple-comparison');
    for (const source of ['IMG_A1_I_003','IMG_A3_T06_007']) {
      await q('[data-zoom="' + source + '"]').click();
      await q('.we-zoom img').waitFor();
      await shot(source);
      await press('Escape');
      await evidence.waitFor();
    }
  }
  if (key.endsWith('XIAOYUE_MEMORY')) {
    assert(!(await progress()).inspectedClueIds.includes(key));
    await shot('memory');
  }
  if (key.endsWith('FIRST_PAGE')) await shot('notebook');
  await close();
  if (key.startsWith('CLUE_')) {
    await page.waitForFunction(key => JSON.parse(localStorage.getItem('anchao.save.v1')).modules.act3.inspectedClueIds.includes(key), key);
  }
}
async function route(id, ...steps) {
  await room(id);
  if (id === 'temple' || id === 'altar') {
    await q('.walk-world[data-still=true]').waitFor();
    await q('[data-walk-action]').first().waitFor();
    assert.equal(await q('.walk-actor').count(), 0);
  }
  if (id === 'trail') {
    await q('.walk-actor').first().waitFor();
    assert.equal(await q('.walk-actor').count(), 2);
    assert.equal(await q('.walk-world[data-still=true]').count(), 0);
  }
  await shot(id);
  for (const step of steps) {
    if (typeof step === 'string') await actionAt(id, step);
    else if (Array.isArray(step)) await inspect(id, ...step);
    else await inspect(id, step);
  }
}
try {
  await page.addInitScript(() => { window.walkSnapshot = sessionStorage.getItem('walkReplay'); });
  await enter();
  await route('ride',1,2,'trail');
  await route('trail',3,4,5,'shelter');
  await route('shelter',6,7,'temple');
  await route('temple',8,'gully');
  await route('gully',9,10,11,'wall');
  await route('wall',12,'exit');
  await route('gate',1,2,3,4,'yard');
  await route('yard',5,[6,0],[6,1],'exit');
  await route('hall',1,2,'corner');
  await route('corner',6,'exit');
  await page.waitForTimeout(500);
  assert.equal((await progress()).stage,'T02');
  await shot('blocked');
  await actionAt('corner','hall');
  await actionAt('hall','classroom');
  await route('classroom',3);
  await restore('classroom');
  await journal('CLUE_A3_T02_BLACKBOARD');
  await inspect('classroom',5);
  await actionAt('classroom','hall');
  await actionAt('hall','corner');
  await actionAt('corner','exit');
  await route('cells',1,0,2,3,4,'descent');
  await route('descent',5,6,'exit');
  await route('basement',1,'archive');
  await route('archive',2,3,4,5,'basement');
  await inspect('basement',6);
  await actionAt('basement','exit');
  await route('studio',1,2,3,4,5,'passage');
  await route('passage',6,'exit');
  await route('kitchen',1,2,3,4,5,'altar');
  await route('altar',6,7,'kitchen');
  await actionAt('kitchen','ascent');
  await route('ascent',8,'exit');
  await room('hall');
  await shot('return');
  await inspect('hall',1);
  await actionAt('hall','corner');
  for (const n of [2,3,4,5,6]) await inspect('corner',n);
  await restore('corner');
  await inspect('corner',7);
  await inspect('corner',8);
  await actionAt('corner','exit');
  await page.getByRole('button',{name:/翻开笔记，继续调查/}).first().click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('anchao.save.v1')).modules.act4.stage==='T01');
  const final = JSON.parse(await snapshot());
  assert.equal(final.modules.act4.stage, 'T01');
  const clues = new Set(final.modules.act3.inspectedClueIds);
  assert.equal(clues.size, 59);
  await log('59 distinct observations, Act 4 T01');
  await shot('act4');
  await page.setViewportSize({width: 820, height: 700});
  await page.goto(url.href);
  await q('.act3-investigation__lens[data-act3-stage=T07]').waitFor();
  assert.equal(await q('[data-walk-room]').count(),0);
  await shot('narrow-replay');
  assert.deepEqual(errors,[]);
  await log('PASS');
} catch(error) {
  await log(String(error) + '\n' + errors.join('\n'));
  await shot('failure').catch(() => {});
  throw error;
} finally {
  await browser.close();
}
