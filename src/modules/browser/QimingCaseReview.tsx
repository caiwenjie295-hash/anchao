import { useLayoutEffect, useRef, useState } from 'react';
import type { BrowserSnapshot } from '../../core/store/selectors';
import type { StateManager } from '../../core/stateManager';
import { browserPageById } from '../../data/browserData';
import { qimingOfficialPageId } from './QimingSourceArticle';

export const caseNames = { huang: '黄子山', zhong: '钟子月' } as const;
export type QimingCaseId = keyof typeof caseNames;
export const CASE_PAGES = {
  huang: {
    officialExcerpt: '参加两个月课程后开始按计划上课，阶段排名提高。',
    followupExcerpt: '家属受访时表示，后来无法确认他的住址和工作去向，多次联系未果；报道用“下落不明”描述当时情况。',
    followup: 'PAGE_A2_T06_008',
    validText: '宣传记录称成绩提升；后续旧闻却称家属多年未能联系上。',
    overclaimText: '这些材料已经证明启明导致他失联。',
  },
  zhong: {
    officialExcerpt: '离营后恢复学习，考试成绩提升，也开始主动关心家人。',
    followupExcerpt: '家属称她后来离家，之后一直没有确切消息',
    followup: 'PAGE_A2_T06_009',
    validText: '宣传记录称她恢复学习；后续报道转述家属说她后来离家，之后没有确切消息。',
    overclaimText: '论坛里的“月子”已经确认就是钟子月。',
  },
} as const;

export function Act2QimingCaseReview({ state, manager, focusedCase, onFocusCase, onOpenPage, onFindFollowup, onContinueToFinale }: {
  state: BrowserSnapshot;
  manager: StateManager;
  focusedCase: QimingCaseId;
  onFocusCase: (caseId: QimingCaseId) => void;
  onFindFollowup: (caseId: QimingCaseId) => void;
  onOpenPage: (pageId: string, person?: QimingCaseId) => void;
  onContinueToFinale: () => void;
}) {
  const [feedback, setFeedback] = useState<Partial<Record<QimingCaseId, string>>>({});
  const recordRef = useRef<HTMLParagraphElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const visited = new Set(state.modules.browser.visitedPageIds);
  const reviews = state.modules.act2Research.t06.reviewedCases;
  const reviewed = (caseId: QimingCaseId) => reviews.some((item) => item.caseId === caseId);
  const legacyComplete = state.modules.act2Research.t06.legacyCompletionMigrated;
  const isComplete = reviewed('huang') && reviewed('zhong') || legacyComplete;
  const legacyCompletionCopy = '之前的个案调查已经整理好；材料可以回看，也可以和小月继续核对资料。';
  const caseIds: QimingCaseId[] = ['huang', 'zhong'];
  const reviewedCount = Number(reviewed('huang')) + Number(reviewed('zhong'));
  const officialVisited = visited.has(qimingOfficialPageId);
  const caseId = focusedCase;
  const name = caseNames[caseId];
  const followupId = CASE_PAGES[caseId].followup;
  const followupVisited = visited.has(followupId);
  const sourcesReady = officialVisited && followupVisited;
  const caseReviewed = reviewed(caseId);
  const officialPage = browserPageById.get(qimingOfficialPageId)!;
  const followupPage = browserPageById.get(followupId)!;
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const message = feedback[caseId];
  useLayoutEffect(() => {
    if (message && !feedbackRef.current?.closest('[hidden]')) {
      feedbackRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [caseId, message, feedback]);
  const reviewCase = (supported: boolean) => {
    if (!supported) {
      setFeedback((current) => ({ ...current, [caseId]: '这里能记下的是宣传记录和后续报道的不同。它们还没有说明原因，论坛里相似的昵称也没有可核对的身份信息。' }));
      return;
    }
    const result = manager.reviewAct2QimingCase(caseId, [qimingOfficialPageId, followupId], 'public-claims-and-followup-differ');
    const messages = {
      'wrong-stage': '当前不是实名材料复核阶段。',
      'missing-source': '请先打开启明旧站宣传案例和这位学员的后续报道。',
      'invalid-source': '来源不属于这位学员的实名材料。',
      'unsupported-conclusion': '现有材料不足以支持这个结论；已读资料仍保留。',
    } as const;
    const saved = result === 'recorded' || result === 'already-recorded';
    setFeedback((current) => ({ ...current, [caseId]: saved ? undefined : messages[result] }));
    if (saved) requestAnimationFrame(() => {
      if (reviewedCount === 1) continueRef.current?.focus();
      else recordRef.current?.focus({ preventScroll: true });
    });
  };
  const nextCase = caseIds.find((id) => id !== caseId && !reviewed(id));
  const nextStep = !caseReviewed && !followupVisited && !legacyComplete ? `接着读读${name}后来的报道。` : '';
  return <aside className="browser-case-review" aria-label="实名个案材料复核">
    <header className="browser-case-review__header">
      <h2>实名材料核对</h2>
      <span className="browser-case-review__progress">{legacyComplete ? '调查记录可回看' : `${reviewedCount} / 2 已记录`}</span>
    </header>
    {isComplete && <footer className="browser-case-review__next">
      <p className={legacyComplete ? 'browser-case-review__next-step' : undefined}>{legacyComplete ? legacyCompletionCopy : '两份实名材料已记录。'}</p>
      <button type="button" ref={continueRef} data-case-action="continue" onClick={onContinueToFinale}>与小月继续核对资料</button>
    </footer>}
    {!officialVisited && !legacyComplete ? <section className="browser-case-review__first-source" aria-labelledby="qiming-first-source">
      <div>
        <p>{officialPage.domain} · <time dateTime={officialPage.publishedAt}>{officialPage.publishedAt}</time></p><h3 id="qiming-first-source">启明旧站的学员成长记录</h3>
        <p className="qiming-lead">这份宣传材料里还有谁？顺着名字，查查他们后来的消息。</p>
      </div>
      <button type="button" className="browser-case-review__step-action" data-case-action="open-official"
        onClick={() => onOpenPage(qimingOfficialPageId, followupVisited ? caseId : undefined)}>打开共用宣传案例</button>
    </section> : <>
    <nav className="browser-case-review__person-switcher" aria-label="选择当前实名个案">
      {caseIds.map((person) => {
        const personOfficialRead = officialVisited;
        const personFollowupRead = visited.has(CASE_PAGES[person].followup);
        const personStatus = reviewed(person) ? '已记录' : `来源 ${Number(personOfficialRead) + Number(personFollowupRead)} / 2 已读`;
        return <button key={person} type="button" className="browser-case-review__person" aria-pressed={focusedCase === person} onClick={() => onFocusCase(person)}>
          <span>{`核对${caseNames[person]}`}</span><small>{personStatus}</small>
        </button>;
      })}
    </nav>
    <section className="browser-case-review__case" aria-label={`${name}材料`} data-qiming-case={caseId}>
      <div className="browser-case-review__case-heading"><h3 tabIndex={-1}>{name}材料</h3><span>{caseReviewed ? '已记录' : legacyComplete ? '旧版调查已完成' : `${Number(officialVisited) + Number(followupVisited)} / 2 来源已读`}</span></div>
      {nextStep && <p className="browser-case-review__next-step">{nextStep}</p>}
      <div className="browser-case-review__source-cards" aria-label={`${name}宣传与后续来源对照`}>
        {[{ page: officialPage, sourceVisited: officialVisited, label: '共用宣传案例', action: 'open-official' as const }, { page: followupPage, sourceVisited: followupVisited, label: `${name}后续报道`, action: 'open-followup' as const }].map(({ page, sourceVisited, label, action }, index) => {
          const excerpt = index === 0 ? CASE_PAGES[caseId].officialExcerpt : CASE_PAGES[caseId].followupExcerpt;
          return <article key={page.id} className="browser-case-review__source-card" aria-label={`${label}，${sourceVisited ? page.domain : '尚未打开'}`}>
            <p className="browser-case-review__source-label">{index === 0 ? '共用宣传材料' : '个人后续报道'} · {sourceVisited ? '已读' : '待打开'}</p>
            {sourceVisited
              ? <>
                <h4>{page.headline}</h4>
                <p className="browser-case-review__source-meta">{page.domain} · <time dateTime={page.publishedAt}>{page.publishedAt}</time></p>
                <blockquote><p>{excerpt}</p></blockquote>
                <button type="button" className="browser-case-review__source-link" data-case-action={action} onClick={() => onOpenPage(page.id, caseId)}>回看{label}</button>
              </>
              : <p className="browser-case-review__source-locked">打开后可查看网页内容和发布时间。</p>}
          </article>;
        })}
      </div>
      {caseReviewed && <p className="browser-case-review__record" ref={recordRef} tabIndex={-1}>已记录：{CASE_PAGES[caseId].validText}</p>}
      {!caseReviewed && !officialVisited && <button type="button" className="browser-case-review__step-action" data-case-action="open-official" onClick={() => onOpenPage(qimingOfficialPageId, caseId)}>打开共用宣传案例（{name}）</button>}
      {!caseReviewed && officialVisited && !followupVisited && <button type="button" className="browser-case-review__step-action" data-case-action="open-followup" onClick={() => onFindFollowup(caseId)}>查找{name}的后续资料</button>}
      {sourcesReady && !caseReviewed && <fieldset className="browser-case-review__choices" aria-describedby={message ? "qiming-feedback" : undefined}>
        <legend>选择一条有材料支持的结论，记入调查记录</legend>
        <button type="button" data-case-action="record" onClick={() => reviewCase(true)}>{CASE_PAGES[caseId].validText}</button>
        <button type="button" data-case-action="overclaim" onClick={() => reviewCase(false)}>{CASE_PAGES[caseId].overclaimText}</button>
      </fieldset>}
      {message && <p ref={feedbackRef} id="qiming-feedback" className="browser-case-review__feedback browser-case-review__feedback--error" role="status">{message}</p>}
      {caseReviewed && !isComplete && nextCase && <div className="browser-case-review__next-person"><button type="button" data-case-action="next-person" onClick={() => onFindFollowup(nextCase)}>{`继续核对${caseNames[nextCase]}`}</button></div>}
    </section>
    </>}
    {(visited.has('PAGE_A2_T06_006') || visited.has('PAGE_A2_T06_007')) && <p className="browser-case-review__nickname">
      论坛中的“黄山”和“月子”仍缺少可以核实身份的材料。
      {state.modules.act2Research.t06.nicknameAssessment === 'possible-unverified' && '旧记录提到昵称可能有相似处。'}
    </p>}
  </aside>;
}
