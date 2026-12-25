import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { stateManager, type StateManager } from '../../core/stateManager';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import { equalBrowserSnapshot, selectBrowserSnapshot } from '../../core/store/selectors';
import { browserPageById, findSearchQuery, isAct2T06Record, isBrowserPageVisible } from '../../data/browserData';
import { siteIdentity } from './browserPresentation';
import { BrowserPageView } from './BrowserPageView';
import { BrowserSearchResults } from './BrowserSearchResults';
import { subscribeToBrowserSearchRequest, type BrowserSearchRequest } from './browserSearchRequest';
import { getSearchGuidance } from '../../data/searchGuidance';
import { firstActClues, getFirstActClueSearch, replaceLegacyCountyName } from '../../data/searchClues';
import { BrowserSearchRecovery } from './BrowserClueSearch';
import { BrowserIcon, BrowserSearchBox, BrowserSearchBrand } from './BrowserSearchBox';
import { searchHistorySuggestions, searchPageResults } from './browserSearchCatalog';
import './browserApp.css';
import './browserSearch.css';
import './qimingInvestigation.css';
import './qimingCinema.css';
import { Act2QimingCaseReview, CASE_PAGES, caseNames, type QimingCaseId } from './QimingCaseReview';
import { qimingOfficialPageId, qimingSourceType } from './QimingSourceArticle';

/** 页面版式已拆到独立组件，这里保留既有导出路径。 */
export { BrowserPageView } from './BrowserPageView';

type View = ({ kind: 'home' } | { kind: 'results'; query: string } | { kind: 'page'; pageId: string }) & { casePerson?: QimingCaseId };
const followupQuery = (person: QimingCaseId) => `启明 ${caseNames[person]}`;
const isForumPage = (pageId: string) => pageId === 'PAGE_A2_T06_006' || pageId === 'PAGE_A2_T06_007';
type Tab = { id: number; view: View; stack: View[]; stackIndex: number };
const viewLabel = (view: View): string => view.kind === 'home' ? '新标签页' : view.kind === 'results' ? view.query : browserPageById.get(view.pageId)?.headline ?? '页面';

export function BrowserApp({ manager = stateManager }: { manager?: StateManager }) {
  const state = useAppSelector(manager, selectBrowserSnapshot, equalBrowserSnapshot);
  const [tabs, setTabs] = useState<Tab[]>([{ id: 1, view: { kind: 'home' }, stack: [{ kind: 'home' }], stackIndex: 0 }]);
  const [activeTabId, setActiveTabId] = useState(1);
  // null means the address follows the active page; '' is an intentional empty edit.
  const [draft, setDraft] = useState<string | null>(null);
  const [revealSuggestions, setRevealSuggestions] = useState(false);
  const [qimingView, setQimingView] = useState<'review' | 'browser'>('review');
  const [focusedCase, setFocusedCase] = useState<QimingCaseId>(() => {
    const saved = manager.getState().modules.act2Research.t06.reviewedCases;
    return saved.some((item) => item.caseId === 'huang') && !saved.some((item) => item.caseId === 'zhong') ? 'zhong' : 'huang';
  });
  const browserContentRef = useRef<HTMLDivElement>(null);
  const sourceFocus = useRef<'article' | 'results' | null>(null);
  const qimingWorkspaceRef = useRef<HTMLDivElement>(null);
  const searchRequestHandlerRef = useRef<(request: BrowserSearchRequest) => void>(() => undefined);
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const stage = state.modules.act2Research.stage;
  const clueSearch = getFirstActClueSearch(manager.getState());
  const caseNamesKnown = state.modules.browser.visitedPageIds.includes('PAGE_A2_T06_004');
  const searchGuidance = getSearchGuidance(manager.getState());
  const visibleView = (view: View): View => {
    if (view.kind === 'results' && findSearchQuery(view.query) && isAct2T06Record(findSearchQuery(view.query)!) && stage !== 'qiming' && !clueSearch) return { kind: 'home' };
    if (view.kind === 'page' && !isBrowserPageVisible(browserPageById.get(view.pageId), stage)) return { kind: 'home' };
    return view;
  };
  const shownView = visibleView(activeTab.view);
  const caseSearchPerson = stage === 'qiming' && caseNamesKnown ? shownView.casePerson : undefined;
  const caseFollowupRead = caseSearchPerson && state.modules.browser.visitedPageIds.includes(CASE_PAGES[caseSearchPerson].followup);
  const findingFollowup = shownView.kind === 'results' && caseSearchPerson && !caseFollowupRead
    && findSearchQuery(shownView.query)?.query === followupQuery(caseSearchPerson);
  const shownPage = shownView.kind === 'page' ? browserPageById.get(shownView.pageId) : undefined;
  const sourceLabel = stage === 'qiming' && qimingView === 'review'
    ? '实名材料核对'
    : shownPage
      ? `${siteIdentity(shownPage).name} · ${shownPage.headline}`
      : shownView.kind === 'results'
        ? '搜索结果'
        : '离线资料浏览器';
  const previousStage = useRef(stage);
  useEffect(() => {
    if (previousStage.current === stage) return;
    previousStage.current = stage;
    if (stage === 'qiming') return;
    setDraft(null); setRevealSuggestions(false);
    setTabs((current) => current.map((tab) => {
      const stack = tab.stack.filter((view) => visibleView(view).kind !== 'home' || view.kind === 'home');
      const nextStack = stack.length ? stack : [{ kind: 'home' as const }];
      const safeView = visibleView(tab.view);
      const stackIndex = Math.max(0, nextStack.findIndex((view) => JSON.stringify(view) === JSON.stringify(safeView)));
      return { ...tab, view: safeView, stack: nextStack, stackIndex };
    }));
  }, [stage]);
  useLayoutEffect(() => {
    if (stage === 'qiming' && qimingView === 'browser' && browserContentRef.current) {
      const content = browserContentRef.current;
      content.scrollTop = 0;
      if (sourceFocus.current) {
        const selector = sourceFocus.current === 'article' ? '.browser-page h1' : '.browser-results__summary h2';
        const heading = content.querySelector<HTMLElement>(selector);
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
        sourceFocus.current = null;
      }
    }
  }, [stage, qimingView, activeTabId, activeTab.stackIndex]);
  const replaceActive = (nextView: View, push = true) => setTabs((current) => current.map((tab) => {
    if (tab.id !== activeTabId) return tab;
    const stack = push ? [...tab.stack.slice(0, tab.stackIndex + 1), nextView] : tab.stack;
    return { ...tab, view: nextView, stack, stackIndex: push ? stack.length - 1 : tab.stackIndex };
  }));
  const startDraft = (value: string, casePerson?: QimingCaseId, reveal = false) => {
    replaceActive({ kind: 'home', ...(casePerson ? { casePerson } : {}) });
    setDraft(replaceLegacyCountyName(value));
    setRevealSuggestions(reveal);
    if (stage === 'qiming') setQimingView('browser');
  };
  const submitSearch = (value: string, person = caseSearchPerson) => {
    const input = replaceLegacyCountyName(value).trim();
    if (!input) return;
    const caseNameShortcut = person && input === caseNames[person] ? followupQuery(person) : null;
    const definition = findSearchQuery(caseNameShortcut ?? input);
    const qimingQuery = definition && isAct2T06Record(definition);
    if (qimingQuery && stage === 'school') manager.enterAct2QimingResearch();
    const currentStage = manager.getState().modules.act2Research.stage;
    if (qimingQuery && currentStage !== 'qiming' && !clueSearch) return;
    const canonical = definition?.query;
    const namedPerson = canonical === followupQuery('huang') ? 'huang' : canonical === followupQuery('zhong') ? 'zhong' : undefined;
    const casePerson = currentStage === 'qiming' && caseNamesKnown ? namedPerson ?? person ?? focusedCase : undefined;
    const query = clueSearch || (qimingQuery && !caseNameShortcut) ? input : canonical ?? input;
    manager.recordBrowserSearch(query);
    replaceActive({ kind: 'results', query, ...(casePerson ? { casePerson } : {}) });
    setDraft(query);
    setRevealSuggestions(false);
    if (currentStage === 'qiming') {
      sourceFocus.current = 'results';
      setQimingView('browser');
      if (casePerson) setFocusedCase(casePerson);
    }
  };
  searchRequestHandlerRef.current = (request) => {
    if (request.draftOnly) startDraft(request.query, undefined, true);
    else submitSearch(request.query);
  };
  useEffect(() => subscribeToBrowserSearchRequest(manager, (request) => searchRequestHandlerRef.current(request)), [manager]);
  const selectCase = (caseId: QimingCaseId) => {
    setFocusedCase(caseId);
    setTabs((current) => current.map((tab) => {
      if (tab.id !== activeTabId || tab.view.kind !== 'page' || tab.view.pageId !== 'PAGE_A2_T06_004') return tab;
      const view = { ...tab.view, casePerson: caseId };
      const stack = [...tab.stack];
      stack[tab.stackIndex] = view;
      return { ...tab, view, stack };
    }));
  };
  const focusCaseReview = (caseId: QimingCaseId) => {
    selectCase(caseId);
    setDraft(null);
    setQimingView('review');
    requestAnimationFrame(() => {
      const workspace = qimingWorkspaceRef.current;
      if (!workspace || workspace.hidden) return;
      const heading = workspace.querySelector<HTMLElement>(`[data-qiming-case="${caseId}"] h3`);
      workspace.scrollTop = 0;
      heading?.focus({ preventScroll: true });
    });
  };
  const startCaseSearch = (person: QimingCaseId) => {
    if (state.modules.browser.visitedPageIds.includes(CASE_PAGES[person].followup)) {
      focusCaseReview(person);
      return;
    }
    submitSearch(followupQuery(person), person);
  };
  const caseForPage = (pageId: string): QimingCaseId | undefined => pageId === 'PAGE_A2_T06_008' ? 'huang' : pageId === 'PAGE_A2_T06_009' ? 'zhong' : undefined;
  const openPage = (pageId: string, person?: QimingCaseId) => {
    manager.recordBrowserPageVisit(pageId);
    if (stage === 'qiming') sourceFocus.current = 'article';
    const casePerson = person ?? caseForPage(pageId) ?? (isForumPage(pageId) ? caseSearchPerson : undefined);
    replaceActive({ kind: 'page', pageId, ...(stage === 'qiming' && casePerson ? { casePerson } : {}) });
    setDraft(null);
    setRevealSuggestions(false);
    if (stage === 'qiming') {
      setQimingView('browser');
      if (casePerson) setFocusedCase(casePerson);
    }
  };
  const returnToSource = () => {
    sourceFocus.current = shownView.kind === 'page' ? 'article' : 'results';
    setDraft(null);
    setQimingView('browser');
  };
  const navigate = (direction: -1 | 1) => {
    if (direction === -1 && inReview && shownView.kind !== 'home') {
      returnToSource();
      return;
    }
    const nextIndex = activeTab.stackIndex + direction;
    if (nextIndex < 0 || nextIndex >= activeTab.stack.length) return;
    const nextView = visibleView(activeTab.stack[nextIndex]);
    setTabs((current) => current.map((tab) => tab.id === activeTabId ? { ...tab, view: nextView, stackIndex: nextIndex } : tab));
    setDraft(null);
    if (stage === 'qiming') {
      setQimingView('browser');
      if (nextView.kind !== 'home') sourceFocus.current = nextView.kind === 'page' ? 'article' : 'results';
      if (nextView.casePerson) setFocusedCase(nextView.casePerson);
    }
    if (nextView.kind === 'page') manager.recordBrowserPageVisit(nextView.pageId);
  };
  const returnToCurrentTask = () => {
    const currentQueries = new Set(searchGuidance.map(({ query }) => query));
    let targetIndex = -1;
    for (let index = activeTab.stackIndex - 1; index >= 0; index -= 1) {
      const view = activeTab.stack[index];
      if (view.kind !== 'results') continue;
      const belongsToTask = clueSearch
        ? searchPageResults(view.query, stage).pages.some((page) => page.id === clueSearch.pageId)
        : currentQueries.has(findSearchQuery(view.query)?.query ?? view.query);
      if (belongsToTask) {
        targetIndex = index;
        break;
      }
    }
    if (targetIndex >= 0) {
      const target = activeTab.stack[targetIndex];
      setTabs((current) => current.map((tab) => tab.id === activeTabId ? { ...tab, view: visibleView(target), stackIndex: targetIndex } : tab));
      setDraft(null);
      return;
    }
    startDraft('', undefined, true);
  };
  const newTab = () => {
    const id = Math.max(...tabs.map((tab) => tab.id)) + 1;
    setTabs((current) => [...current, { id, view: { kind: 'home' }, stack: [{ kind: 'home' }], stackIndex: 0 }]);
    setActiveTabId(id);
    setDraft(null);
    if (stage === 'qiming') setQimingView('browser');
  };
  const closeTab = (id: number) => {
    if (tabs.length === 1) { replaceActive({ kind: 'home' }); setDraft(null); if (stage === 'qiming') setQimingView('browser'); return; }
    const next = tabs.filter((tab) => tab.id !== id);
    setTabs(next);
    if (id === activeTabId) { setActiveTabId(next.at(-1)?.id ?? 1); setDraft(null); }
    if (stage === 'qiming') setQimingView('browser');
  };
  const goHome = (reveal = false) => startDraft('', caseSearchPerson, reveal);
  const inReview = stage === 'qiming' && qimingView === 'review';
  const articleAddress = shownPage?.url ?? '';
  const address = inReview ? 'offline://investigation/qiming' : shownView.kind === 'home' ? 'offline://newtab'
    : shownView.kind === 'results' ? `offline://search?q=${encodeURIComponent(shownView.query)}`
    : articleAddress;
  const searchValue = draft ?? (shownView.kind === 'results' ? shownView.query : '');
  const suggestionPerson = caseNamesKnown && stage === 'qiming' ? caseSearchPerson ?? focusedCase : undefined;
  const knownQueries = suggestionPerson
    ? [followupQuery(suggestionPerson), '启明 投诉', '启明青少年成长中心']
    : searchGuidance.map(({ query }) => query);
  const history = state.modules.browser.queryHistory.filter((query) => {
    const term = findSearchQuery(query);
    return !term || !isAct2T06Record(term) || (stage === 'qiming' && (caseNamesKnown || !/黄子山|钟子月/u.test(query)));
  });
  // A query handed over by Xiaoyue already has a destination. Do not cover it with unrelated history.
  const pendingSchoolDraft = stage === 'school' && revealSuggestions && Boolean(draft);
  const suggestions = pendingSchoolDraft ? [] : searchHistorySuggestions(clueSearch, knownQueries, history);
  const searchBox = (introduce = false) => <BrowserSearchBox
    key={`${activeTabId}:${activeTab.stackIndex}:${shownView.kind}`}
    value={searchValue} suggestions={suggestions} onChange={setDraft} onSearch={submitSearch}
    introduce={introduce} autoOpen={revealSuggestions && shownView.kind === 'home'} />;
  const reviewingSource = inReview && shownView.kind !== 'home';
  const activePerson = inReview && caseNamesKnown ? focusedCase : caseSearchPerson;
  return <section className="browser-app" aria-label="浏览器" data-qiming-person={activePerson}
    onKeyDown={event => {
      if (event.key === 'Escape' && reviewingSource && !event.nativeEvent.isComposing && !(event.target instanceof HTMLInputElement)) {
        event.stopPropagation();
        event.preventDefault();
        returnToSource();
      }
    }}
    data-qiming-view={stage === 'qiming' ? qimingView : 'none'}>
    <div className="browser-tabs" aria-label="浏览器标签页">
      <div className="browser-tabs__scroll">{tabs.map((tab) => {
        const label = inReview && tab.id === activeTabId ? '实名材料核对' : viewLabel(visibleView(tab.view));
        return <div key={tab.id} className={`browser-tab${tab.id === activeTabId ? ' browser-tab--active' : ''}`}>
          <button type="button" className="browser-tab__select" onClick={() => { if (inReview && tab.id === activeTabId) return; setActiveTabId(tab.id); setDraft(null); setRevealSuggestions(false); if (stage === 'qiming') setQimingView('browser'); }} aria-current={tab.id === activeTabId ? 'page' : undefined}>
            <span className="chacha-favicon" aria-hidden="true">查</span><span className="chacha-tab-label">{label}</span>
          </button>
          <button type="button" className="browser-tab__close" onClick={() => closeTab(tab.id)} aria-label={`关闭 ${label}`}><BrowserIcon name="close" /></button>
        </div>;
      })}</div>
      <button type="button" className="browser-new-tab" onClick={newTab} aria-label="新建标签页"><BrowserIcon name="plus" /></button>
    </div>
    <header className="browser-toolbar">
      <div className="browser-toolbar__nav">
        <button type="button" onClick={() => navigate(-1)} disabled={!reviewingSource && activeTab.stackIndex === 0} aria-label="后退"><BrowserIcon name="back" /></button>
        <button type="button" onClick={() => navigate(1)} disabled={activeTab.stackIndex === activeTab.stack.length - 1} aria-label="前进"><BrowserIcon name="forward" /></button>
        <button type="button" onClick={() => goHome()} aria-label="主页"><BrowserIcon name="home" /></button>
      </div>
      {inReview || shownView.kind === 'page' ? <form className="browser-address" onSubmit={(event) => {
        event.preventDefault();
        const input = event.currentTarget.querySelector('input');
        if (input && input.value !== address) submitSearch(input.value);
      }}>
        <BrowserIcon name="lock" />
        <input id="browser-search" aria-label="搜索或输入地址" value={draft ?? address} onChange={(event) => setDraft(event.target.value)}
          onFocus={(event) => event.currentTarget.select()} autoComplete="off" />
      </form> : <div className="browser-address"><BrowserIcon name="lock" /><span className="chacha-address-value" title={address}>{stage === 'qiming' && shownView.kind === 'results' ? `offline://search?q=${shownView.query}` : address}</span></div>}
      <span className="browser-toolbar__source" title={sourceLabel}>{inReview ? sourceLabel : '离线资料浏览器'}</span>
    </header>
    {stage === 'qiming' && <>
      <div className="browser-qiming-toolbar" aria-label="启明实名材料调查">
        <span>{activePerson ? `当前核对：${caseNames[activePerson]}` : '启明公开资料'}</span>
        {inReview
          ? reviewingSource && <button type="button" onClick={returnToSource}>查看已读网页</button>
          : !findingFollowup && (!shownPage || !qimingSourceType(shownPage.id) || (isForumPage(shownPage.id) && !caseSearchPerson)) && (
            caseNamesKnown
              ? <button type="button" onClick={() => focusCaseReview(caseSearchPerson ?? focusedCase)}>
                {caseSearchPerson ? `返回${caseNames[caseSearchPerson]}材料核对` : '返回实名个案核对'}
              </button>
              : <button type="button" onClick={() => openPage(qimingOfficialPageId)}>打开共用宣传案例</button>
          )}
      </div>
      <div ref={qimingWorkspaceRef} id="browser-case-review" className="browser-qiming-workspace" tabIndex={-1} hidden={qimingView !== 'review'}>
        <Act2QimingCaseReview state={state} manager={manager} focusedCase={focusedCase} onFocusCase={focusCaseReview} onFindFollowup={startCaseSearch} onOpenPage={openPage} onContinueToFinale={() => manager.enterAct2FinaleInvestigation()} />
      </div>
    </>}
    <div ref={browserContentRef} className="browser-content" hidden={inReview}>
      {!inReview && shownView.kind === 'home' && <section className="browser-home" aria-label="查查搜索">
        <div className="chacha-home__inner">
          <BrowserSearchBrand />
          <p className="chacha-home__subtitle">离线资料库</p>
          {searchBox(true)}
        </div>
      </section>}
      {!inReview && shownView.kind === 'results' && <BrowserSearchResults query={shownView.query} stage={stage} onOpen={openPage}
        onHome={goHome} searchBox={searchBox()} visitedPageIds={stage === 'qiming' ? state.modules.browser.visitedPageIds : undefined} />}
      {shownView.kind === 'page' && <BrowserPageView
        key={shownView.pageId}
        page={browserPageById.get(shownView.pageId)}
        manager={manager}
        casePerson={stage === 'qiming' ? shownView.casePerson : undefined}
        onStartQimingCase={stage === 'qiming' ? startCaseSearch : undefined}
        investigationExit={caseSearchPerson && isForumPage(shownView.pageId)
          ? <BrowserSearchRecovery
            label={caseFollowupRead ? `对照${caseNames[caseSearchPerson]}的两份材料` : `继续查${caseNames[caseSearchPerson]}的后续`}
            onRecover={() => startCaseSearch(caseSearchPerson)}>
            帖子里的昵称还无法核实。
          </BrowserSearchRecovery>
          : clueSearch === firstActClues.route && shownView.pageId === 'PAGE_A1_E_001'
            ? <BrowserSearchRecovery label="带上「鸡公岭北侧入口」查路线" onRecover={() => startDraft(firstActClues.route.seed, undefined, true)}>
              报道里提到了最后一次可辨识的定位。
            </BrowserSearchRecovery>
            : undefined}
        onReturnToQimingCase={stage === 'qiming' ? focusCaseReview : undefined}
        onOpenQimingSource={stage === 'qiming' ? (person, pageId) => openPage(pageId, person) : undefined}
        searchGuidance={searchGuidance}
        onSearch={submitSearch}
        onReturnToCurrentTask={stage !== 'qiming' && (searchGuidance.length > 0 || (clueSearch && shownView.pageId !== 'PAGE_A1_E_001')) ? returnToCurrentTask : undefined}
      />}
    </div>
  </section>;
}
