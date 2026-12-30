import type { Act3ActiveStage, Act3State } from '../../../core/types';
import { act3LensById } from '../../../data/act3Data';
import type { Floor } from './floor';
import type { WalkLocation, WalkSpot } from './contract';
import { locations } from './locations';

export function lensId(stage: Act3ActiveStage, number: number) {
  return 'LENS_A3_' + stage + '_' + String(number).padStart(3, '0');
}

export function locationFor({ stage, currentLensId }: Act3State) {
  const places = locations.filter(item => item.stage === stage);
  return places.find(place => place.spots.some(s =>
    typeof s.action === 'number' && lensId(place.stage, s.action) === currentLensId)) ?? places[0];
}

export function terrain(location: WalkLocation): Floor {
  return {
    horizon: 0, cuts: location.floor.map(([y, l, r]) => [y, l, r]),
    heights: location.floor.map(row => row[3]),
  };
}

export function clueAt(stage: Act3ActiveStage, spot: WalkSpot) {
  if (typeof spot.action === 'number') {
    return act3LensById(stage, lensId(stage, spot.action))?.hotspots[spot.hotspot ?? 0]?.clueId;
  }
}

export function prerequisite(stage: Act3ActiveStage, spot: WalkSpot, found: string[]) {
  return spot.requires?.find(n => act3LensById(stage, lensId(stage, n))?.hotspots
    .some(h => !found.includes(h.clueId)));
}

// Follow doors only. A suggestion never opens a door or signs off a clue.
export function nextStep(location: WalkLocation, next: string | undefined, found: string[]) {
  const { stage } = location;
  const places = locations.filter(place => place.stage === stage);
  const queue: { place: WalkLocation; first?: WalkSpot }[] = [{ place: location }];
  const seen = new Set([location.id]);
  while (queue.length) {
    const { place, first } = queue.shift()!;
    const object = place.spots.find(spot => next ? clueAt(stage, spot) === next : spot.action === 'exit');
    if (object) {
      let target = first ?? object;
      const tried = new Set<WalkSpot>();
      while (!tried.has(target)) {
        tried.add(target);
        const need = prerequisite(stage, target, found);
        const lens = typeof target.action === 'number' ? act3LensById(stage, lensId(stage, target.action)) : null;
        const clue = lens?.requiresClueIds?.find(id => !found.includes(id));
        const prior = location.spots.find(s => need !== undefined ? s.action === need : !!clue && clueAt(stage, s) === clue);
        if (!prior) break;
        target = prior;
      }
      return target;
    }
    for (const door of place.spots) {
      const neighbor = places.find(other => other.id === door.action);
      if (neighbor && !seen.has(neighbor.id)) {
        seen.add(neighbor.id);
        queue.push({ place: neighbor, first: first ?? door });
      }
    }
  }
}
