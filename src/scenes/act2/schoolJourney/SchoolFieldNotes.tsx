import { assetLoader } from '../../../core/assetLoader';
import { schoolHotspotById } from '../../../data/act2SchoolData';

const teacher = schoolHotspotById.get('HOTSPOT_A2_T05_TEACHER')!;
const ranks = schoolHotspotById.get('HOTSPOT_A2_T05_RANKS')!;
const thanks = schoolHotspotById.get('HOTSPOT_A2_T05_QIMING_TEXT')!;
const statements = teacher.content!.match(/[^。]+。/g)!;
export const lines = { leave: statements[0], return: statements[1], grades: statements[2] };
const papers = {
  ranks: { title: '历次名次', image: 'IMG_A2_SCHOOL_RANK_RECORD_001', text: ranks.ranks!.join(' → ') },
  thanks: { title: '页脚手写致谢', image: 'IMG_A2_SCHOOL_QIMING_THANKS_001', text: thanks.content! },
};
export type Line = keyof typeof lines;
export type Paper = keyof typeof papers;
export type Excerpts = { line: Line | null; paper: Paper | null };
const observations: Record<Line, Record<Paper, string>> = {
  leave: {
    thanks: '老师说休学两个月，王澳也写了“两个月”。他没在纸上写起止日期，还不能把两段日子画成同一段。',
    ranks: '休学是在高二。这份名次表从高三算起，中间隔了一段。光看这些数，找不到变化开始的那天。',
  },
  return: {
    thanks: '老师见到的是返校后的王澳。至于在启明时是什么样，这两句话里都没有人提到。',
    ranks: '返校以后，他跟同学疏远了。再往后，榜上有他的好名次。成绩表记不下他下课时跟谁说过话。',
  },
  grades: {
    thanks: '老师只说成绩提得快。把这件事和启明放在一起说的，是王澳自己写下的这行感谢。',
    ranks: '老师记得他进步很快。榜上七次名次，从 600 到 20，给这段回忆留下了可以复查的数字。',
  },
};

export function fieldNote({ line, paper }: Excerpts) {
  if (!line || !paper) return null;
  return ['回母校 · 王澳', '班主任：“' + lines[line] + '”', papers[paper].title + '：' + papers[paper].text,
    observations[line][paper]].join('\n');
}

export function SchoolFieldNotes({ picks, choose, keep }: {
  picks: Excerpts; choose: (picks: Excerpts) => void; keep: () => void;
}) {
  return <section className="walk-folio" aria-label="对读走访原件">
    <p className="walk-quote">小月把照片挪到你手边。“你说的是老师哪句话？指给我看看。”</p>
    <div className="walk-folio__spread">
      <section><h3>办公室里记下的话</h3><p className="walk-folio__transcript">
        {(Object.keys(lines) as Line[]).map(id => <button type="button" key={id} data-quote={id}
          aria-pressed={picks.line === id} onClick={() => choose({ ...picks, line: id })}>{lines[id]}</button>)}
      </p></section>
      <section><h3>从光荣榜拍下的两处</h3>
        {(Object.keys(papers) as Paper[]).map(id => <button className="walk-folio__clipping" type="button" key={id} data-paper={id}
          aria-pressed={picks.paper === id} onClick={() => choose({ ...picks, paper: id })}>
          <img src={assetLoader.get(papers[id].image)?.src} alt="" />
          <span><small>{papers[id].title}</small>{papers[id].text}</span>
        </button>)}
      </section>
    </div>
    <div className="walk-folio__margin" aria-live="polite">
      {picks.line && picks.paper ? <><h3>我的批注</h3><p>{observations[picks.line][picks.paper]}</p></>
        : <p>{picks.line ? '把旁边的一处纸面记录放到这句话旁边。' : picks.paper ? '这处记录让你想起老师的哪句话？' : '各点一处，把你想放在一起看的原话和照片划出来。'}</p>}
    </div>
    {picks.line && picks.paper && <button className="walk-primary" data-action-id="A2_T05_CONFIRM_TIMELINE" onClick={keep}>把这两处和批注收进我的笔记</button>}
  </section>;
}

export const leads = {
  center: { question: '他为什么特意写了这行感谢？', answer: '“我也想知道。你看，他把名字写得这么全。照着这个名字找，能找到他们自己怎么说的吧。”',
    image: papers.thanks.image, caption: '光荣榜上的落款', query: '启明青少年成长中心' },
  students: { question: '还有人跟他有过相似的经历吗？', answer: '“运动会那天，他跑完还冲我笑呢。后来的那两个月我没见过他。要是也有人去过那里，我想听听他们自己怎么讲。”',
    image: 'IMG_A2_T05_009', caption: '小月手机里的运动会旧照', query: '启明 经历' },
};
export type Lead = keyof typeof leads;

export function SchoolConversation({ topic, setTopic, search, stay }: {
  topic: Lead | null; setTopic: (topic: Lead) => void; search: (lead: Lead) => void; stay: () => void;
}) {
  const current = topic && leads[topic];
  return <section className="walk-talk" aria-label="和小月谈谈">
    <figure><img src={assetLoader.get(current?.image ?? 'IMG_A2_T05_011')?.src} alt={current?.caption ?? '小月与王澳的高一开学合照'} />
      <figcaption>{current?.caption ?? '小月与王澳，高一开学那天'}</figcaption></figure>
    <div><p className="walk-quote">小月没有收起手机。“名次我看明白了。可他回来的时候，怎么就不怎么说话了呢？”</p>
      <div className="walk-place__paths" role="group" aria-label="想和小月聊什么">
        {(Object.keys(leads) as Lead[]).map(id => <button type="button" key={id} data-school-topic={id} aria-pressed={topic === id}
          onClick={() => setTopic(id)}>{leads[id].question}</button>)}
      </div>
      <div aria-live="polite">{current && <p className="walk-talk__reply"><small>小月</small>{current.answer}</p>}</div>
      {topic && current && <button type="button" className="walk-primary" data-action-id="A2_T05_TO_QIMING" onClick={() => search(topic)}>带着“{current.query}”打开浏览器</button>}
      <button type="button" className="walk-talk__stay" onClick={stay}>我想在学校再走走</button>
    </div>
  </section>;
}
