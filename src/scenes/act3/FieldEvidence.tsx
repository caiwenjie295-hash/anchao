import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { assetLoader } from '../../core/assetLoader';
import type { Act3ActiveStage, Act3Hotspot, Act3Lens } from '../../core/types';
import { InvestigationDetail } from '../../components/investigation/InvestigationDetail';
import { PolaroidPhoto } from '../../design/photoInteractions/PolaroidPhoto';
import { act3PhotoLayout } from '../../data/act3PhotoLayout';
import { act3ComparisonPhotoDetailAssetId } from '../../data/act3ComparisonPhotoDetails';
import { act3DetailImageIdForClue } from '../../data/act3Data';

export function ComparisonPhoto({ assetId, alt, caption, placeholder }: { assetId: string; alt: string; caption: string; placeholder: string }) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [detailImageFailed, setDetailImageFailed] = useState(false);
  const zoomTrigger = useRef<HTMLButtonElement>(null);
  const src = assetLoader.get(assetId)?.src;
  const detailAssetId = act3ComparisonPhotoDetailAssetId(assetId);
  const detailSource = detailAssetId ? assetLoader.get(detailAssetId)?.src : undefined;
  const detail = zoomOpen && detailAssetId && typeof document !== 'undefined' ? createPortal(
    <InvestigationDetail title={caption} onClose={() => setZoomOpen(false)} fallbackFocus={() => zoomTrigger.current}>
      {detailSource && !detailImageFailed
        ? <img className="act3-investigation__comparison-zoom" src={detailSource} alt={alt} onError={() => setDetailImageFailed(true)} />
        : <p className="act3-investigation__comparison-zoom-fallback" role="status">{alt}的独立放大近景暂不可用。</p>}
    </InvestigationDetail>,
    document.body,
  ) : null;
  return <>
    <figure>
      {src ? <img src={src} alt={alt} /> : <div className="act3-investigation__comparison-placeholder">{placeholder}</div>}
      <figcaption>{caption}</figcaption>
      <button ref={zoomTrigger} type="button" disabled={!src || !detailAssetId} onClick={() => setZoomOpen(true)}>放大查看</button>
    </figure>
    {detail}
  </>;
}

const PAPER_TRANSCRIPTS: Record<string, { title: string; alt: string; lines: string[]; note: string }> = {
  CLUE_A3_T04_VVAKE_PAPER: {
    title: 'VVaKe', alt: '档案室发现的 VVaKe 纸片近景',
    lines: ['蜘蛛', '雨伞', '白走廊', '台灯', '风车', '曼陀罗'],
    note: '上方文字按纸片上能辨认的内容抄录；这些词之间的对应关系仍不清楚。',
  },
  CLUE_A3_T05_13ACK_PAPER: {
    title: '13aCK', alt: '广播室发现的 13aCK 纸片近景',
    lines: ['老鼠', '血', '草垛', '木房子', '玫瑰', '表'],
    note: '上方文字按纸片上能辨认的内容抄录；它与前一张纸的对应关系尚未确认。',
  },
};

export function ClueDetailEvidence({ stage, hotspot, lens, sceneSrc, photoPoint }: { stage: Act3ActiveStage; hotspot: Act3Hotspot; lens: Act3Lens; sceneSrc?: string; photoPoint?: { x: number; y: number } }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const paper = PAPER_TRANSCRIPTS[hotspot.clueId];
  const assetId = act3DetailImageIdForClue(hotspot.clueId);
  const asset = assetId ? assetLoader.get(assetId) : undefined;
  const compareSign = hotspot.clueId === 'CLUE_A3_T01_SIGN_REVEALED';
  const oldGatePhoto = compareSign ? assetLoader.get('IMG_A2_T07_001')?.src : undefined;
  useEffect(() => { setFailed(false); setRetry(0); }, [hotspot.clueId, assetId, sceneSrc]);
  const caption = compareSign ? '现场近照 · 右柱露出的「启明」' : paper ? `${paper.title}纸片 · 实物细节` : stage === 'T06' && hotspot.clueId === 'CLUE_A3_T06_EMPTY_BASE' ? '空神龛底座 · 近景' : `${hotspot.label} · 独立细节`;
  const point = photoPoint ?? act3PhotoLayout[lens.id]?.[hotspot.clueId] ?? { x: .5, y: .5 };
  return <div className={`act3-investigation__detail-evidence${oldGatePhoto && !failed ? ' act3-investigation__detail-evidence--gate-pair' : ''}`} data-asset-id={assetId}>
    {asset?.src && !failed ? <PolaroidPhoto className="act3-investigation__detail-photo" caption={caption}>
      {hotspot.clueId === 'CLUE_A3_T04_SIGN'
        ? <div className="act3-investigation__sign-detail">
          <img src={`${asset.src}${retry ? `${asset.src.includes('?') ? '&' : '?'}retry=${retry}` : ''}`} alt={paper?.alt ?? `${hotspot.label}的独立照片细节`} onError={() => setFailed(true)} />
          <span aria-hidden="true">值班表</span>
        </div>
        : <img src={`${asset.src}${retry ? `${asset.src.includes('?') ? '&' : '?'}retry=${retry}` : ''}`} alt={paper?.alt ?? `${hotspot.label}的独立照片细节`} onError={() => setFailed(true)} />}
    </PolaroidPhoto> : sceneSrc && !failed ? <PolaroidPhoto className="act3-investigation__detail-photo scene-clue-focus__image--crop" caption={`${hotspot.label} · 现场照片裁切`}>
      <img src={`${sceneSrc}${retry ? `${sceneSrc.includes('?') ? '&' : '?'}retry=${retry}` : ''}`} alt={`${hotspot.label}所在位置的现场照片局部`} style={{ transform: `translate(${(0.5 - point.x) * 225}%, ${(0.5 - point.y) * 225}%) scale(2.25)` }} onError={() => setFailed(true)} />
    </PolaroidPhoto> : <div className="act3-investigation__comparison-placeholder" role="status">{hotspot.observation ?? hotspot.label}（照片暂不可用）</div>}
    {oldGatePhoto && !failed && <PolaroidPhoto className="act3-investigation__detail-photo act3-investigation__old-gate" caption="旧宣传合影 · 校门与立柱">
      <img src={oldGatePhoto} alt="旧宣传合影上的铁门和两侧立柱" />
    </PolaroidPhoto>}
    {failed && <div className="scene-clue-focus__image-fallback" role="status">
      <p>照片暂时无法显示，观察文字仍可阅读。</p>
      {(asset?.src || sceneSrc) && <button type="button" onClick={event => {
        // The retry control disappears on success. Keep Esc and Tab inside the dialog.
        event.currentTarget.closest('[role="dialog"]')?.querySelector<HTMLButtonElement>('.investigation-detail__header button')
          ?.focus({ preventScroll: true });
        setFailed(false);
        setRetry(attempt => attempt + 1);
      }}>重试加载照片</button>}
    </div>}
    {paper && <div className="act3-investigation__paper-transcript" aria-label={`${paper.title}纸片可辨文字`}>
      <h3>纸面文字</h3>
      <strong>{paper.title}</strong>
      <ul>{paper.lines.map((line) => <li key={line}>{line}</li>)}</ul>
      <p>{paper.note}</p>
    </div>}
  </div>;
}
