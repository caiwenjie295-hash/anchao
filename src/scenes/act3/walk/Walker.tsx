import { scaleAt, floors, type Room } from './floor';
import type { Actor } from './useMovement';

// Measured centres and shoe baselines on the transparent 2172 x 724 atlas.
const centers = [201, 561, 903, 1266, 1626, 1996];
export function Walker({ actor, room, companion, low }: { actor: Actor; room: Room; companion?: boolean; low?: boolean }) {
  const { facing, moving, phase, x, y } = actor;
  const stride = moving && Math.floor(phase) % 2 === 1;
  const pose = low ? 5 : facing === 'back' ? (stride ? 1 : 0) : facing === 'front' ? 2 : stride ? 4 : 3;
  const height = scaleAt(floors[room], y) * (companion ? 55 : 59);
  const forward = stride && facing === 'front' && !low;
  const mirrored = low ? !companion : facing === 'left' || ((pose === 1 || forward) && phase > 2);
  // Front strides use the taller 1536 × 1024 sheet. Isolate one column
  // around the actor's centre and keep both sheets on the same baseline.
  const center = forward ? 147 : centers[pose];
  const cell = forward ? 216 : 300;
  const width = forward ? 1536 : 2172;
  const offset = (center - cell / 2) / (width - cell) * 100;
  return <div aria-label={companion ? '小月' : '我'} role="img" className="walk-actor"
    style={{ left: x / 10 + '%', top: y / 10 + '%', height: height + '%', zIndex: Math.round(y) }}>
    {companion && room === 'corner' && <i className="walk-light" aria-hidden="true" />}
    <div className={forward ? "walk-body walk-stride" : "walk-body"} style={{
      backgroundPosition: offset + '% ' + (companion ? '100%' : '0%'),
      transform: 'scaleX(' + (mirrored ? -1 : 1) + ') translateY(' + (moving && !low ? -Math.abs(Math.sin(phase * Math.PI / 2)) * 1.4 : 0) + '%)',
    }} />
  </div>;
}
