import { useEffect, useState } from 'react';
import { assetLoader } from '../../../core/assetLoader';
import { campusAnchor, indoor, isInside, outdoor, placeName, places, walkPath, type Place } from './schoolWalk';

export function CampusMap({ place, destination, travel, arrive }: {
  place: Place; destination?: Place; travel: (place: Place) => void; arrive: (place: Place) => void;
}) {
  const [interior, setInterior] = useState(isInside(place));
  const travelling = destination !== undefined;
  const inside = travelling ? isInside(place) && isInside(destination) : interior;
  const path = destination ? walkPath(place, destination) : '';
  const stops: Place[] = [];
  if (destination && isInside(place) !== isInside(destination)) {
    stops.push(...(isInside(destination) ? ['building', 'hall'] as const : ['hall', 'building'] as const));
  }
  const passes = stops.filter(stop => stop !== place && stop !== destination);
  useEffect(() => {
    if (!destination) return;
    const timer = window.setTimeout(() => arrive(destination), 950 + passes.length * 300);
    return () => window.clearTimeout(timer);
  }, [arrive, destination, passes.length]);

  return <div className="walk-map" aria-label={travelling ? '步行路线' : '选择校园地点'}>
    <div className="walk-map__sheet">
      <header><h3>{inside ? '教学楼楼层图' : '校园平面图'}</h3><span>{inside ? '一层' : '北 ↑'}</span></header>
      {inside ? <div className="walk-map__rooms">
        {indoor.filter(key => key !== 'hall').map(key =>
          <button key={key} disabled={travelling} aria-current={place === key ? 'location' : undefined}
            data-destination={key} onClick={() => travel(key)}>
            <img className="walk-room-photo" src={assetLoader.get(places[key].imageId)?.src} alt="" loading="lazy" />
            <span>{placeName(key)}</span>
          </button>)}
        <button className="walk-map__hall" aria-current={place === 'hall' ? 'location' : undefined} disabled={travelling} data-destination="hall" onClick={() => travel('hall')}>走廊</button>
      </div> : <div className="walk-map__plan">
        <img src={assetLoader.get('IMG_A2_SCHOOL_MAP_001')?.src} alt="学校航拍总图，南门在下，操场在西侧" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {outdoor.map(key => {
            const p = places[key];
            return <line key={key} x1={p.x} y1={p.y} x2={p.labelX} y2={p.labelY} />;
          })}
          {path && <polyline className="walk-map__route" points={path} pathLength="1" />}
        </svg>
        {outdoor.map(key => {
          const p = places[key];
          return <button key={key} style={{ left: p.labelX + '%', top: p.labelY + '%' }}
            disabled={travelling} aria-current={p.id === campusAnchor(place) ? 'location' : undefined}
            data-destination={key} onClick={() => travel(key)}>{placeName(key)}</button>;
        })}
      </div>}
    </div>
    <aside className="walk-map__legend">
      <p>{travelling ? '沿途' : '你在'}<strong>{placeName(place)}</strong></p>
      {travelling ? <>
        {passes.map(key => <figure key={key}><img src={assetLoader.get(places[key].imageId)?.src} alt={placeName(key)} /><figcaption>{placeName(key)}</figcaption></figure>)}
        <p>前往<strong>{placeName(destination)}</strong></p>
        <button data-school-action="arrive" onClick={() => arrive(destination)}>直接到达</button>
      </> : <>
        <p>点图上的地点就能走过去。</p>
        <button onClick={() => setInterior(!inside)}>{inside ? '展开校园总图' : '查看教学楼内'}</button>
      </>}
    </aside>
  </div>;
}
