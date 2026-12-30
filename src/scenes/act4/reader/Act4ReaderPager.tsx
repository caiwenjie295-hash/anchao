import type { Act4TextSegment } from '../../../data/narrative/act4Presentation';

export function Act4ReaderPager({
  blockId,
  pages,
  pageIndex,
  highWaterPageIndex,
  onSelectPage,
  beatIndex = 0,
  beatCount = 0,
}: {
  blockId: string;
  pages: readonly Act4TextSegment[];
  pageIndex: number;
  highWaterPageIndex: number;
  beatIndex?: number;
  beatCount?: number;
  onSelectPage: (index: number) => void;
}) {
  const pageLabel = (item: Act4TextSegment, index: number) => {
    return item.scenePageCount && item.scenePageCount > 1
      ? `${item.sceneLabel} · ${item.scenePageIndex! + 1}/${item.scenePageCount}`
      : item.label || `第 ${index + 1} 页`;
  };
  const safeHighWaterPageIndex = Math.max(-1, Math.min(pages.length - 1, highWaterPageIndex));

  return <nav className="a4-reader__pager" data-page-block={blockId} aria-label="阅读翻页">
      <button type="button" className="a4-reader__previous-page" disabled={pageIndex === 0 && !beatIndex} onClick={() => onSelectPage(beatIndex ? -1 : pageIndex - 1)}>上一页</button>
      {beatCount > 1 && <span className="a4-beat-progress" aria-label={`本页第 ${beatIndex + 1} 段，共 ${beatCount} 段`}>{beatIndex + 1} · {beatCount}</span>}
      <details className="a4-reader__page-directory">
        <summary aria-label={`打开页码目录，当前第 ${pageIndex + 1} 页，共 ${pages.length} 页`}>{pageIndex + 1} / {pages.length}</summary>
        <div className="a4-reader__page-choices" role="group" aria-label="已读页码">
          {pages.map((item, index) => {
            const displayed = index <= safeHighWaterPageIndex;
            return (
              <button type="button" key={item.id} disabled={!displayed} aria-current={pageIndex === index ? 'page' : undefined} aria-label={displayed ? undefined : `第 ${index + 1} 页，尚未显示`} onClick={(event) => {
                const details = event.currentTarget.closest('details');
                if (details) details.open = false;
                onSelectPage(index);
              }}>
                {displayed ? pageLabel(item, index) : `第 ${index + 1} 页`}
              </button>
            );
          })}
        </div>
      </details>
  </nav>;
}
