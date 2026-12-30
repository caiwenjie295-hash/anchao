import { useState } from 'react';
import type { Act3ActiveStage, Act3Lens } from '../../../../core/types';
import { assetLoader } from '../../../../core/assetLoader';
import { act3DetailImageIdForClue, act3StageDoc } from '../../../../data/act3Data';
import { act3ComparisonPhotoDetailAssetId } from '../../../../data/act3ComparisonPhotoDetails';
import { InvestigationDetail } from '../../../../components/investigation/InvestigationDetail';
import { fullScenePhoto } from '../../../../design/photoInteractions/wideScenePhoto';
import { playSiteCue } from '../../../../media/siteSound';
import './evidence.css';

interface Props {
  stage: Act3ActiveStage;
  detail: Act3Lens | 'notes';
  found: string[];
  hotspot: number;
  onClose: () => void;
  onObserve: (number: number) => void;
  fallbackFocus: () => HTMLElement | null;
}

const stages: Act3ActiveStage[] = ['T00','T01','T02','T03','T04','T05','T06','T07'];
const entries = stages.flatMap(stage => act3StageDoc(stage).lenses.flatMap(lens =>
  lens.hotspots.map(clue => ({ stage, lens, clue }))));
type Entry = typeof entries[number];
const byId = new Map(entries.map(entry => [entry.clue.clueId, entry]));
const papers = [
  { id: 'CLUE_A3_T04_VVAKE_PAPER', name: 'VVaKe', words: '蜘蛛、雨伞、白走廊、台灯、风车、曼陀罗' },
  { id: 'CLUE_A3_T05_13ACK_PAPER', name: '13aCK', words: '老鼠、血、草垛、木房子、玫瑰、表' },
];
const shrine = 'CLUE_A3_T06_TEMPLE_COMPARE';
const gate = 'CLUE_A3_T01_SIGN_REVEALED';
const board = 'CLUE_A3_T02_BLACKBOARD';
const scratch = 'CLUE_A3_T02_SS_SCRATCH';

function titleOf({ lens, clue }: Entry) {
  return lens.hotspots.length > 1 ? clue.label : lens.title;
}

function Photo({ id, alt, crop = false }: { id: string; alt: string; crop?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const src = (crop && fullScenePhoto(id)) || assetLoader.get(id)?.src;
  if (!src || failed) return <div className="we-fallback" role="status">
    {alt} · 照片暂不可用
    {src && <button onClick={event => {
      event.currentTarget.closest('[role="dialog"]')?.querySelector<HTMLButtonElement>('header button')?.focus();
      setAttempt(n => n + 1);
      setFailed(false);
    }}>重试加载照片</button>}
  </div>;
  return <div className={crop ? 'walk-board' : 'we-image'}>
    <img key={attempt} src={src} data-asset-id={id} alt={alt} onError={() => setFailed(true)} />
    {id === 'IMG_A3_DETAIL_T04_SIGN' && <span aria-hidden="true">值班表</span>}
  </div>;
}

type Enlargement = { id: string; title: string };
const comparisons = [
  { id: 'IMG_A1_I_003', title: '第一次进山 · 庙内塑像' },
  { id: 'IMG_A3_T06_007', title: '启明厨房 · 空神龛' },
];

function Temple({ enlarge }: { enlarge: (photo: Enlargement) => void }) {
  return <>
    <div className="we-pair">
      {comparisons.map(({ id, title }) => <figure key={id}>
        <Photo id={id} alt={title}/>
        <figcaption>{title}<button data-zoom={id} aria-label={'放大查看' + title}
          onClick={() => enlarge({ id: act3ComparisonPhotoDetailAssetId(id) ?? id, title })}>放大查看</button></figcaption>
      </figure>)}
    </div>
    <button onClick={() => enlarge({ id: 'IMG_A1_I_001', title: '第一次进山 · 破庙外景' })}>查看当时的环境照片</button>
  </>;
}

function Lists() {
  return <>
    <div className="we-pair" data-comparison="words">
      {papers.map(paper => <figure key={paper.id}>
        <Photo id={act3DetailImageIdForClue(paper.id)!} alt={paper.name + '纸片'}/>
        <figcaption><strong>{paper.name}</strong>{paper.words}</figcaption>
      </figure>)}
    </div>
    <p>两张词表。含义暂时不明。</p>
  </>;
}

export function WalkEvidence({ stage, detail, found, hotspot, onClose, onObserve, fallbackFocus }: Props) {
  // A read-only journal never focuses a lens through StateManager.
  const [review, setReview] = useState<Entry>();
  const [lists, setLists] = useState(false);
  const [zoom, setZoom] = useState<Enlargement>();
  const records = [...new Set(found)].reverse().flatMap(id => {
    const entry = byId.get(id);
    return entry && entry.stage <= stage ? [entry] : [];
  });
  const paired = stage >= 'T05' && papers.every(item => found.includes(item.id));
  const lens = review?.lens ?? (detail === 'notes' ? undefined : detail);
  const clue = review?.clue ?? lens?.hotspots[hotspot];
  const id = clue?.clueId;
  const current = id && byId.get(id);
  const title = zoom?.title ?? (lists ? '对照词表' : current ? titleOf(current) : lens?.title ?? '现场记录');
  const asset = id && id !== board ? act3DetailImageIdForClue(id) : undefined;
  const paper = papers.find(item => item.id === id);
  const compare = <button data-compare="words" onClick={() => { playSiteCue('paper'); setLists(true); }}>对照词表</button>;
  function reread(entry: Entry) {
    playSiteCue('paper');
    setReview(entry);
  }
  const back = zoom ? () => setZoom(undefined) : lists ? () => setLists(false)
    : review ? () => setReview(undefined) : undefined;
  // InvestigationDetail animates its own exit. Each depth needs its own exit state.
  return <InvestigationDetail key={zoom?.id ?? (lists ? 'lists' : id ?? lens?.id ?? 'notes')}
    title={title} fallbackFocus={fallbackFocus} onClose={back ?? onClose}
    closeLabel={back ? zoom ? '返回对照' : lists && lens ? '返回纸片' : '返回记录' : '关闭特写，返回现场'}>
    {zoom ? <div className="walk-evidence we-zoom"><Photo id={zoom.id} alt={zoom.title}/></div>
      : lists ? <div className="walk-evidence"><Lists/></div>
      : !lens ? <div className="walk-notes">
        {paired && compare}
        {!records.length && <p>还没有记录。走近现场的物件，按 E 查看。</p>}
        {records.map(item => <button key={item.clue.clueId} data-record={item.clue.clueId}
          className="we-row" onClick={() => reread(item)}>
          <strong>{titleOf(item)}</strong><span>{item.clue.observation}</span>
        </button>)}
      </div> : <div className="walk-evidence" data-evidence={id ?? lens.id}>
        {id === shrine ? <Temple enlarge={photo => { playSiteCue('clue'); setZoom(photo); }}/>
          : id === gate ? <div className="we-pair">
            <figure><Photo id={asset ?? lens.assetId} alt="右柱露出的启明标牌"/><figcaption>现场近照 · 右柱</figcaption></figure>
            <figure><Photo id="IMG_A2_T07_001" alt="旧宣传合影上的铁门和两侧立柱"/><figcaption>旧宣传合影 · 校门与立柱</figcaption></figure>
          </div> : <Photo id={asset ?? lens.assetId} alt={title} crop={id === board}/>}
        {paper && <div className="we-transcript"><strong>{paper.name}</strong>{paper.words}</div>}
        <p>{clue?.observation ?? lens.description}</p>
        {id === 'CLUE_A3_T07_XIAOYUE_MEMORY' && <p className="we-memory">她蹲下身，轻轻拉了拉鞋带。</p>}
        {id === board && (!review || found.includes(scratch)) && <button onClick={() =>
          review ? reread(byId.get(scratch)!) : onObserve(4)}>仔细看划痕</button>}
        {paper && paired && compare}
      </div>}
  </InvestigationDetail>;
}
