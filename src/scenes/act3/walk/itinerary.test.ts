import { describe, expect, it } from 'vitest';
import { act3StageDoc } from '../../../data/act3Data';
import { reachableWalkLenses } from '../../../story/investigation/act3RoutePolicy';
import { followRoute, onFloor, route, scaleAt } from './floor';
import { clueAt, lensId, locationFor, nextStep, terrain } from './itinerary';
import { locations } from './locations';
import { nearest } from './rooms';

describe('third act walk bindings', () => {
  for (const stage of new Set(locations.map(place => place.stage))) {
    it(stage + ' binds every original lens and hotspot to a recoverable location', () => {
      const places = locations.filter(place => place.stage === stage);
      for (const lens of act3StageDoc(stage).lenses) {
        const bindings = places.flatMap(place => place.spots.filter(s =>
          typeof s.action === 'number' && lensId(stage, s.action) === lens.id));
        expect(bindings.length).toBeGreaterThan(0);
        expect(bindings.flatMap(s => clueAt(stage, s) ?? []).sort())
          .toEqual(lens.hotspots.map(h => h.clueId).sort());
        const saved = locationFor({ stage, currentLensId: lens.id, visitedLensIds: [lens.id],
          confirmedFlagIds: [], inspectedClueIds: [] });
        expect(saved.spots).toContain(bindings[0]);
      }
    });
  }

  for (const place of locations.filter(room => !room.car && !room.still)) {
    it(place.id + ' reaches each interaction from the arrival point', () => {
      const floor = terrain(place);
      for (const [y, , , height] of place.floor) {
        expect(scaleAt(floor, y) * 590).toBeCloseTo(height);
      }
      for (const spot of place.spots) {
        let point = onFloor(floor, place.start);
        const path = route(floor, point, spot);
        for (let tick = 0; tick < 900 && path.length; tick++) point = followRoute(floor, point, path, 1 / 60);
        expect(path).toHaveLength(0);
        expect(nearest(point, place.spots)).toBe(spot);
      }
    });
  }

  it('retains route gates when a room contains objects on both sides of a gate', () => {
    const before = reachableWalkLenses('T00', []);
    expect(before.has(lensId('T00', 5))).toBe(true);
    expect(before.has(lensId('T00', 6))).toBe(false);
    const after = reachableWalkLenses('T00', ['CLUE_A3_T00_CABLE_BREAK']);
    expect(after.has(lensId('T00', 10))).toBe(true);
    expect(after.has(lensId('T00', 11))).toBe(false);
    expect(reachableWalkLenses('T06', ['CLUE_A3_T06_SHRINE']).has(lensId('T06', 8))).toBe(false);
  });

  it('guides to the paper edge and never marks a clue inspected', () => {
    const found: string[] = [];
    const archive = locations.find(p => p.id === 'archive')!;
    const hall = locations.find(p => p.id === 'basement')!;
    const clue = 'CLUE_A3_T04_VVAKE_PAPER';
    expect(nextStep(hall, clue, found)?.action).toBe('archive');
    expect(nextStep(archive, clue, found)?.action).toBe(4);
    expect(found).toEqual([]);
    expect(nextStep(archive, clue, ['CLUE_A3_T04_PAPER_EDGE'])?.action).toBe(5);
  });
});
