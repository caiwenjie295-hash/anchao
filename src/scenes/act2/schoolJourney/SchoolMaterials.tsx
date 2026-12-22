import { useLayoutEffect, useRef, useState } from 'react';
import { assetLoader } from '../../../core/assetLoader';
import { act2School, schoolHotspotById } from '../../../data/act2SchoolData';
export function OriginalPhoto({ assetId, src, alt, label }: { assetId: string; src?: string; alt: string; label: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  const [scale, setScale] = useState(1);
  const available = Boolean(src && !failed);
  return <div className="school-journey__original" data-asset-id={assetId}>
    {available ? <button
      ref={triggerRef}
      className="school-journey__original-open"
      type="button"
      aria-label={`放大查看：${label}`}
      onClick={() => { setScale(1); dialogRef.current?.showModal(); }}
    >
      <img src={src} alt={alt} onError={() => setFailed(true)} />
      <span>放大原件</span>
    </button> : <p className="school-journey__original-fallback" role="status">{label}原件暂时无法显示；下方文字转录仍可阅读。</p>}
    <dialog
      ref={dialogRef}
      className="school-journey__image-dialog"
      aria-label={`${label}原件`}
      onCancel={(event) => { event.preventDefault(); dialogRef.current?.close(); triggerRef.current?.focus(); }}
      onClose={() => triggerRef.current?.focus()}
      onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current?.close(); }}
    >
      <header><strong>{label} · 原件</strong><button type="button" aria-label="关闭原件" onClick={() => dialogRef.current?.close()}>关闭 ×</button></header>
      {available ? <>
        <label className="school-journey__image-scale">图片大小 <span>{Math.round(scale * 100)}%</span><input aria-label={`${label}原件缩放`} type="range" min="0.65" max="2" step="0.05" value={scale} onChange={(event) => setScale(Number(event.target.value))} /></label>
        <div className="school-journey__image-stage"><img src={src} alt={alt} onError={() => setFailed(true)} style={{ width: `${Math.round(680 * scale)}px` }} /></div>
      </> : <p role="status">原件暂时无法显示；请阅读页面中的文字转录。</p>}
    </dialog>
  </div>;
}

export function SchoolTeacherMaterial({ sawRanks }: { sawRanks: boolean }) {
  const teacher = schoolHotspotById.get('HOTSPOT_A2_T05_TEACHER')!;
  return <article className="school-journey__teacher-material" data-evidence-id="teacher-account" aria-label="班主任的回忆">
    <div>
      <p className="school-journey__source-line">班主任</p>
      <p className="walk-question">{sawRanks ? '“老师，我看到光荣榜上他的名次升得很快。那阵子他在班里是什么样？”' : '“老师，您记得王澳从什么时候开始不太和大家来往吗？”'}</p>
      <blockquote>{teacher.content}</blockquote>
      <p className="school-journey__source-footnote">这是对时间顺序与返校表现的回忆，没有说明休学的原因。</p>
    </div>
  </article>;
}

// The same ordered values drive both the ink line and the accessible transcription.
function RankTrend({ ranks }: { ranks: number[] }) {
  const best = Math.min(...ranks);
  const range = Math.max(1, Math.max(...ranks) - best);
  const points = ranks.map((rank, index) => [index * 100 + 50, 10 + 80 * (rank - best) / range]);
  return <svg className="rank-trend" aria-hidden="true" viewBox={`0 0 ${ranks.length * 100} 100`} preserveAspectRatio="none">
    {points.map(([x, y]) => <line key={x} x1={x} x2={x} y1={y} y2="100" strokeDasharray="2 3" opacity=".5" />)}
    <polyline points={points.map(point => point.join(',')).join(' ')} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    {points.map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" />)}
  </svg>;
}

export function SchoolResultsMaterial({ ranks, thanksRead, readThanks }: { ranks: number[]; thanksRead: boolean; readThanks: () => void }) {
  const thanksRef = useRef<HTMLElement>(null);
  const wasRead = useRef(thanksRead);
  useLayoutEffect(() => {
    if (thanksRead && !wasRead.current) {
      thanksRef.current?.scrollIntoView?.({ block: 'center' });
      thanksRef.current?.focus({ preventScroll: true });
    }
    wasRead.current = thanksRead;
  }, [thanksRead]);

  const rankRecord = assetLoader.get('IMG_A2_SCHOOL_RANK_RECORD_001')?.src;
  const qimingThanks = assetLoader.get('IMG_A2_SCHOOL_QIMING_THANKS_001')?.src;
  const rankAlt = '手写高三年级阶段成绩记录，姓名王澳，七次名次依次为600、400、300、130、88、53、20。';
  const thanksText = schoolHotspotById.get('HOTSPOT_A2_T05_QIMING_TEXT')!.content!;
  return <article className="school-journey__results-document" aria-label="成绩表的名次记录与页下落款">
    <section className="school-journey__results-ranks" aria-label="名次记录">
      <figure className="school-journey__results-original">
        <OriginalPhoto assetId="IMG_A2_SCHOOL_RANK_RECORD_001" src={rankRecord} alt={rankAlt} label="高三年级阶段成绩记录" />
        <figcaption>手写成绩单</figcaption>
      </figure>
      <div className="school-journey__results-copy">
        <p className="school-journey__source-line">高三年级阶段成绩记录 · 王澳</p>
        <div data-school-ranks aria-label="七次名次转录">
          <RankTrend ranks={ranks} />
          <ol>{ranks.map((rank, index) => <li key={`${rank}-${index}`}><span>第 {index + 1} 次</span><strong>{rank}</strong></li>)}</ol>
        </div>
        <p className="school-journey__source-footnote">数字越小，名次越靠前。原件与转录按记录顺序并列。</p>
      </div>
    </section>
    {!thanksRead ? <button className="walk-paper-fold" data-school-action="thanks" onClick={readThanks}>往下看，页脚还有一行手写字 ↓</button> : <>
    <div className="school-journey__document-divider"><span>同份材料的页下文字</span></div>
    <section ref={thanksRef} tabIndex={-1} className="school-journey__results-thanks" data-evidence-id="qiming-thankyou" aria-label="成绩表下方的感谢文字">
      <figure className="school-journey__thanks-original">
        <OriginalPhoto assetId="IMG_A2_SCHOOL_QIMING_THANKS_001" src={qimingThanks} alt={`手写感谢文字：${thanksText}`} label="成绩表下方的感谢文字" />
        <figcaption>页下落款</figcaption>
      </figure>
      <blockquote>{thanksText}</blockquote>
    </section>
    <p className="school-journey__document-caveat">记录写下了名次变化和感谢对象；这页没有说明休学的具体原因，也没有证明变化由谁造成。</p></>}
  </article>;
}

export function SchoolNotebookMaterial() {
  const notebook = assetLoader.get('IMG_A2_SCHOOL_NOTE_001')?.src;
  const detail = assetLoader.get('IMG_A2_SCHOOL_NOTE_DETAIL_001')?.src;
  return <article className="school-journey__notebook-document" data-evidence-id="school-note" aria-label="小 A 旧教室里的学习笔记">
    <div className="school-journey__notebook-paper" data-asset-id="IMG_A2_SCHOOL_NOTE_001">
      {notebook ? <img src={notebook} alt="小 A 旧教室里的学习笔记原页" /> : <div className="school-journey__notebook-transcript"><strong>{act2School.notebookPage.heading}</strong>{act2School.notebookPage.lines.map((line) => <span key={line}>{line}</span>)}</div>}
    </div>
    {detail && <figure className="school-journey__notebook-detail" data-asset-id="IMG_A2_SCHOOL_NOTE_DETAIL_001"><img src={detail} alt="学习笔记页边双 S 符号的局部照片" /><figcaption>笔记页边的双 S 记号</figcaption></figure>}
    <div className="school-journey__notebook-copy">
      <span>旧教室 · 展示过的学习资料</span>
      <h3>{act2School.notebookPage.heading}</h3>
      {act2School.notebookPage.lines.map((line) => <p key={line}>{line}</p>)}
      <blockquote>{schoolHotspotById.get('HOTSPOT_A2_T05_SCHOLAR_NOTE')?.content}</blockquote>
    </div>
  </article>;
}
