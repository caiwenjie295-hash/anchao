import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../core/defaultState';
import { DesktopTaskCard } from './DesktopTaskCard';
import { InvestigationProgressProvider } from './InvestigationProgressContext';

describe('DesktopTaskCard', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as typeof window.matchMedia;
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it.each([false, true])('resumes the third act from the desktop after leaving the site = %s', async departed => {
    const state = createDefaultState();
    state.game.act = 3;
    state.game.phase = 'A3_T07';
    state.modules.act3.stage = 'T07';
    state.modules.act3.currentLensId = 'LENS_A3_T07_008';
    state.game.flags.FLAG_A3_COMPLETE = departed;
    state.game.flags.FLAG_A3_SITE_EXITED = departed;
    const resume = vi.fn();
    await act(async () => root.render(
      <InvestigationProgressProvider state={state} onContinueInvestigation={resume}>
        <DesktopTaskCard state={state} onOpenApp={vi.fn()} />
      </InvestigationProgressProvider>,
    ));
    const button = container.querySelector<HTMLButtonElement>('.desktop-task-card__resume')!;
    expect(button.textContent).toContain(departed ? '翻开笔记' : '回到现场');
    expect(container.textContent).not.toContain('按底部');
    expect(resume).not.toHaveBeenCalled();
    await act(async () => button.click());
    expect(resume).toHaveBeenCalledOnce();
  });

  it('shows names only after reading the shared source and restores a minimized investigation', async () => {
    const state = createDefaultState();
    state.game.act = 2;
    state.game.phase = 'A2_T06';
    state.modules.act2Research.stage = 'qiming';
    const onOpenApp = vi.fn();
    const render = () => act(async () => root.render(<DesktopTaskCard state={state} onOpenApp={onOpenApp} />));
    await render();
    expect(container.querySelector('.qiming-notes')?.textContent).toContain('打开共用宣传案例');
    expect(container.textContent).not.toMatch(/黄子山|钟子月/);
    expect(container.querySelector('.qiming-notes__source')).toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('.qiming-notes__resume')!.click());
    expect(onOpenApp).toHaveBeenCalledWith('browser');

    state.desktop.activeAppId = 'browser';
    state.game.flags.FLAG_A2_QIMING_NAME_FOUND = true;
    state.modules.browser.visitedPageIds = ['PAGE_A2_T06_004', 'PAGE_A2_T06_009'];
    const before = JSON.stringify(state);
    await render();
    expect(container.querySelector('.qiming-notes__resume')).toBeNull();
    expect(container.querySelector('.qiming-notes__source')).not.toBeNull();
    expect(container.querySelector('[data-step="t06-huang"]')?.textContent).toContain('查找黄子山的后续报道');
    expect(container.querySelector('[data-step="t06-zhong"]')?.textContent).toContain('对照并记录钟子月的材料');
    expect(JSON.stringify(state)).toBe(before);

    state.modules.act2Research.t06.legacyCompletionMigrated = true;
    await render();
    expect(container.querySelector('.qiming-notes h2 small')?.textContent).toBe('2 / 2');
    expect(container.querySelector('.qiming-notes ol')?.textContent).toBe('与小月继续核对资料');
  });

  it('limits the school handoff to the active browser after symbol confirmation', async () => {
    const state = createDefaultState();
    state.game.act = 2;
    state.game.phase = 'A2_T05';
    state.modules.act2Research.stage = 'school';
    state.desktop.activeAppId = 'browser';
    const render = () => act(async () => root.render(<DesktopTaskCard state={state} onOpenApp={vi.fn()} />));
    await render();
    expect(container.querySelector('.qiming-notes')).toBeNull();
    state.game.flags.FLAG_A2_SS_MATCH_CONFIRMED = true;
    await render();
    expect(container.querySelector('.qiming-notes h2')?.textContent).toBe('查找公开资料');
    state.desktop.activeAppId = 'wechat';
    await render();
    expect(container.querySelector('.qiming-notes')).toBeNull();
  });

  it('shows completed and current steps, and opens the guide application from its CTA', async () => {
    const state = createDefaultState();
    state.game.phase = 'B';
    state.game.flags.FLAG_A1_MOM_MSG_TRIGGERED = true;
    const onOpenApp = vi.fn();
    await act(async () => { root.render(<DesktopTaskCard state={state} onOpenApp={onOpenApp} />); });

    expect(container.textContent).toContain('当前步骤');
    await act(async () => { (container.querySelector('.desktop-task-card__toggle') as HTMLButtonElement).click(); });
    expect(container.querySelectorAll('.desktop-task-card__step--complete')).toHaveLength(1);
    expect(container.querySelectorAll('.desktop-task-card__step--current')).toHaveLength(1);
    await act(async () => { (container.querySelector('.desktop-task-card__action') as HTMLButtonElement).click(); });
    expect(onOpenApp).toHaveBeenCalledWith('wechat');
  });

  it('collapses and expands without altering the supplied game state', async () => {
    const state = createDefaultState();
    await act(async () => { root.render(<DesktopTaskCard state={state} onOpenApp={vi.fn()} />); });
    const toggle = container.querySelector('.desktop-task-card__toggle') as HTMLButtonElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.desktop-task-card__body')).toBeNull();
    await act(async () => { toggle.click(); });
    expect(container.querySelector('.desktop-task-card__body')).not.toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(state.game.phase).toBe('A');
  });

  it('starts compact on a narrow viewport', async () => {
    (window.matchMedia as ReturnType<typeof vi.fn>).mockReturnValue({ matches: false });
    await act(async () => { root.render(<DesktopTaskCard state={createDefaultState()} onOpenApp={vi.fn()} />); });
    expect((container.querySelector('.desktop-task-card__toggle') as HTMLButtonElement).getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.desktop-task-card__body')).toBeNull();
  });

  it('keeps the phase-F return-to-material entry visible even without the optional prepare callback', async () => {
    const state = createDefaultState();
    state.game.phase = 'F';
    await act(async () => { root.render(<DesktopTaskCard state={state} onOpenApp={vi.fn()} />); });
    expect(container.textContent).toContain('徒步资料已整理');
    expect(container.querySelector('.desktop-task-card__resume')).not.toBeNull();
    expect(container.querySelector('.desktop-task-card__prepare')).toBeNull();
  });

  it('keeps a direct next step and progress entry available in a no-guide desktop phase', async () => {
    const state = createDefaultState();
    state.game.phase = 'F';
    await act(async () => root.render(<InvestigationProgressProvider state={state}>
      <DesktopTaskCard state={state} onOpenApp={vi.fn()} />
    </InvestigationProgressProvider>));

    expect(container.textContent).toContain('继续查阅资料');
    expect(container.querySelector('[aria-label="打开调查进度"]')).not.toBeNull();
  });

  it('keeps phase-F material readable and offers a separate, explicit departure action', async () => {
    const state = createDefaultState();
    state.game.phase = 'F';
    const onOpenApp = vi.fn();
    const onPrepareDeparture = vi.fn();
    await act(async () => root.render(<DesktopTaskCard state={state} onOpenApp={onOpenApp} onPrepareDeparture={onPrepareDeparture} />));
    expect(container.textContent).toContain('徒步资料已整理');
    expect(container.textContent).toContain('资料仍可继续查阅');
    await act(async () => { (container.querySelector('.desktop-task-card__resume') as HTMLButtonElement).click(); });
    expect(onOpenApp).toHaveBeenCalledWith('browser');
    await act(async () => { (container.querySelector('.desktop-task-card__prepare') as HTMLButtonElement).click(); });
    expect(onPrepareDeparture).toHaveBeenCalledWith(container.querySelector('.desktop-task-card__prepare'));
    expect(state.modules.scene.journeyStarted).toBe(false);
  });

  it('shows only the search terms available from the current stage and discovered material', async () => {
    const state = createDefaultState();
    state.game.act = 2;
    state.game.phase = 'A2_T01';
    state.game.flags.FLAG_A1_COMPLETE = true;
    state.modules.act2Research.stage = 'search';
    await act(async () => { root.render(<DesktopTaskCard state={state} onOpenApp={vi.fn()} />); });
    expect(container.querySelector('.desktop-task-card__search-guidance')?.textContent).toContain('鸡公岭 补');
    expect(container.querySelector('.desktop-task-card__search-guidance')?.textContent).not.toContain('双S 十字');
    expect(container.textContent).not.toContain('启明青少年成长中心');
  });

  it('keeps photo thresholds behind the explicit hint action', async () => {
    const state = createDefaultState();
    state.game.phase = 'J';
    state.game.flags.FLAG_A1_TEMPLE_PHOTO_TAKEN = true;
    state.modules.photos.openedPhotoIds = ['IMG_A1_H_003'];
    await act(async () => { root.render(<DesktopTaskCard state={state} onOpenApp={vi.fn()} />); });
    await act(async () => { (container.querySelector('.desktop-task-card__toggle') as HTMLButtonElement).click(); });
    expect(container.querySelector('.desktop-task-card__summary')?.textContent).toContain('调整曝光、阴影和对比度');
    expect(container.querySelector('.desktop-task-card__body')?.textContent).not.toMatch(/至少 35|至少 30|至少 20/);
    await act(async () => { container.querySelector<HTMLButtonElement>('.desktop-task-card__hint-toggle')?.click(); });
    expect(container.querySelector('.desktop-task-card__hint')?.textContent).toContain('至少 35');
    expect(container.querySelector('.desktop-task-card__hint')?.textContent).toContain('至少 30');
    expect(container.querySelector('.desktop-task-card__hint')?.textContent).toContain('至少 20');
  });
});
