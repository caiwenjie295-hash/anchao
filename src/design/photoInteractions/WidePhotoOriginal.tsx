import { useState, type ReactNode } from 'react';

export function WidePhotoOriginal({ source, onError, children, fadeEdges = false }: { source: string; onError: () => void; children?: ReactNode; fadeEdges?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  return <div className={`wide-photo-original${fadeEdges ? ' wide-photo-original--fade-edges' : ''}${loaded ? ' wide-photo-original--loaded' : ''}`}>
    {!loaded && <span className="wide-photo-original__placeholder" aria-hidden="true" />}
    <img src={source} alt="" aria-hidden="true" onLoad={() => setLoaded(true)} onError={onError} />
    {children}
  </div>;
}
