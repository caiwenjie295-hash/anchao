// Start Vite first. Use an isolated in-memory save in each tab.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : 'playwright');
const browser = await chromium.launch({ executablePath: process.env.ANCHAO_BROWSER });
const origin = process.env.ANCHAO_URL || 'http://127.0.0.1:5177';
const issues = [];
async function run(width, height, returning) {
  const p = await browser.newPage({ viewport: { width, height } });
  p.on('pageerror', error => issues.push(error.message));
  p.setDefaultTimeout(6500);
  const room = name => p.locator('.walk[data-room="'+name+'"]').waitFor();
  const key = async (k = 'e') => {
    await p.keyboard.press(k);
    await p.waitForTimeout(300);
  };
  const go = async (x,y,label) => {
    await p.waitForTimeout(380);
    const area = await p.locator('.walk-world').boundingBox();
    await p.locator(".walk-world").click({position:{x:area.width*x/1000,y:area.height*y/1000}});
    await p.locator('.walk-destination').waitFor({state:'hidden'});
    await p.locator('.walk-prompt').filter({hasText:label}).waitFor();
    console.log(width, returning ? '返程' : '初访', label);
  };
  const check = async text => {
    await key();
    await p.locator('.walk-evidence').filter({hasText:text}).waitFor();
    await key('Escape');
    await p.locator('.walk-evidence').waitFor({state:'hidden'});
  };
  await p.goto(origin+'/docs/a3-walk/fixture.html'+(returning?'?return':''));
  await room('hall');
  await p.waitForTimeout(500);
  assert.equal(await p.locator('.walk-prompt').count(),0);
  const plane = p.locator('.walk-world');
  await plane.click({position:{x:width * 0.50,y:height * 0.56}});
  await p.locator('.walk-destination').waitFor();
  await p.keyboard.down('w');
  await p.locator('.walk-destination').waitFor({state:'hidden'});
  await p.waitForTimeout(420);
  await p.keyboard.up('w');
  const hero = p.locator('.walk-actor').first();
  const depth = () => hero.evaluate(el=>parseFloat(el.style.top));
  const far = await depth();
  assert(far < 87);
  await p.keyboard.down('ArrowDown');
  await p.waitForTimeout(260);
  await p.keyboard.up('ArrowDown');
  assert(await depth() > far);
  const toCorner = async () => {
    await go(510,552,'前往走廊拐角'); await key(); await room('corner');
  };
  const restore = async expected => {
    const snapshot = await p.evaluate(() => localStorage.getItem('anchao.save.v1'));
    assert(snapshot);
    await p.addInitScript(value => { window.walkSnapshot = value; }, snapshot);
    await p.reload();
    await room(expected);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('anchao.save.v1')).modules.act3.inspectedClueIds),
      JSON.parse(snapshot).modules.act3.inspectedClueIds);
  };
  const home = async () => {
    await p.getByText('返回桌面',{exact:true}).click();
    await p.getByText('回到现场，继续调查',{exact:false}).click();
  };
  await toCorner();
  if (!returning) {
    await go(900,852,'右转'); await key();
    await p.getByText(/教室里好像/).waitFor();
    await go(331,938,'折返'); await key(); await room('hall');
    await go(301,896,'走进教室'); await key(); await room('classroom');
    const board = async () => { await go(598,715,'黑板'); await check('粉笔灰'); };
    const slogan = async () => { await go(843,721,'标语'); await check('服从'); };
    await (width === 1280 ? board() : slogan());
    await restore('classroom');
    await home(); await room('classroom');
    assert.equal(await depth(),85.2);
    await (width === 1280 ? slogan() : board());
    await go(711,952,'回走廊'); await key(); await room('hall');
    await toCorner();
    await go(900,852,'右转'); await key();
    await p.locator('[data-act3-stage=T03]').first().waitFor();
  } else {
    await go(510,855,'和小月说话'); await check('系一次鞋带');
    await go(681,835,'观察消防栓');
    if (width===1280) {
      await key();
      await p.getByText(/再低一点/).waitFor({timeout:18000});
      await p.getByRole('button',{name:/现场记录/}).click();
      await p.waitForTimeout(3500);
      await key('Escape');
      assert.equal(await p.locator('.walk-actions button').filter({hasText:'蹲下'}).count(),0);
      await p.locator('.walk-actions button').filter({hasText:'蹲下'}).click({timeout:18000});
    } else await key('c');
    await check('透明胶带');
    await check('塑料袋');
    await home(); await room('corner');
    await restore('corner');
    assert.equal(await depth(),90.2);
    if (width === 1280) {
      await p.getByRole('button',{name:'翻看扉页', exact:true}).click();
      await p.locator('.walk-evidence').filter({hasText:'A.W'}).waitFor();
      await key('Escape');
    } else {
      await go(681,835,'翻看扉页'); await check('A.W');
    }
    await go(421,731,'与小月离开'); await key();
    await p.getByRole('button',{name:/翻开笔记，继续调查/}).first().click();
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('anchao.save.v1')).modules.act4.stage==='T01');
  }
  await p.close();
}
try {
  await Promise.all([[1280,720],[1920,1080]].flatMap(([w,h])=>[false,true].map(r=>run(w,h,r))));
  assert.deepEqual(issues,[]);
  console.log('PASS');
} catch (error) {
  for (const page of browser.contexts().flatMap(ctx => ctx.pages())) console.error((await page.locator('body').innerText()).slice(0,320));
  throw error;
} finally {
  await browser.close();
}
