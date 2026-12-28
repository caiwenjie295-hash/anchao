import { assetLoader } from '../../core/assetLoader';
import type { Act3Hotspot, Act3Lens } from '../../core/types';
import { ComparisonPhoto } from './FieldEvidence';

type MissingObservation = { clueId: string; label: string; explanation?: string };

function MissingObservations({ items, onReview }: { items: MissingObservation[]; onReview: (id: string) => void }) {
  return items.map(({ clueId, label, explanation }) => <li key={clueId} data-missing-clue-id={clueId}>
    <span>{label}</span>
    {explanation ? <small>{explanation}</small>
      : <button type="button" aria-label={`回到 ${label} 的照片`} onClick={event => {
          const panel = event.currentTarget.closest('details');
          if (panel) {
            panel.open = false;
            panel.querySelector('summary')?.focus();
          }
          onReview(clueId);
        }}>回到这张照片</button>}
  </li>);
}

interface FieldNotesProps {
  wide: boolean;
  lens: Act3Lens;
  lensTitle: string;
  lensDescription: string;
  intro: string;
  narrationRead: boolean;
  onRead: () => void;
  showWordLists: boolean;
  inspected: readonly string[];
  missing: MissingObservation[];
  completedRequiredCount: number;
  samePlaceCount: number;
  samePlaceLensIndex: number;
  photoObservationNote: string;
  hotspotLabel: (hotspot: Act3Hotspot) => string;
  hotspotRole: (hotspot: Act3Hotspot) => { value: string; label: string };
  openRelatedMaterial: (clueId: string) => void;
  onLocate: (clueId: string) => void;
}

export function FieldNotes({
  wide, lens, lensTitle, lensDescription, intro, narrationRead, onRead, showWordLists,
  inspected, missing, completedRequiredCount, samePlaceCount, samePlaceLensIndex,
  photoObservationNote, hotspotLabel, hotspotRole, openRelatedMaterial, onLocate,
}: FieldNotesProps) {
  const observedPhotoHotspotCount = lens.hotspots.filter(item => inspected.includes(item.clueId)).length;
  // Current clues are already listed above with a locate button. Don't stack
  // anonymous placeholders for photographs that have not been seen.
  const reviewable = wide ? missing.filter(item => !item.explanation) : missing;
  const comparison = <>
    {showWordLists && <details className="act3-investigation__paper-compare" name={wide ? 'act3-scene-notes' : undefined}>
      <summary>{wide ? '对照词表' : '打开两张词表'}</summary>
      <div className="act3-investigation__paper-compare-content">
        <article><h2>VVaKe</h2><p>蜘蛛、雨伞、白走廊、台灯、风车、曼陀罗</p></article>
        <article><h2>13aCK</h2><p>老鼠、血、草垛、木房子、玫瑰、表</p></article>
        <p>两张词表。含义暂时不明。</p>
      </div>
    </details>}
    {lens.id === 'LENS_A3_T06_008' && <details className="act3-investigation__comparison-record" name={wide ? 'act3-scene-notes' : undefined}>
      <summary>{wide ? '查看旧照' : '打开旧庙照片对照'}</summary>
      <div className="act3-investigation__comparison-record-content">
        <details className="act3-investigation__exterior-photo">
          <summary>查看当时的环境照片</summary>
          <figure>{assetLoader.get('IMG_A1_I_001')?.src ? <img src={assetLoader.get('IMG_A1_I_001')!.src} alt="第一次进山拍下的鸡公岭破庙外景" /> : <div className="act3-investigation__comparison-placeholder">第一次进山时拍下的破庙外景。</div>}<figcaption>第一次进山 · 破庙外景</figcaption></figure>
        </details>
        <aside className="act3-investigation__temple-compare" aria-label="破庙塑像与厨房空神龛照片对照">
          <p className="act3-investigation__compare-note">把这两张照片放在一起看看。</p>
          <ComparisonPhoto assetId="IMG_A1_I_003" alt="第一次进山拍下的破庙塑像" caption="第一次进山 · 庙内塑像" placeholder="第一次进山时，庙里那尊塑像已经残缺，只剩底座和半截身子。" />
          <ComparisonPhoto assetId="IMG_A3_T06_007" alt="厨房尽头空木神龛的石质底座" caption="启明厨房 · 空神龛" placeholder="厨房尽头只剩一座空木神龛，边角积着灰。" />
        </aside>
      </div>
    </details>}
  </>;
  return <div className="act3-investigation__photo-overlay" data-photo-control>
    <details
      key={lens.id}
      className="act3-investigation__narration"
      name="act3-scene-notes"
      onToggle={event => { if (event.currentTarget.open && !narrationRead) onRead(); }}
    >
      <summary aria-label={narrationRead ? '现场旁白' : '现场旁白，未读'}>
        {wide && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M2 10v4m5-8v12m5-16v20m5-15v10m5-8v6" />
        </svg>}
        现场旁白{!narrationRead && <span className="act3-investigation__narration-unread" aria-hidden="true" />}
      </summary>
      <div className="act3-investigation__narration-panel">
        <h2>{lensTitle}</h2>
        <p>{lensDescription}</p>
        <p>{intro}</p>
      </div>
    </details>
    <details className="act3-investigation__field-record" name="act3-scene-notes">
      <summary>{wide ? <>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M5 3h15v18H5zM2 7h6m-6 5h6m-6 5h6m3-10h6m-6 4h5" />
        </svg>
        现场记录 <span className="field-notes__count">{observedPhotoHotspotCount} / {lens.hotspots.length}</span></> : '现场记录与阶段观察'}</summary>
      <div className="act3-investigation__field-record-panel">
        <aside className="act3-investigation__observation-progress" aria-label="现场观察进度">
          <div className="act3-investigation__progress-counts">
            <p><strong>本阶段必需观察</strong><span>{completedRequiredCount} / {completedRequiredCount + missing.length}</span></p>
            <p><strong>当前照片已观察</strong><span>{observedPhotoHotspotCount} / {lens.hotspots.length}</span></p>
            {samePlaceCount > 1 && <p><strong>同名现场照片</strong><span>{samePlaceLensIndex} / {samePlaceCount}</span></p>}
          </div>
          <ul className="act3-investigation__photo-status" aria-label="当前照片观察状态">
            {lens.hotspots.map((hotspot) => {
              const known = inspected.includes(hotspot.clueId);
              const role = hotspotRole(hotspot);
              return <li key={hotspot.clueId} data-observation-clue-id={hotspot.clueId} data-observation-role={role.value} data-observation-state={known ? 'observed' : 'pending'}>
                <span>{hotspotLabel(hotspot)}</span><small className="act3-investigation__observation-role">{role.label}</small>{wide && !known
                      ? <button type="button" className="field-notes__locate" aria-label={`在画面中定位：${hotspotLabel(hotspot)}`}
                          onClick={event => {
                            const panel = event.currentTarget.closest('details');
                            if (panel) panel.open = false;
                            onLocate(hotspot.clueId);
                          }}>定位</button>
                      : <strong>{known ? '已观察' : '待观察'}</strong>}
              </li>;
            })}
          </ul>
          <p className="act3-investigation__photo-observation-note">{photoObservationNote}</p>
          {reviewable.length > 0 && <section className="act3-investigation__missing-required" aria-label="本阶段仍缺的必需观察">
            <h2>{wide ? '可回看的照片' : '本阶段仍缺的必需观察'}</h2>
            <ul>
              <MissingObservations items={reviewable} onReview={openRelatedMaterial} />
            </ul>
          </section>}
        </aside>
        {!wide && comparison}
      </div>
    </details>
    {wide && comparison}
  </div>;
}
