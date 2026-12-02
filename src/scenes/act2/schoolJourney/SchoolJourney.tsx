import { useEffect, useRef } from 'react';
import type { StateManager } from '../../../core/stateManager';
import type { Act2SchoolEvidenceId } from '../../../core/types';
import { SchoolSymbolComparison } from '../SchoolSymbolComparison';
import { SCHOOL_INFERENCES, SCHOOL_JOURNEY_STEPS, SCHOOL_SOURCE_DETAILS, type SchoolJourneyStep } from './schoolJourneyModel';
import { SchoolMemoryMaterial, SchoolNotebookMaterial, SchoolResultsMaterial, SchoolTeacherMaterial } from './SchoolMaterials';
import { useSchoolJourneyController } from './useSchoolJourneyController';
import './schoolJourney.css';

const materials: Record<SchoolJourneyStep, { label: string; title: string }> = {
  memory: { label: '旧照片', title: '小 A 的开学照和运动会' },
  teacher: { label: '老师口述', title: '班主任记得的那两个月' },
  results: { label: '成绩单', title: '成绩单与页下落款' },
  notebook: { label: '笔记', title: '小 A 留在教室的笔记' },
  compare: { label: '图案核对', title: '核对两处双 S' },
  judgment: { label: '暂定判断', title: '这些记录能说明到哪一步？' },
  complete: { label: '调查记录', title: '学校资料已记入调查记录' },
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
  const material = materials[controller.step];
  const knownSources = SCHOOL_SOURCE_DETAILS.filter((source) => controller.flags[source.flag] === true);

  useEffect(() => {
    const heading = headingRef.current;
    const scene = heading?.closest<HTMLElement>('.investigation-shell__scene');
    if (scene) scene.scrollTop = 0;
    heading?.focus({ preventScroll: true });
  }, [controller.step]);

  return <section className="school-journey" aria-label="高中变化调查" data-school-step={controller.step}>
    <nav className="school-journey__progress" aria-label="高中档案目录">
      {SCHOOL_JOURNEY_STEPS.slice(0, highWaterIndex + 1).map((item) => item === controller.step
        ? <span className="school-journey__progress-current" aria-current="page" key={item}>{materials[item].label}</span>
        : <button
          type="button"
          key={item}
          data-school-go={item}
          onClick={() => controller.goTo(item)}
        >{materials[item].label}</button>)}
    </nav>
    <header className="school-journey__heading"><h2 ref={headingRef} tabIndex={-1}>{material.title}</h2></header>

    <div className="school-journey__body">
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
          <h3>已读材料</h3>
        </div>
        {knownSources.length ? <div className="school-journey__sources">
          {knownSources.map((source) => <article className="school-journey__source" key={source.id} data-evidence-id={source.id}>
            <header>{source.label}</header>
            <blockquote>{sourceQuote(source.id)}</blockquote>
            <p>{source.summary}</p>
          </article>)}
        </div> : <p className="school-journey__empty-source" role="status">还没有读到学校材料；请回到前面的老师回忆或成绩材料。</p>}

        <section className="school-journey__inference" aria-label="选择暂定判断">
          <h3>选择暂定结论</h3>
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
    </div>

    {controller.feedback && <p className="school-journey__feedback" role="status" aria-live="polite">{controller.feedback}</p>}
    {controller.step !== 'compare' && <footer className="school-journey__actions">
      {controller.step !== 'judgment' && controller.step !== 'complete' && <button type="button" data-school-action="continue" onClick={controller.continueJourney}>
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
    </footer>}
  </section>;
}
