import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultState } from '../../core/defaultState';
import { EventBus } from '../../core/eventBus';
import { StateManager } from '../../core/stateManager';
import { Act2T06Controller } from '../../story/act2T06Controller';
import { Act2T01Controller } from '../../story/act2T01Controller';
import { browserPageById } from '../../data/browserData';
import { BrowserApp, BrowserPageView } from './BrowserApp';
import { requestBrowserSearch } from './browserSearchRequest';
import { siteIdentity } from './browserPresentation';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('BrowserApp T06 visibility gates', () => {
  let root: Root; let host: HTMLDivElement; let manager: StateManager; let bus: EventBus;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); bus = new EventBus(); const state = createDefaultState(); state.game.act = 2; state.game.phase = 'A2_T05'; state.game.flags = { FLAG_A1_COMPLETE: true, FLAG_A1_SS_FOUND: true, FLAG_A2_TRANSFER_RULE_INFERRED: true, FLAG_A2_SCHOOL_ENTERED: true, FLAG_A2_SS_MATCH_CONFIRMED: true }; state.modules.act2Research.stage = 'school'; manager = new StateManager(bus, state); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const render = async () => act(async () => { root.render(createElement(BrowserApp, { manager })); });
  const search = async (query: string) => {
    await act(async () => {
    const input = host.querySelector('#browser-search') as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, query);
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => { host.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  };
  const openFollowupResult = async (name: '黄子山' | '钟子月') => {
    expect(host.querySelector('.browser-results__summary h2')?.textContent).toBe(`启明 ${name}`);
    const result = [...host.querySelectorAll('.browser-result')].find((button) => button.textContent?.includes(`${name}后续：`)) as HTMLButtonElement;
    expect(result).toBeDefined();
    await act(async () => result.click());
  };
  it('keeps the school search draft through a strict-mode window mount', async () => {
    host.setAttribute('inert', '');
    requestBrowserSearch(manager, '启明 经历', true);
    await act(async () => root.render(<StrictMode><BrowserApp manager={manager} /></StrictMode>));
    expect(host.querySelector<HTMLInputElement>('#browser-search')?.value).toBe('启明 经历');
    expect(host.querySelector('.chacha-search__drop')).toBeNull();
    await act(async () => {
      // Simulate Chrome ignoring autoFocus on the unmounted scene's inert desktop.
      host.querySelector<HTMLInputElement>('#browser-search')?.blur();
      host.removeAttribute('inert');
    });
    expect(document.activeElement).toBe(host.querySelector('#browser-search'));
    expect(manager.getState().modules.browser.queryHistory).toEqual([]);
    await act(async () => { host.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(host.querySelector('.browser-results__summary h2')?.textContent).toBe('启明 经历');
    expect(host.querySelector<HTMLInputElement>('#browser-search')?.value).toBe('启明 经历');
    expect(host.textContent).toContain('旧帖：那阵子我被送去一个训练中心');
    expect(manager.getState().modules.browser.queryHistory).toEqual(['启明 经历']);
    expect(manager.getState().modules.act2Research.stage).toBe('qiming');
  });
  it('does not surface T06 suggestions or results before the valid active search enters qiming', async () => {
    await render(); await search('启明');
    expect(host.textContent).not.toContain('旧帖：那阵子我被送去一个训练中心');
    expect(host.textContent).not.toContain('PAGE_A2_T06_006');
    expect(manager.getState().modules.act2Research.stage).toBe('school');
    expect(manager.getState().modules.browser.queryHistory).toEqual(['启明']);
    manager.enterAct2QimingResearch();
    await search('启明 投诉');
    expect(host.textContent).toContain('启明 投诉');
    expect(manager.getState().modules.browser.queryHistory).toEqual(['启明 投诉', '启明']);
  });
  it('keeps an intentionally cleared address empty instead of restoring the previous query', async () => {
    await render();
    await search('鸡公岭');
    const input = host.querySelector('#browser-search') as HTMLInputElement;
    expect(input.value).toBe('鸡公岭');
    await act(async () => {
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(input.value).toBe('');
  });
  it('shows search results and tab destinations after navigation from the qiming review workspace', async () => {
    manager.enterAct2QimingResearch();
    await render();
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('review');
    expect(host.querySelector('.browser-toolbar__source')?.textContent).toBe('实名材料核对');
    expect(host.querySelector('.browser-content')?.hasAttribute('hidden')).toBe(true);

    await act(async () => (host.querySelector('[data-case-action="open-official"]') as HTMLButtonElement).click());
    await search('启明 黄子山');
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('browser');
    expect(host.querySelector('.browser-content')?.hasAttribute('hidden')).toBe(false);
    expect(host.querySelector('.browser-results')).not.toBeNull();

    expect(host.querySelector('.browser-qiming-toolbar button')).toBeNull();
    await search('启明 投诉');
    await act(async () => (host.querySelector('.browser-qiming-toolbar button') as HTMLButtonElement).click());
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('review');
    expect(host.querySelector('.browser-toolbar__source')?.textContent).toBe('实名材料核对');
    await act(async () => (host.querySelector('.browser-new-tab') as HTMLButtonElement).click());
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('browser');
    expect(host.querySelector('.browser-content')?.hasAttribute('hidden')).toBe(false);
  });
  it('keeps the current review and unsubmitted queries separate across tabs', async () => {
    manager.enterAct2QimingResearch();
    await render();
    const click = async (selector: string, index = 0) => act(async () => {
      host.querySelectorAll<HTMLElement>(selector)[index].click();
    });
    await click('[data-case-action="open-official"]');
    await click('.browser-page__case-entry', 1);
    await openFollowupResult('钟子月');
    await click('.browser-page__case-context-return');
    await click('[data-case-action="overclaim"]');
    await click('.browser-new-tab');
    expect(document.activeElement).toBe(host.querySelector('#browser-search'));
    const history = [...manager.getState().modules.browser.queryHistory];
    await act(async () => {
      const field = host.querySelector<HTMLInputElement>('#browser-search')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, '启明 黄子山');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click('.browser-tab__select', 0);
    const browser = host.querySelector<HTMLElement>('.browser-app')!;
    expect(browser.dataset.qimingView).toBe('review');
    expect(browser.dataset.qimingPerson).toBe('zhong');
    expect(host.querySelector('.browser-case-review__feedback')).not.toBeNull();
    await click('.browser-tab__select', 1);
    expect(host.querySelector<HTMLInputElement>('#browser-search')?.value).toBe('启明 黄子山');
    expect(manager.getState().modules.browser.queryHistory).toEqual(history);
    await search('启明 黄子山');
    await openFollowupResult('黄子山');
    await click('.browser-page__case-context-return');
    expect(browser.dataset.qimingPerson).toBe('huang');
    expect(host.querySelector('.browser-case-review__feedback')).toBeNull();
    expect([...host.querySelectorAll('.chacha-tab-label')].map(node => node.textContent))
      .toEqual(['钟子月 · 材料核对', '黄子山 · 材料核对']);
    await click('.browser-tab__select', 0);
    await click('.browser-tab__close', 1);
    expect(document.activeElement).toBe(host.querySelector('.browser-tab__select'));
    expect(browser.dataset.qimingView).toBe('review');
    expect(browser.dataset.qimingPerson).toBe('zhong');
    expect(host.querySelector('.browser-case-review__feedback')).not.toBeNull();
    await click('[aria-label="后退"]');
    expect(host.querySelector('.qiming-source h1')?.textContent).toContain('钟子月后续');
  });

  it('keeps the named case through source pages, resumes an unsupported finding and records in one step', async () => {
    manager.enterAct2QimingResearch();
    await render();
    const click = async (element: Element | null) => {
      expect(element).not.toBeNull();
      await act(async () => { (element as HTMLElement).click(); });
    };
    expect(host.querySelector('.browser-case-review__person-switcher')).toBeNull();
    expect(host.querySelector('.chacha-tab-label')?.textContent).toBe('实名材料核对');
    await click(host.querySelector('[data-case-action="open-official"]'));
    const sourcePage = browserPageById.get('PAGE_A2_T06_004')!;
    expect(host.querySelector('.browser-toolbar__source')?.getAttribute('title')).toBe(`${siteIdentity(sourcePage).name} · ${sourcePage.headline}`);
    await click([...host.querySelectorAll('.browser-page__case-entry')].find((button) => button.textContent?.includes('钟子月')) ?? null);
    expect(host.querySelector('.browser-qiming-toolbar span')?.textContent).toBe('当前核对：钟子月');
    expect(host.querySelector('[href="#record-PAGE_A2_T06_004"]')?.parentElement?.textContent).toContain('已浏览');
    expect(host.querySelector('[href="#record-PAGE_A2_T06_009"]')?.parentElement?.textContent).not.toContain('已浏览');
    await openFollowupResult('钟子月');
    expect(manager.getState().modules.browser.visitedPageIds).toEqual(expect.arrayContaining(['PAGE_A2_T06_004', 'PAGE_A2_T06_009']));
    expect(manager.getState().modules.act2Research.t06.reviewedCases).toEqual([]);
    const returnButton = host.querySelector('.browser-page__case-context-return');
    await click(returnButton);
    await act(async () => { await new Promise<void>((resolve) => requestAnimationFrame(() => resolve())); });
    expect((document.activeElement as HTMLElement).textContent).toBe('钟子月材料');
    expect(host.querySelector<HTMLInputElement>('#browser-search')?.value).toBe('offline://investigation/qiming');

    await click(host.querySelector('.browser-tab__select[aria-current="page"]'));
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('review');
    const escape = async (selector: string) => act(async () => {
      host.querySelector(selector)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await escape('#browser-search');
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('review');
    await escape('[data-case-action="record"]');
    expect(document.activeElement).toBe(host.querySelector('.qiming-source h1'));
    expect(document.activeElement?.textContent).toContain('钟子月后续');
    await click(host.querySelector('.browser-page__case-context-return'));
    await click(host.querySelector('[aria-label="后退"]'));
    expect(document.activeElement).toBe(host.querySelector('.qiming-source h1'));
    await click(host.querySelector('.browser-page__case-context-return'));
    await click(host.querySelector('[data-case-action="overclaim"]'));
    expect(manager.getState().modules.act2Research.t06.reviewedCases).toEqual([]);
    expect(host.querySelector('.browser-case-review__feedback--error')?.textContent).toContain('它们还没有说明原因');
    await click(host.querySelector('[data-case-action="open-followup"]'));
    await click(host.querySelector('.browser-page__case-context-return'));
    expect(host.querySelector('.browser-case-review__feedback--error')?.textContent).toContain('它们还没有说明原因');
    await click(host.querySelector('[data-case-action="record"]'));
    expect(manager.getState().modules.act2Research.t06.reviewedCases.map(({ caseId }) => caseId)).toEqual(['zhong']);
    expect(host.querySelector('[data-case-action="next-person"]')?.textContent).toBe('继续核对黄子山');
    await click(host.querySelector('[data-case-action="next-person"]'));
    expect(host.querySelector('.browser-qiming-toolbar span')?.textContent).toBe('当前核对：黄子山');
    expect(host.querySelector('.browser-results__summary h2')?.textContent).toBe('启明 黄子山');
    expect(manager.getState().modules.browser.visitedPageIds).not.toContain('PAGE_A2_T06_008');
    expect(manager.getState().modules.browser.visitedPageIds).not.toContain('PAGE_A2_T06_006');
  });
  it('accepts the follow-up-first reading order and records the comparison only after both sources are read', async () => {
    manager.enterAct2QimingResearch();
    await render();
    await search('启明 钟子月');
    const followup = [...host.querySelectorAll<HTMLButtonElement>('.browser-result')].find((button) => button.textContent?.includes('钟子月后续：离家后一直没有确切消息'));
    expect(followup).toBeDefined();
    await act(async () => { followup?.click(); });
    expect(host.querySelector('.browser-page__case-path button')?.textContent).toBe('打开共用宣传案例');
    expect(host.querySelectorAll('.browser-page__case-path button')).toHaveLength(1);
    expect(manager.getState().modules.act2Research.t06.reviewedCases).toEqual([]);

    await act(async () => {
      [...host.querySelectorAll<HTMLButtonElement>('.browser-page__case-path button')].find((button) => button.textContent === '打开共用宣传案例')?.click();
    });
    expect(manager.getState().modules.browser.visitedPageIds).toEqual(expect.arrayContaining(['PAGE_A2_T06_004', 'PAGE_A2_T06_009']));
    await act(async () => { (host.querySelector('.browser-page__case-context-return') as HTMLButtonElement).click(); });
    await act(async () => { (host.querySelector('[data-case-action="record"]') as HTMLButtonElement).click(); });
    expect(manager.getState().modules.act2Research.t06.reviewedCases.map(({ caseId }) => caseId)).toEqual(['zhong']);
    expect(host.querySelector('.browser-case-review__record')?.textContent).toContain('后续报道转述家属说她后来离家');
  });
  it('keeps legacy T06 completion accurate after one additional case review', async () => {
    manager.getState().modules.act2Research.t06.legacyCompletionMigrated = true;
    manager.enterAct2QimingResearch();
    await render();
    const click = async (element: Element | null) => {
      expect(element).not.toBeNull();
      await act(async () => { (element as HTMLElement).click(); });
    };

    await click(host.querySelector('[data-case-action="open-official"]'));
    await click([...host.querySelectorAll('.browser-page__case-path button')].find((button) => button.textContent?.includes('搜索黄子山')) ?? null);
    await openFollowupResult('黄子山');
    await click(host.querySelector('.browser-page__case-context-return'));
    await click(host.querySelector('[data-case-action="record"]'));

    expect(manager.getState().modules.act2Research.t06.reviewedCases.map(({ caseId }) => caseId)).toEqual(['huang']);
    expect(host.querySelector('.browser-case-review__progress')?.textContent).toBe('调查记录可回看');
    expect(host.querySelector('.browser-case-review__next-step')?.textContent).toBe('之前的个案调查已经整理好；材料可以回看，也可以和小月继续核对资料。');
    expect(host.querySelector('.browser-case-review__next p')?.textContent).toBe('之前的个案调查已经整理好；材料可以回看，也可以和小月继续核对资料。');
    expect(host.querySelector('.browser-case-review__next p')?.textContent).not.toContain('两名学员');
    expect(host.querySelector('.browser-case-review__next-step')?.textContent).not.toContain('钟子月');
    expect(host.querySelector('[data-case-action="next-person"]')).toBeNull();
    expect(host.textContent?.match(/之前的个案调查已经整理好/g)).toHaveLength(1);
  });
  it('offers a direct named-person path from the shared official page and keeps it on return', async () => {
    manager.enterAct2QimingResearch();
    await render();
    await search('启明 钟子月');
    const officialResult = [...host.querySelectorAll('.browser-result')].find((button) => button.textContent?.includes('学员黄子山、钟子月的成长记录')) as HTMLButtonElement | undefined;
    expect(officialResult).toBeDefined();
    await act(async () => { officialResult?.click(); });
    expect(host.querySelectorAll('.browser-page__case-entry')).toHaveLength(2);
    await act(async () => { (host.querySelectorAll('.browser-page__case-entry')[1] as HTMLButtonElement).click(); });
    expect(host.querySelector('.browser-qiming-toolbar span')?.textContent).toBe('当前核对：钟子月');
    expect(manager.getState().modules.browser.visitedPageIds).toContain('PAGE_A2_T06_004');
    await openFollowupResult('钟子月');
    expect(host.querySelector('.browser-qiming-toolbar button')).toBeNull();
    expect(host.querySelector('.browser-page__case-context-return')?.textContent).toBe('对照钟子月的两份材料');
    expect(manager.getState().modules.act2Research.t06.reviewedCases).toEqual([]);
  });
  it('records bounded named-case evidence without treating forum nicknames as identity proof', async () => {
    manager.enterAct2QimingResearch();
    const controller = new Act2T06Controller(manager, bus); controller.start();
    await render();
    const openFromPanel = async (label: string) => {
      const button = [...host.querySelectorAll('.browser-case-review button')].find((item) => item.textContent === label) as HTMLButtonElement;
      expect(button).toBeDefined(); await act(async () => button.click());
    };
    await openFromPanel('打开共用宣传案例');
    expect(manager.getState().modules.browser.visitedPageIds).toContain('PAGE_A2_T06_004');
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('browser');
    expect(host.textContent).toContain('学员黄子山');
    await act(async () => (host.querySelector('.browser-page__case-entry') as HTMLButtonElement).click());
    await openFollowupResult('黄子山');
    expect(host.textContent).toContain('黄子山后续：家属多年未能联系上');
    await act(async () => (host.querySelector('.browser-page__case-context-return') as HTMLButtonElement).click());
    expect(host.querySelector('.browser-app')?.getAttribute('data-qiming-view')).toBe('review');
    const huangCase = host.querySelector('.browser-case-review__case[aria-label="黄子山材料"]')!;
    await act(async () => (huangCase.querySelector('[data-case-action="record"]') as HTMLButtonElement).click());
    expect(manager.getState().modules.act2Research.t06.reviewedCases.map(({ caseId }) => caseId)).toEqual(['huang']);
    expect(manager.getState().game.flags.FLAG_A2_HUANG_MATCH_INFERRED).toBeUndefined();
    await search('启明 投诉');
    const forum = [...host.querySelectorAll('.browser-result')].find((button) => button.textContent?.includes('旧帖：那阵子')) as HTMLButtonElement;
    expect(forum).toBeDefined(); await act(async () => forum.click());
    expect(host.textContent).toContain('仍缺少可以核实身份的材料');
    expect(host.textContent).not.toContain('黄山可能对应黄子山');
    expect(manager.getState().modules.act2Research.t06.reviewedCases.map(({ caseId }) => caseId)).toEqual(['huang']);
    controller.dispose();
  });

  it('keeps the same hook order when a page changes from available to missing', async () => {
    await act(async () => { root.render(createElement(BrowserPageView, { page: browserPageById.get('PAGE_A2_T06_004'), manager })); });
    expect(host.textContent).toContain('学员黄子山');
    await expect(act(async () => { root.render(createElement(BrowserPageView, { page: undefined, manager })); })).resolves.toBeUndefined();
    expect(host.textContent).toContain('该内部页面已不可用');
  });
});

describe('BrowserApp T01 flexible offline route', () => {
  it('matches reversed keywords and leaves search results open when offline inquiry becomes available', async () => {
    const host = document.createElement('div'); document.body.append(host);
    const root = createRoot(host);
    const bus = new EventBus();
    const state = createDefaultState();
    state.game.act = 2; state.game.phase = 'A2_T01'; state.game.flags.FLAG_A1_COMPLETE = true;
    state.modules.act2Research.stage = 'search';
    const manager = new StateManager(bus, state);
    const controller = new Act2T01Controller(manager, bus);
    controller.start();
    const search = async (query: string) => {
      await act(async () => {
        const input = host.querySelector('#browser-search') as HTMLInputElement;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, query);
        input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await act(async () => { host.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    };
    try {
      await act(async () => { root.render(createElement(BrowserApp, { manager })); });
      await search('补 鸡公岭');
      expect(host.textContent).toContain('鸡公岭 补');
      expect(host.textContent).toContain('鸡公岭北线一日徒步攻略');
      expect(host.textContent).not.toContain('去桥头');
      expect(manager.getState().game.flags.FLAG_A2_SEARCH_BU_ATTEMPTED).toBe(true);
      expect(manager.getState().game.flags.FLAG_A2_SEARCH_SS_ATTEMPTED).toBeUndefined();
      expect(manager.getState().game.flags.FLAG_A2_WEB_SEARCH_FAILED).toBeUndefined();
      expect(manager.getState().game.flags.FLAG_A2_OFFLINE_RESEARCH_NEEDED).toBe(true);
      expect(manager.getState().modules.act2Research.stage).toBe('search');
    } finally {
      controller.dispose();
      await act(async () => root.unmount()); host.remove();
    }
  });
});

describe('BrowserApp first-act search prompts', () => {
  let host: HTMLDivElement;
  let root: Root;
  let manager: StateManager;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    const state = createDefaultState();
    state.game.phase = 'C';
    state.game.flags = { FLAG_A1_MAIL_XIAOA_OPENED: true };
    manager = new StateManager(new EventBus(), state);
  });

  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it('shows a neutral home and advances the history when the original clue is found', async () => {
    const pick = async (label: string) => {
      const item = [...host.querySelectorAll<HTMLElement>('[role="option"]')].find((node) => node.textContent?.includes(label));
      expect(item, label).toBeDefined();
      await act(async () => item?.click());
    };
    await act(async () => { root.render(createElement(BrowserApp, { manager })); });
    expect(host.querySelector('.browser-home')?.textContent).not.toContain('小 A');
    expect(host.querySelector('.browser-address')?.textContent).toBe('offline://newtab');
    expect(host.querySelector('[aria-label="后退"]')?.hasAttribute('disabled')).toBe(true);
    await act(async () => { host.querySelector<HTMLInputElement>('#browser-search')?.click(); });
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(5);
    expect(host.querySelector('[role="listbox"]')?.textContent).not.toContain('北线 徒步');
    await pick('桐岫县 4月19日 失联');
    expect(host.querySelector('.browser-results__summary h2')?.textContent).toBe('桐岫县 4月19日 失联');
    expect(host.querySelectorAll('.browser-result')).toHaveLength(3);
    expect(host.querySelector('.browser-address')?.textContent).toMatch(/^offline:\/\/search\?q=/u);
    expect(host.querySelector('[aria-label="后退"]')?.hasAttribute('disabled')).toBe(false);

    await act(async () => { manager.setFlag('FLAG_A1_NEWS_FOUND', true); });
    await act(async () => { host.querySelector<HTMLAnchorElement>('.browser-result')?.click(); });
    await act(async () => { host.querySelector<HTMLButtonElement>('.browser-search-recovery button')?.click(); });
    expect((host.querySelector('#browser-search') as HTMLInputElement).value).toBe('鸡公岭北侧入口');
    await pick('鸡公岭 北线 徒步');
    expect(host.querySelector('.browser-result')?.textContent).toContain('七公里');

    await act(async () => { manager.setPhase('A2_T01'); });
    await act(async () => { host.querySelector<HTMLButtonElement>('.browser-new-tab')?.click(); });
    expect(host.querySelector('.browser-home .chacha-home__subtitle')?.textContent).toBe('离线资料库');
  });

  it('returns from a distracting article to the current search step without changing history or read state', async () => {
    await act(async () => { root.render(createElement(BrowserApp, { manager })); });
    await act(async () => {
      const input = host.querySelector<HTMLInputElement>('#browser-search')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'XX县失踪');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => { host.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    const historyBeforeArticle = [...manager.getState().modules.browser.queryHistory];
    const target = [...host.querySelectorAll<HTMLButtonElement>('.browser-result')]
      .find((button) => button.textContent?.includes('两名驴友在石门沟迷路后获救'));
    expect(target).not.toBeNull();
    await act(async () => { target!.click(); });
    const articleId = host.querySelector<HTMLElement>('.browser-page')?.className;
    const visitedBeforeReturn = [...manager.getState().modules.browser.visitedPageIds];
    expect(host.querySelector('.browser-page h1')?.textContent).toContain('两名驴友在石门沟迷路后获救');
    expect(host.querySelector('.browser-page__current-task')).not.toBeNull();

    await act(async () => { host.querySelector<HTMLButtonElement>('.browser-page__current-task-return')!.click(); });

    expect(host.querySelector('.browser-results__summary h2')?.textContent).toBe('桐岫县失踪');
    expect(manager.getState().modules.browser.queryHistory).toEqual(historyBeforeArticle);
    expect(manager.getState().modules.browser.visitedPageIds).toEqual(visitedBeforeReturn);
    expect(articleId).toContain('browser-page--');
  });
});

describe('BrowserApp stage-aware search prompts', () => {
  let host: HTMLDivElement;
  let root: Root;
  let manager: StateManager;
  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const submit = async (query: string) => {
    await act(async () => {
      const input = host.querySelector<HTMLInputElement>('#browser-search')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, query);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => { host.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  };

  it('shows T01 terms on the home page and as a direct correction after a mistyped query', async () => {
    const state = createDefaultState();
    state.game.act = 2;
    state.game.phase = 'A2_T01';
    state.game.flags.FLAG_A1_COMPLETE = true;
    state.modules.act2Research.stage = 'search';
    manager = new StateManager(new EventBus(), state);
    await act(async () => { root.render(createElement(BrowserApp, { manager })); });
    await act(async () => { host.querySelector<HTMLInputElement>('#browser-search')?.click(); });
    expect(host.querySelector('[role="listbox"]')?.textContent).toContain('鸡公岭 补');
    expect(host.textContent).not.toContain('启明青少年成长中心');
    await submit('错别字');
    expect(host.querySelector('.browser-empty')?.textContent).toContain('没有找到与「错别字」相关的结果');
    await act(async () => { host.querySelector<HTMLAnchorElement>('.chacha-results__empty a')!.click(); });
    const prompt = [...host.querySelectorAll<HTMLElement>('[role="option"]')].find((node) => node.textContent?.includes('鸡公岭 补'));
    expect(prompt).toBeDefined();
    await act(async () => prompt?.click());
    expect(manager.getState().modules.browser.queryHistory[0]).toBe('鸡公岭 补');
  });

  it('offers one named recovery after the official case page was read', async () => {
    const state = createDefaultState();
    state.game.act = 2;
    state.game.phase = 'A2_T06';
    state.game.flags.FLAG_A2_SS_MATCH_CONFIRMED = true;
    state.modules.act2Research.stage = 'qiming';
    manager = new StateManager(new EventBus(), state);
    await act(async () => { root.render(createElement(BrowserApp, { manager })); });
    await act(async () => { host.querySelector<HTMLButtonElement>('.browser-new-tab')!.click(); });
    await act(async () => { host.querySelector<HTMLInputElement>('#browser-search')?.click(); });
    expect(host.querySelector('[role="listbox"]')?.textContent).toContain('启明青少年成长中心');
    expect(host.querySelector('[role="listbox"]')?.textContent).not.toMatch(/黄子山|钟子月/u);
    await act(async () => {
      manager.recordBrowserPageVisit('PAGE_A2_T06_004');
      manager.setFlag('FLAG_A2_QIMING_TESTIMONIALS_READ', true);
    });
    expect(host.querySelector('.browser-search-guidance')).toBeNull();
    await submit('启明 不存在');
    await act(async () => { host.querySelector<HTMLAnchorElement>('.chacha-results__empty a')!.click(); });
    const named = [...host.querySelectorAll<HTMLElement>('[role="option"]')].find((node) => node.textContent?.includes('启明 黄子山'));
    expect(named).toBeDefined();
    await act(async () => named?.click());
    expect(manager.getState().modules.browser.queryHistory[0]).toBe('启明 黄子山');
  });
});
