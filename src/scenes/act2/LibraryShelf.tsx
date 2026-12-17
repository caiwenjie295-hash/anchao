import { librarySections, libraryVolumes, librarySectionById } from '../../data/act2LibraryData';

const volumeBySection = new Map(libraryVolumes.map((volume) => [volume.sectionId, volume]));

export const isLibraryVolumePullable = (volumeId: string, lockedVolumeIds: readonly string[] = []): boolean =>
  libraryVolumes.some((volume) => volume.id === volumeId) && !lockedVolumeIds.includes(volumeId);

const SPINE_CALL_MARKS: Record<string, string> = {
  VOLUME_A2_T03_001: '地·一',
  VOLUME_A2_T03_002: '传·九',
  VOLUME_A2_T03_003: '祠·四',
};

/** 展示层把半角 XX 收成竖排合体，不改数据文字。 */
export function VerticalCluster({ text, className, id }: { text: string; className?: string; id?: string }) {
  const parts = text.split(/(XX)/g);
  return (
    <span id={id} className={className}>
      {parts.map((part, index) => (
        part === 'XX'
          ? <span key={index} className="act2-library__letter-cluster">XX</span>
          : <span key={index}>{part}</span>
      ))}
    </span>
  );
}

interface LibraryShelfProps {
  activeSectionId: string | null;
  lockedVolumeIds: readonly string[];
  visitSection: (sectionId: string) => void;
  openVolume: (volumeId: string) => void;
  leaveShelf: () => void;
}

/** Choosing a tab previews the catalog. Only an explicit pull opens a book. */
export function LibraryShelf({ activeSectionId, lockedVolumeIds, visitSection, openVolume, leaveShelf }: LibraryShelfProps) {
  const selected = activeSectionId ? librarySectionById.get(activeSectionId) : undefined;
  const book = selected && volumeBySection.get(selected.id);
  const available = book && isLibraryVolumePullable(book.id, lockedVolumeIds);

  return (
    <div className="act2-library__shelf-view" aria-label="地方志查阅架">
      <div className="act2-library__shelf-toolbar">
        <button type="button" className="act2-library__leave" onClick={leaveShelf}>离开查阅架</button>
        <div className="act2-library__catalog-preview" role="status" aria-atomic="true">
          <strong>{selected?.name ?? '地方志目录'}</strong>
          <span>{selected?.summary ?? '点下方目录签查看分类，或直接抽取有题签的卷册。'}</span>
          {selected && !available && <em>{book ? '本卷暂未开放' : '此架暂无该类卷册'}</em>}
        </div>
        {book && available && (
          <button className="act2-library__pull" type="button" onClick={() => openVolume(book.id)}>
            查阅《{book.title}》<span aria-hidden="true"> →</span>
          </button>
        )}
      </div>
      <div className="act2-library__bays" role="list" aria-label="查阅架格位">
        {librarySections.map((section) => {
          const volume = volumeBySection.get(section.id);
          const pullable = volume ? isLibraryVolumePullable(volume.id, lockedVolumeIds) : false;
          const active = section.id === activeSectionId;
          const isLegend = Boolean(volume && section.isCorrect);
          return (
            <div
              key={section.id}
              className={`act2-library__bay${volume ? '' : ' act2-library__bay--empty'}`}
              role="listitem"
              data-section-bay={section.id}
              data-volume-id={volume?.id}
            >
              <div className="act2-library__bay-cavity">
                {volume ? (
                  <button
                    type="button"
                    className={`act2-library__spine${pullable ? ' act2-library__spine--pullable' : ' act2-library__spine--locked'}${isLegend ? ' act2-library__spine--legend' : ''}`}
                    data-shelf-entry-id={volume.id}
                    data-volume-id={volume.id}
                    aria-label={pullable ? `抽取《${volume.title}》` : `《${volume.title}》尚未开放查阅`}
                    aria-disabled={pullable ? undefined : true}
                    disabled={!pullable}
                    onClick={() => openVolume(volume.id)}
                  >
                    <VerticalCluster text={volume.title} className="act2-library__spine-title" />
                    <span className="act2-library__spine-slip" aria-hidden="true">{SPINE_CALL_MARKS[volume.id] ?? ''}</span>
                  </button>
                ) : null}
              </div>
              <div className="act2-library__tab-slot">
                <button
                  type="button"
                  className="act2-library__tab"
                  data-section-id={section.id}
                  aria-current={active ? 'true' : undefined}
                  aria-pressed={active}
                  aria-label={`目录签：${section.name}`}
                  onClick={() => visitSection(section.id)}
                >
                  {section.name}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
