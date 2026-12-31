import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createDefaultState } from '../core/defaultState';
import { MOM_TRIGGERED_FLAG, XIAOA_MISSING_KNOWN_FLAG } from '../data/wechatData';
import { eventBus } from '../core/eventBus';
import { Ideas } from './Ideas';
import { thoughtStage } from './thoughts';

const state = createDefaultState;
const host = document.createElement('div');
let root: ReturnType<typeof createRoot>;
const show = (current: ReturnType<typeof state>, opening = false) => act(async () => {
  root.render(<Ideas active={!opening} opening={opening} state={current} />);
});
const wait = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
const text = () => document.querySelector('.desk-thought')?.textContent;
const ask = () => act(async () => { host.querySelector('button')!.click(); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const help = () => document.querySelector('.desk-guide')?.textContent;
it('names WeChat immediately on the first visit only and gives concrete help', async () => {
  const s = state();
  await show(s, true);
  await show(s);
  expect(text()).toMatch(/面试.*微信/);
  await ask();
  expect(help()).toContain('双击');
  await ask();
  expect(help()).toContain('操作清单');
  await ask();
  expect(help()).toBeUndefined();
  s.game.flags[MOM_TRIGGERED_FLAG] = true;
  await show(s);
  await wait(600);
  expect(text()).toContain('妈');
  expect(text()).not.toContain('失踪');
});

it('keeps the stall clock across unrelated apps and pauses for editing', async () => {
  const s = state();
  await show(s);
  await wait(15000);
  expect(text()).toBe('');
  s.desktop.activeAppId = 'mail';
  await show(s);
  const input = document.createElement('textarea');
  host.append(input);
  input.focus();
  await wait(95000);
  expect(help()).toBeUndefined();
  input.remove();
  await wait(5000);
  expect(host.querySelector('[data-glow]')).toBeTruthy();
  await wait(15000);
  expect(help()).toContain('操作清单');
  expect(help()).not.toMatch(/小A|失踪/);
  await ask();
  await wait(40000);
  expect(help()).toBeUndefined();
});

it('advances immediately, handles misses and hides stale steps on progress', async () => {
  const s = state();
  s.game.flags[MOM_TRIGGERED_FLAG] = s.game.flags[XIAOA_MISSING_KNOWN_FLAG] = true;
  await show(s);
  await wait(600);
  expect(text()).toContain('打开邮箱');
  s.desktop.activeAppId = 'mail';
  await show(s);
  await wait(600);
  expect(text()).toContain('搜一下');
  s.game.flags.FLAG_A1_MAIL_XIAOA_OPENED = true;
  await show(s);
  await wait(600);
  expect(text()).toContain('浏览器');
  s.desktop.activeAppId = 'browser';
  await show(s);
  const search = (query: string) => act(async () => eventBus.emit('browser:searched', { query }));
  await search('错词');
  expect(help()).toBeUndefined();
  await search('错词');
  expect(help()).toContain('桐岫县失踪');
  expect(help()).not.toContain('鸡公岭');
  await search('桐岫县失踪');
  expect(help()).toBeUndefined();
  await ask();
  expect(help()).toContain('第七日');
  s.game.flags.FLAG_A1_NEWS_FOUND = true;
  await show(s);
  expect(help()).toBeUndefined();
  await wait(600);
  expect(text()).toContain('鸡公岭');
  await ask();
  expect(help()).toContain('鸡公岭徒步');
});

it('keeps the idle deadline when a fallback message arrives and pauses on an open dialog', async () => {
  const s = state();
  await show(s);
  const dialog = document.createElement('dialog');
  dialog.open = true;
  host.append(dialog);
  await wait(40000);
  expect(help()).toBeUndefined();
  dialog.remove();
  await wait(34500);
  s.game.flags[MOM_TRIGGERED_FLAG] = true;
  await show(s);
  await wait(500);
  expect(help()).toContain('母亲');
  expect(help()).not.toContain('失踪');
});

it('follows evidence collected out of order without exposing the symbol or its thresholds', () => {
  const s = state();
  s.game.flags.FLAG_A1_MAIL_XIAOA_OPENED = true;
  expect(thoughtStage(s)).toBe('evening');
  s.game.flags[MOM_TRIGGERED_FLAG] = true;
  expect(thoughtStage(s)).toBe('unread');
  s.game.flags[XIAOA_MISSING_KNOWN_FLAG] = true;
  expect(thoughtStage(s)).toBe('news');
  s.game.phase = 'F';
  expect(thoughtStage(s)).toBe('depart');
  s.modules.scene.capturedPhotoIds = ['IMG_A1_H_003'];
  expect(thoughtStage(s)).toBe('photos');
  s.modules.photos.activePhotoId = 'IMG_A1_H_003';
  expect(thoughtStage(s)).toBe('adjust');
  s.modules.photos.adjustments.IMG_A1_H_003 = { exposure: 55, shadows: 50, contrast: 35 };
  expect(thoughtStage(s)).toBe('inspect');
  s.game.flags.FLAG_A1_SS_FOUND = true;
  expect(thoughtStage(s)).toBe('finish');
});
