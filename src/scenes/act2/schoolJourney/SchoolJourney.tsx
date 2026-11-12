import { useEffect, useRef } from 'react';
import type { StateManager } from '../../../core/stateManager';
import type { Act2SchoolEvidenceId } from '../../../core/types';
import { SchoolSymbolComparison } from '../SchoolSymbolComparison';
import { SCHOOL_INFERENCES, SCHOOL_JOURNEY_STEPS, SCHOOL_SOURCE_DETAILS, type SchoolJourneyStep } from './schoolJourneyModel';
import { SchoolMemoryMaterial, SchoolNotebookMaterial, SchoolResultsMaterial, SchoolTeacherMaterial } from './SchoolMaterials';
import { useSchoolJourneyController } from './useSchoolJourneyController';
import './schoolJourney.css';

const stepCopy: Record<SchoolJourneyStep, { eyebrow: string; question: string; intro: string }> = {
  memory: { eyebrow: '01 · 回想', question: '小 A 在变化之前是什么样？', intro: '从高中刚开学的旧照和运动会聊天开始。它们留下的是日常印象，不解释后来的变化。' },
  teacher: { eyebrow: '02 · 老师的回忆', question: '休学两个月后，老师记得哪些改变？', intro: '听一段原始回忆，先把时间顺序和返校后的表现分开记下。' },
  results: { eyebrow: '03 · 一份成绩材料', question: '名次怎样变化，页下又写了什么？', intro: '名次记录与下方落款放在同一份材料里顺读：先看七次名次，再读感谢文字。' },
  notebook: { eyebrow: '04 · 旧教室笔记', question: '笔记页边留下了什么记号？', intro: '这页笔记给出了下一条可核对的线索。读到它，再把图案与第一幕的原始照片对照。' },
  compare: { eyebrow: '05 · 双 S 对照', question: '两处图案能支持怎样的联系？', intro: '并排和半透明重合两种方式都可查看。确认只记录形状相似，不推断书写者或来源。' },
  judgment: { eyebrow: '06 · 暂定判断', question: '这些记录能说明到哪一步？', intro: '读到的来源已同步列在这里。你来选择一条符合材料边界的判断；原因仍可能未知。' },
  complete: { eyebrow: '07 · 下一步', question: '哪些问题还要到浏览器里核实？', intro: '笔记只记下了时间关联与图案相似。现在可以去浏览器核查启明相关资料。' },
};

const previousStep: Partial<Record<SchoolJourneyStep, SchoolJourneyStep>> = {
  teacher: 'memory', results: 'teacher', notebook: 'results', compare: 'notebook', judgment: 'compare', complete: 'judgment',
};

function sourceQuote(id: Act2SchoolEvidenceId) {
  if (id === 'teacher-account') return '小A高二那年休学了两个月。回来以后整个人安静了很多，跟同学也疏远了，几乎把时间都用在学习上。那阵子他的成绩提得特别快，快得我们都没想到。';
  if (id === 'rank-record') return '王澳：600 → 400 → 300 → 130 → 88 → 53 → 20。';
  return '感谢启明青少年成长中心两个月来对我的教育和培养。';
}

export function SchoolJourney({ manager, onReturnToDesktop }: { manager: StateManager; onReturnToDesktop?: () => void }) {
  const controller = useSchoolJourneyController(manager, onReturnToDesktop);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const highWaterIndex = SCHOOL_JOURNEY_STEPS.indexOf(controller.highWaterStep);
  const copy = stepCopy[controller.step];
  const selectedSources = controller.school.selectedEvidenceIds;
  const knownSources = SCHOOL_SOURCE_DETAILS.filter((source) => controller.flags[source.flag] === true);

  useEffect(() => {
    const heading = headingRef.current;
    const scene = heading?.closest<HTMLElement>('.investigation-shell__scene');
    if (scene) scene.scrollTop = 0;
    heading?.focus({ preventScroll: true });
  }, [controller.step]);

  return <section className="school-journey" aria-label="高中变化调查" data-school-step={controller.step}>
    <header className="school-journey__heading">
      <div>
        <p>{copy.eyebrow}</p>
        <h2 ref={headingRef} tabIndex={-1}>{copy.question}</h2>
        <p className="school-journey__intro">{copy.intro}</p>
      </div>
      <span className="school-journey__folio" aria-hidden="true">A2 · T05</span>
    </header>

    <nav className="school-journey__progress" aria-label="已到达的流程，可回看材料">
      {SCHOOL_JOURNEY_STEPS.slice(0, highWaterIndex + 1).map((item, index) => item === controller.step
        ? <span className="school-journey__progress-current" aria-current="step" key={item}><span>{String(index + 1).padStart(2, '0')}</span>{stepCopy[item].eyebrow.split(' · ')[1]}</span>
        : <button
          type="button"
          key={item}
          data-school-go={item}
          onClick={() => controller.goTo(item)}
        ><span>{String(index + 1).padStart(2, '0')}</span>{stepCopy[item].eyebrow.split(' · ')[1]}</button>)}
      {highWaterIndex < SCHOOL_JOURNEY_STEPS.length - 1 && <span className="school-journey__progress-rest">尚有 {SCHOOL_JOURNEY_STEPS.length - highWaterIndex - 1} 步未到达</span>}
    </nav>

    <main className="school-journey__body">
      {controller.step === 'memory' && <SchoolMemoryMaterial />}
      {controller.step === 'teacher' && <SchoolTeacherMaterial />}
      {controller.step === 'results' && <SchoolResultsMaterial ranks={controller.resultRanks} />}
      {controller.step === 'notebook' && <SchoolNotebookMaterial />}
      {controller.step === 'compare' && <SchoolSymbolComparison
        manager={manager}
        onClose={() => controller.goTo('notebook')}
        onConfirm={controller.confirmSymbol}
        onContinueToJudgment={controller.continueToJudgment}
      />}
      {controller.step === 'judgment' && <section className="school-journey__judgment" aria-label="已读来源与暂定判断">
        <div className="school-journey__judgment-head">
          <div><span>已读来源</span><h3>三份记录，按来源并列</h3></div>
          <strong>{selectedSources.length} / 3 已收入笔记</strong>
        </div>
        <p className="school-journey__judgment-guide">进入材料时，已读来源会自动收入支持记录；这不会替你选择判断。</p>
        {knownSources.length ? <div className="school-journey__sources">
          {knownSources.map((source) => <article className="school-journey__source" key={source.id} data-evidence-id={source.id}>
            <header><span>{source.label}</span><small>{selectedSources.includes(source.id) ? '已收入支持来源' : '已读'}</small></header>
            <blockquote>{sourceQuote(source.id)}</blockquote>
            <p>{source.summary}</p>
          </article>)}
        </div> : <p className="school-journey__empty-source" role="status">还没有读到学校材料；请回到前面的老师回忆或成绩材料。</p>}

        <section className="school-journey__inference" aria-label="选择暂定判断">
          <div><span>判断边界</span><h3>现有记录能说明什么？</h3></div>
          <p>形状相似和时间先后都不等于已经证明来源或因果。</p>
          <div className="school-journey__inference-options">
            {SCHOOL_INFERENCES.map((inference) => <button
              type="button"
              key={inference.id}
              data-school-inference={inference.id}
              aria-pressed={controller.selectedInference === inference.id}
              disabled={controller.flags.FLAG_A2_SS_MATCH_CONFIRMED === true}
              onClick={() => controller.selectInference(inference.id)}
            >
              <span className="school-journey__inference-mark" aria-hidden="true">{controller.selectedInference === inference.id ? '✓' : ''}</span>
              <span>{inference.label}</span>
            </button>)}
          </div>
        </section>
      </section>}
      {controller.step === 'complete' && <section className="school-journey__complete" aria-label="学校材料整理完成">
        <div className="school-journey__complete-mark" aria-hidden="true">记</div>
        <div>
          <p className="school-journey__source-line">暂定记录已保存</p>
          <h3>时间顺序已记下，原因仍待核查。</h3>
          <p>双 S 图案形状相似；班主任回忆、历次名次与页下致谢留下了时间线索。现有材料没有证明变化的具体原因，也没有确定图案的书写者。</p>
        </div>
      </section>}
    </main>

    {controller.feedback && <p className="school-journey__feedback" role="status" aria-live="polite">{controller.feedback}</p>}
    <footer className="school-journey__actions">
      {previousStep[controller.step] && <button type="button" className="school-journey__back" data-school-go={previousStep[controller.step]} onClick={() => controller.goTo(previousStep[controller.step]!)}>
        回看{stepCopy[previousStep[controller.step]!].eyebrow.split(' · ')[1]}
      </button>}
      {controller.step !== 'compare' && controller.step !== 'judgment' && controller.step !== 'complete' && <button type="button" data-school-action="continue" onClick={controller.continueJourney}>
        {controller.step === 'memory' ? '听听班主任的回忆' : controller.step === 'teacher' ? '继续看成绩记录' : controller.step === 'results' ? '回到小 A 的旧教室' : '核对两处双 S 图案'}
      </button>}
      {controller.step === 'judgment' && <button
        type="button"
        data-action-id="A2_T05_CONFIRM_TIMELINE"
        data-action-state={controller.canConfirmTimeline ? 'ready' : 'blocked'}
        disabled={!controller.canConfirmTimeline}
        onClick={controller.confirmTimeline}
      >记录暂定时间线</button>}
      {controller.step === 'complete' && <button type="button" data-action-id="A2_T05_TO_QIMING" data-action-state="ready" onClick={controller.enterQiming}>前往浏览器核查启明</button>}
    </footer>
  </section>;
}
