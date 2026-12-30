import assert from 'node:assert/strict';
import { mkdtemp, mkdir, appendFile, writeFile, readFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, relative, sep, isAbsolute } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const env = process.env;
const { chromium } = await import(env.PLAYWRIGHT_PATH ? pathToFileURL(env.PLAYWRIGHT_PATH).href : 'playwright');
const url = new URL('/docs/a4-cinema/index.html', env.ANCHAO_URL || 'http://127.0.0.1:5177');
assert(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname));
const initial = env.ANCHAO_RESUME ? await readFile(env.ANCHAO_RESUME,'utf8') : null;
const start = initial ? JSON.parse(initial).modules.act4.stage : env.ANCHAO_STAGE || 'T01';
assert(/^T(0[1-9]|10)$/.test(start));
url.searchParams.set('stage', start);
const out = resolve(env.ANCHAO_OUTPUT || tmpdir());
const root = await realpath(fileURLToPath(new URL('../../',import.meta.url)));
function outside(path) {
  const r = relative(root,path);
  assert(isAbsolute(r) || r.startsWith('..'+sep),'截图目录须在项目外');
}
outside(out);
await mkdir(out,{recursive:true});
outside(await realpath(out));
const dir = await mkdtemp(join(out,'anchao-cinema-'));
console.log(dir);
const browser = await chromium.launch({executablePath:env.ANCHAO_BROWSER});
const wide = {width:Number(env.ANCHAO_WIDTH || 1366),height:Number(env.ANCHAO_HEIGHT || 768)};
const page = await browser.newPage({viewport:wide,reducedMotion:env.ANCHAO_REDUCE ? 'reduce' : 'no-preference'});
page.setDefaultTimeout(16000);
const errors = [];
page.on('pageerror',e => errors.push(e.message));
const q = selector => page.locator(selector);
const button = name => page.getByRole('button',{name,exact:true});
const snapshot = () => page.evaluate(() => localStorage.getItem('anchao.save.v1'));
const state = async () => JSON.parse(await snapshot()).modules.act4;
const log = line => appendFile(join(dir,'run.log'),new Date().toISOString()+' '+line+'\n');
const shot = async name => {
  await page.waitForTimeout(350);
  await page.screenshot({path:join(dir,name+'.png')});
};
const stageView = stage => q('.a4-cinema[data-stage="'+stage+'"]');
const nav = '.investigation-shell__operations .investigation-navigation__action[data-action-id]';
const action = q(nav).first();
const next = q('.a4-last-consciousness__next');
const play = q('.a4-cinema-play');
const index = q('.a4-reader__index');
async function reload(stage) {
  await page.waitForTimeout(350);
  const data = await snapshot();
  const before = JSON.parse(data).modules.act4;
  assert.equal(before.stage,stage);
  await page.evaluate(save => { window.name = save; },data);
  await page.reload();
  await stageView(stage).waitFor();
  const after = await state();
  for (const key of ['stage','completedNarrativeActionIds','checkedMailRecipients','completedNarrativeSectionIds'])
    assert.deepEqual(after[key],before[key]);
  await log('reload '+stage);
}
async function confirm(id) {
  await page.waitForFunction(key => JSON.parse(localStorage.getItem('anchao.save.v1')).modules.act4.completedNarrativeActionIds.includes(key),id);
  await shot(id);
}
async function walk(note) {
  const steps = note ? ['把笔记藏到消防箱后','靠近消防箱','装进塑料袋','缠上透明胶','塞进消防箱后']
    : ['走向门外，听完广播','走向亮处','撑住，站起来','走向亮处','迈向门槛'];
  for (const [i,label] of steps.entries()) {
    await button(label).waitFor();
    if (i) await shot('T09-'+(note?'note':'door')+'-'+i);
    await button(label).click();
  }
  await q('.a4-crossing').waitFor({state:'hidden'});
  await confirm(note?'A4_T09_NOTE_HIDDEN':'A4_T09_DOOR_EXITED');
  if (note) await reload('T09');
}
async function blog() {
  await action.click();
  const posts = q('.a4-private-blog__post');
  await posts.first().waitFor();
  assert.equal(await posts.count(),14);
  await q('.a4-private-blog__post-actions button').first().click();
  await shot('T03-blog');
  await q('.a4-private-blog__return').click();
  await reload('T03');
  await action.click();
  await posts.last().scrollIntoViewIfNeeded();
  await shot('T03-last');
  await q('.a4-private-blog__closing button').click();
}
let space = false, automatic = false;
async function flip(id) {
  if (id.includes('_NEXT_PAGE_') && !space) {
    await q('.a4-cinema').focus();
    await page.keyboard.press('Space');
    space = true;
  } else if (id.includes('_NEXT_PAGE_') && !automatic && await play.isVisible()) {
    await play.click();
    await q('.a4-cinema-play[aria-pressed=true]').waitFor();
    await shot('auto');
    await page.waitForFunction(selector => !document.querySelector(selector),nav+'[data-action-id="'+id+'"]',{timeout:120000});
    await page.mouse.move(50,50);
    if (await q('.a4-cinema-play[aria-pressed=true]').isVisible()) await play.click();
    automatic = true;
  } else await action.click();
  await q(nav+'[data-action-id="'+id+'"]').waitFor({state:'detached'});
}
async function section(stage) {
  await stageView(stage).waitFor();
  await page.waitForTimeout(550);
  assert.equal((await state()).stage,stage);
  await writeFile(join(dir,stage+'.json'),await snapshot());
  await shot(stage);
  console.log(stage);
  if (stage === start) {
    await index.locator('summary').click();
    await index.locator('nav button[aria-current=page]').waitFor();
    await shot('directory');
    await page.keyboard.press('Escape');
    await q('.a4-reader__index[open]').waitFor({state:'detached'});
    await page.setViewportSize({width:390,height:740});
    await shot('small-'+stage);
    await page.setViewportSize(wide);
  }
  for (let step=0;step<500;step++) {
    await q(nav + ':visible, .a4-last-consciousness__next:visible, .a4-reader__interaction button:enabled:visible, #a4-shared-date:enabled:visible').first().waitFor();
    if (await next.isVisible()) {
      for (let i=0;i<14;i++) {
        if ([0,5,13].includes(i)) await shot('T09-broadcast-'+i);
        await next.click();
      }
      return;
    }
    const id = await action.count() ? await action.getAttribute('data-action-id') : 'interaction';
    await log(id);
    if (id === 'A4_T03_VIEW_PRIVATE_BLOG') return blog();
    if (/_NEXT_PAGE_|_OPEN_COVER_|_REVEAL_REACTION/.test(id)) {
      await flip(id);
      continue;
    }
    if (await q('.a4-reader__mail button:enabled').count()) {
      const mail = q('.a4-reader__mail button:enabled');
      while (await mail.count()) await mail.first().click();
      assert.equal((await state()).checkedMailRecipients.length,2);
      await reload(stage);
      continue;
    }
    if (await q('#a4-shared-date:enabled').isVisible() && !(await state()).completedNarrativeActionIds.includes('A4_T02_LOGIN_SUCCEEDED')) {
      await q('#a4-shared-date').fill('20200419');
      await shot('T02-login');
      await button('登录账号').click();
      await confirm('A4_T02_LOGIN_SUCCEEDED');
      continue;
    }
    if (await button('把笔记藏到消防箱后').isVisible()) { await walk(true); continue; }
    if (await button('走向门外，听完广播').isVisible()) { await walk(false); continue; }
    const inbox = {
      T04:['打开这封邮件','A4_T04_WAKE_MAIL_OPENED'],
      T08:['查看 2008 年档案','A4_T08_ARCHIVE_OPENED'],
      T10:['打开启明的最后一封邮件','A4_T10_FINAL_MAIL_OPENED'],
    }[stage];
    if (inbox && await button(inbox[0]).isVisible()) {
      await button(inbox[0]).click();
      await confirm(inbox[1]);
      if (stage !== 'T04') await reload(stage);
      continue;
    }
    if (id.includes('_NEXT_BLOCK_')) { await flip(id); continue; }
    assert.equal(id,'A4_'+stage+'_CONTINUE_READING');
    await action.click();
    return;
  }
  throw Error('未能读完 '+stage);
}

try {
  await page.addInitScript(save => {
    window.cinemaSnapshot = window.name || save;
    window.name = '';
  },initial);
  await page.goto(url.href);
  for (let i=Number(start.slice(1));i<=10;i++) await section('T'+String(i).padStart(2,'0'));
  await q('.act4-ending__skip').click();
  await page.getByText('故事已结束',{exact:true}).first().waitFor();
  await shot('ending');
  assert.equal((await state()).completedNarrativeSectionIds.length,10);
  if (start === 'T01') assert(space && automatic);
  assert.deepEqual(errors,[]);
  console.log('PASS',start,'→ ending');
} catch (error) {
  await shot('failure').catch(()=>{});
  await log(String(error)+' '+errors.join('\n'));
  throw error;
} finally {
  await browser.close();
}
