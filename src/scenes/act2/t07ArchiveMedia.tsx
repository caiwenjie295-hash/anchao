import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import firstHikeComparison from '../../assets/act2-video/first-hike-comparison.webp?url&no-inline';
import { assetLoader } from '../../core/assetLoader';
import type { T07KeyFrame } from '../../data/act2T07Data';
import { createT07MediaResource } from './t07MediaState';

// IMG_A1_I_001 的调查宽景。更换图源时按原图宽高重新标定 comparison.matchAreas.exterior。
export const t07ExteriorPhoto = firstHikeComparison;

/** 无正式图片时显示可操作的替代画面与文字说明，绝不渲染破图。 */
export function FrameVisual({ assetId, sourceUrl, altText, note, className = '', children, onImageAvailabilityChange, allowRetry = true }: {
  assetId: string;
  sourceUrl?: string;
  altText: string;
  note: string;
  className?: string;
  children?: ReactNode;
  allowRetry?: boolean;
  onImageAvailabilityChange?: (available: boolean) => void;
}) {
  const source = sourceUrl ?? assetLoader.get(assetId)?.src ?? '';
  const [retry, setRetry] = useState(0);
  const mediaResource = createT07MediaResource(assetId, source, retry);
  const resourceKey = mediaResource.resourceKey;
  const latestResourceKey = useRef(resourceKey);
  latestResourceKey.current = resourceKey;
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageState, setImageState] = useState<{ key: string; status: 'loading' | 'loaded' | 'failed'; width: number; height: number }>({ key: '', status: 'loading', width: 0, height: 0 });
  const imageAvailable = Boolean(source && imageState.key === resourceKey && imageState.status === 'loaded');
  const imageFailed = Boolean(!source || (imageState.key === resourceKey && imageState.status === 'failed'));
  const imageStatus = imageAvailable ? 'loaded' : imageFailed ? 'failed' : 'loading';
  // A resource-key mismatch already renders as loading. Avoid resetting in a
  // passive effect: a cached image can fire onLoad first, and that later reset
  // would leave the successfully displayed resource marked as loading.
  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image?.complete || latestResourceKey.current !== resourceKey) return;
    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      setImageState({ key: resourceKey, status: 'loaded', width: image.naturalWidth, height: image.naturalHeight });
    } else if (source) {
      setImageState({ key: resourceKey, status: 'failed', width: 0, height: 0 });
    }
  }, [resourceKey, source]);
  useEffect(() => { onImageAvailabilityChange?.(imageAvailable); }, [imageAvailable, onImageAvailabilityChange]);
  return (
    <div className={`t07-frame${imageAvailable ? ' t07-frame--image' : ''}${className ? ` ${className}` : ''}`} data-asset-id={assetId} data-image-status={imageStatus} style={imageAvailable ? { aspectRatio: `${imageState.width} / ${imageState.height}` } : undefined}>
      {source && <div className="t07-frame__image-plane"><img ref={imageRef} key={resourceKey} src={mediaResource.requestSource} alt={imageAvailable ? altText : ''} aria-hidden={!imageAvailable} data-resource-key={resourceKey} onLoad={(event) => {
        if (latestResourceKey.current !== resourceKey || event.currentTarget.dataset.resourceKey !== resourceKey || event.currentTarget.naturalWidth <= 0 || event.currentTarget.naturalHeight <= 0) return;
        setImageState({ key: resourceKey, status: 'loaded', width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight });
      }} onError={(event) => { if (latestResourceKey.current === resourceKey && event.currentTarget.dataset.resourceKey === resourceKey) setImageState({ key: resourceKey, status: 'failed', width: 0, height: 0 }); }} />{imageAvailable && children}</div>}
      {!imageAvailable && <div className="t07-frame__placeholder" role="status" aria-label={`${altText}。${imageFailed ? '图片载入失败。' : '正在载入图片。'}`}><span aria-hidden="true">{imageFailed ? '!' : '…'}</span><p>{imageFailed ? (source ? '等待原图恢复后再继续。' : '原图缺失。') : note}</p>{imageFailed && source && allowRetry && <button type="button" className="t07-frame__retry" aria-label={`重试载入${altText}`} onClick={() => setRetry((token) => token + 1)}>重试载入</button>}</div>}
    </div>
  );
}

export const formatMediaStamp = (timeMs: number): string => {
  const safeTime = Math.max(0, Math.floor(timeMs));
  const seconds = Math.floor(safeTime / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.${Math.floor((safeTime % 1000) / 100)}`;
};
export const frameTimeWindow = (frame: T07KeyFrame): string => `${formatMediaStamp(frame.startMs)}–${formatMediaStamp(frame.endMs)}`;
