import { useRef, useState } from 'react';
import { assetLoader } from '../../../core/assetLoader';
import { act2School, schoolHotspotById } from '../../../data/act2SchoolData';
import { messageById, SELF_CONTACT_ID } from '../../../data/wechatData';

const memoryMessages = ['CHAT_A2_T05_003', 'CHAT_A2_T05_012', 'CHAT_A2_T05_013', 'CHAT_A2_T05_015']
  .map((id) => messageById.get(id))
  .filter((message): message is NonNullable<typeof message> => Boolean(message));
const memoryPhotos = ['CHAT_A2_T05_004', 'CHAT_A2_T05_007']
  .map((id) => messageById.get(id))
  .filter((message): message is NonNullable<typeof message> => Boolean(message && message.kind === 'image' && message.assetId));

function OriginalPhoto({ assetId, src, alt, label }: { assetId: string; src?: string; alt: string; label: string }) {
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

export function SchoolMemoryMaterial() {
  return <div className="school-journey__memory">
    <section className="school-journey__memory-records" aria-label="小月和我的原始聊天">
      <div className="school-journey__chat-photo-list">
        {memoryPhotos.map((message) => {
          const photo = assetLoader.get(message.assetId!)?.src;
          return <figure className="school-journey__memory-photo" data-message-id={message.id} key={message.id}>
            {photo ? <img src={photo} alt={message.title} /> : <div role="img" aria-label={message.title}>{message.content}</div>}
            <figcaption><strong>{message.title}</strong><span>{message.content}</span></figcaption>
          </figure>;
        })}
      </div>
      <div className="school-journey__memory-chat">
        {memoryMessages.map((message) => <blockquote data-message-id={message.id} key={message.id}>
          <span>{message.senderId === SELF_CONTACT_ID ? '我' : '小月'}</span>
          <p>{message.content}</p>
        </blockquote>)}
      </div>
    </section>
    <aside className="school-journey__memory-note">
      <span>当时的印象</span>
      <p>照片与聊天里留着运动会和开学时的样子。下一步，可以听听老师记得的那段休学和返校。</p>
    </aside>
  </div>;
}

export function SchoolTeacherMaterial() {
  const teacher = schoolHotspotById.get('HOTSPOT_A2_T05_TEACHER')!;
  return <article className="school-journey__teacher-material" data-evidence-id="teacher-account" aria-label="班主任的回忆">
    <div className="school-journey__teacher-seal" aria-hidden="true">校<br />史</div>
    <div>
      <p className="school-journey__source-line">班主任 · 办公室回忆</p>
      <blockquote>{teacher.content}</blockquote>
      <p className="school-journey__source-footnote">这是对时间顺序与返校表现的回忆，没有说明休学的原因。</p>
    </div>
  </article>;
}

export function SchoolResultsMaterial({ ranks }: { ranks: number[] }) {
  const rankRecord = assetLoader.get('IMG_A2_SCHOOL_RANK_RECORD_001')?.src;
  const qimingThanks = assetLoader.get('IMG_A2_SCHOOL_QIMING_THANKS_001')?.src;
  const rankAlt = '手写高三年级阶段成绩记录，姓名王澳，七次名次依次为600、400、300、130、88、53、20。';
  const thanksText = schoolHotspotById.get('HOTSPOT_A2_T05_QIMING_TEXT')!.content!;
  return <article className="school-journey__results-document" aria-label="成绩表的名次记录与页下落款">
    <header className="school-journey__document-head">
      <div><span>光荣榜 · 原始材料</span><h3>历次成绩记录与页下致谢</h3></div>
      <span className="school-journey__document-mark">T05 / 记录页</span>
    </header>
    <section className="school-journey__results-ranks" aria-label="名次记录">
      <div className="school-journey__results-copy">
        <p className="school-journey__source-line">高三年级阶段成绩记录 · 王澳</p>
        <div data-school-ranks aria-label="七次名次转录">
          <ol>{ranks.map((rank, index) => <li key={`${rank}-${index}`}><span>第 {index + 1} 次</span><strong>{rank}</strong></li>)}</ol>
        </div>
        <p className="school-journey__source-footnote">数字越小，名次越靠前。原件与转录按记录顺序并列。</p>
      </div>
      <figure className="school-journey__results-original">
        <OriginalPhoto assetId="IMG_A2_SCHOOL_RANK_RECORD_001" src={rankRecord} alt={rankAlt} label="高三年级阶段成绩记录" />
        <figcaption>原件一 · 名次记录</figcaption>
      </figure>
    </section>
    <div className="school-journey__document-divider"><span>同份材料的页下文字</span></div>
    <section className="school-journey__results-thanks" data-evidence-id="qiming-thankyou" aria-label="成绩表下方的感谢文字">
      <figure className="school-journey__thanks-original">
        <OriginalPhoto assetId="IMG_A2_SCHOOL_QIMING_THANKS_001" src={qimingThanks} alt={`手写感谢文字：${thanksText}`} label="成绩表下方的感谢文字" />
        <figcaption>原件二 · 页下落款</figcaption>
      </figure>
      <blockquote>{thanksText}</blockquote>
    </section>
    <p className="school-journey__document-caveat">记录写下了名次变化和感谢对象；这页没有说明休学的具体原因，也没有证明变化由谁造成。</p>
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
