import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WidePhotoOriginal } from './WidePhotoOriginal';
import { shouldUseWideScenePhoto } from './wideScenePhoto';

describe('wide photo center source failures', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it('signals a failed original overlay so the caller can switch to the full original and retry path', async () => {
    const onError = vi.fn();
    await act(async () => { root.render(<WidePhotoOriginal source="original.webp" onError={onError} />); });
    await act(async () => { host.querySelector('img')!.dispatchEvent(new Event('error')); });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(shouldUseWideScenePhoto({ wideAvailable: true, wideFailed: false, originalFailed: true })).toBe(false);
    expect(shouldUseWideScenePhoto({ wideAvailable: true, wideFailed: true, originalFailed: false })).toBe(false);
    expect(shouldUseWideScenePhoto({ wideAvailable: true, wideFailed: false, originalFailed: false })).toBe(true);
  });

  it('removes the opaque center placeholder once the real source is loaded, including in faded previews', async () => {
    await act(async () => { root.render(<WidePhotoOriginal source="original.webp" onError={() => undefined} fadeEdges />); });
    expect(host.querySelector('.wide-photo-original__placeholder')).not.toBeNull();
    expect(host.querySelector('.wide-photo-original')?.classList.contains('wide-photo-original--fade-edges')).toBe(true);
    await act(async () => { host.querySelector('img')!.dispatchEvent(new Event('load')); });
    expect(host.querySelector('.wide-photo-original__placeholder')).toBeNull();
    expect(host.querySelector('.wide-photo-original')?.classList.contains('wide-photo-original--loaded')).toBe(true);
  });
});
