import { useRef, useState } from 'react';
import { assetLoader } from '../../../core/assetLoader';
import { messageById } from '../../../data/wechatData';
import { LiquidGlassCursor } from '../../../design/liquidGlass/LiquidGlassCursor';
import { OriginalPhoto } from './SchoolMaterials';
import { placeName, places, type Material, type Place } from './schoolWalk';

const captions: Record<Place, string> = {
  gate: '绕过门卫室，旧教学楼还在原来的方向。',
  yard: '穿过校门，两块栏板分立在广场两边。小月把开学那张合照递过来。',
  notice: '就是这里。照片里两个人身后的玻璃栏，现在贴着新一届的社团招新。',
  honor: '玻璃后面还压着几张旧表。高三那一栏里，你看见了王澳的名字。',
  office: '你敲了敲敞着的门。班主任把手边的一摞作业往里推了推，给你们腾了两个位置。',
  building: '上台阶穿过门厅，就是从前每天走的那条长廊。',
  hall: '沿窗往里走，办公室的门开着。两间旧教室就在隔壁。',
  classroom: '靠窗的座位空着。教室里的资料架上，还留着当年拿出来展览的学习笔记。',
  moon: '小月在后排的窗边停下来。“从我这个位置，刚好能看见他下课从门口经过。”',
  field: '跑道重新铺过了。小月从手机里翻出运动会那天的照片。',
  dorm: '宿舍阳台上晾着校服。远处有人收衣架，金属碰了一声。',
  wash: '拐角那排水池还在。关得不严的水龙头，隔一会儿落下一滴。',
};
const neighbors: Record<Place, Place[]> = {
  gate: ['yard'], yard: ['building', 'field'], notice: ['office', 'honor'], honor: ['notice', 'office'],
  building: ['hall', 'office'], hall: ['office', 'classroom', 'moon', 'wash'], office: ['hall'],
  classroom: ['hall'], moon: ['hall'], wash: ['hall'], field: ['yard'], dorm: ['yard'],
};

type PhotoAction = { label: string; x: number; y: number; run: () => void; id: string };
export function CampusPlace({ place, intro, teacherRead, ranksRead, thanksRead, notebookRead, matched, ready,
  travel, read, journal }: {
  place: Place; intro: boolean; teacherRead: boolean; ranksRead: boolean; thanksRead: boolean;
  notebookRead: boolean; matched: boolean; ready: boolean;
  travel: (place: Place) => void; read: (material: Material) => void; journal: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);
  const scene = places[place];
  const memory = intro || place === 'notice' || place === 'yard' ? 'CHAT_A2_T05_004' : place === 'field' ? 'CHAT_A2_T05_007' : undefined;
  const message = memory ? messageById.get(memory) : undefined;
  const guide = !teacherRead && !ranksRead ? '想知道他什么时候开始变的，可以问班主任。广场另一边还留着当年的光荣榜。'
    : !teacherRead ? '拿成绩单上的时间去问问老师吧。我记得她的办公室在一楼。'
    : !thanksRead ? '老师记得他回来后的样子。光荣榜上那张表，我们再从头到尾看看？'
    : !notebookRead ? '我记得他那本物理笔记还展览过。去他以前的教室看看吧。'
    : !matched ? '你说页边的笔迹眼熟。你手机里还有进山那天拍的照片吧？'
    : '能对得上的先记下来。至于为什么，恐怕还得接着查。';
  const markers: PhotoAction[] = [];
  const mark = (id: string, label: string, x: number, y: number, run: () => void) => markers.push({ id, label, x, y, run });
  if (place === 'yard') {
    mark('notice', '近看左边的栏板', 13, 54, () => travel('notice'));
    mark('honor', '近看右边的红榜', 87, 54, () => travel('honor'));
  }
  if (place === 'office') mark('teacher', ranksRead ? '问老师那几年名次的变化' : '问老师，王澳从什么时候变了', 53, 49, () => read('teacher'));
  if (place === 'honor') mark('results', '看王澳的成绩单', 62, 47, () => read('results'));
  if (place === 'classroom') mark('notebook', '翻开学习笔记', 48, 70, () => read('notebook'));
  return <div className="walk-place">
    <div className="walk-place__photo" ref={photoRef}>
      <img className="scene-background" src={assetLoader.get(scene.imageId)?.src} alt={placeName(place) + '实景'} data-asset-id={scene.imageId} />
      {markers.map(m => <button type="button" className="walk-pin photo-viewport__marker" key={m.id}
        style={{ left: m.x + '%', top: m.y + '%' }} aria-label={m.label} data-school-pin={m.id} onClick={m.run}>
        <i aria-hidden="true" /><span aria-hidden="true">{m.label}</span>
      </button>)}
      {markers.length > 0 && <LiquidGlassCursor hostRef={photoRef} resourceKey={scene.imageId} hotspotTint />}
    </div>
    <aside className="walk-place__notes">
      <p className="walk-place__caption">{captions[place]}</p>
      {message?.assetId && <figure className="walk-print" data-message-id={message.id}>
        <OriginalPhoto assetId={message.assetId} src={assetLoader.get(message.assetId)?.src} alt={message.content}
          label={place === 'field' ? '运动会那天' : '开学那天的宣传栏'} />
        <figcaption>{place === 'field' ? '校运会那天' : '高一开学那天'}<span>小月的相册</span></figcaption>
      </figure>}
      {intro && <p className="walk-quote">“那天他还跟从前一样。你说，他到底是从什么时候变的？”</p>}
      {place === 'notice' && <p className="walk-quote">“想起来了，班主任还在这儿教书。要不去问问她？”</p>}
      {ready && <button className="walk-primary" onClick={journal}>记下两人查到的事</button>}
      <nav className="walk-place__paths" aria-label="从这里出发">
        {(place === 'classroom' && matched && !ready ? [!teacherRead ? 'office' as const : 'honor' as const, ...neighbors[place]] : neighbors[place]).map(key => <button key={key} data-walk-to={key} onClick={() => travel(key)}>
          {key === 'yard' && place === 'gate' ? '进校找找照片里的地方' : '去' + placeName(key)}<span aria-hidden="true"> →</span>
        </button>)}
      </nav>
      {!intro && <div className="walk-companion">
        <button aria-expanded={asking} onClick={() => setAsking(!asking)}>{asking ? '收起对话' : '问问小月'}</button>
        {asking && <p role="status">“{guide}”</p>}
      </div>}
    </aside>
  </div>;
}
