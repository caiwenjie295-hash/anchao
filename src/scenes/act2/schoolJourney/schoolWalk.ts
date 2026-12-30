import type { AppState } from '../../../core/types';
import { schoolAreaById, schoolCampusLocationById, schoolCampusRoute, schoolCampusRoutePolylines } from '../../../data/act2SchoolData';

const campus = (id: string) => schoolCampusLocationById.get('CAMPUS_' + id)!;
const room = (id: string) => schoolAreaById.get('AREA_A2_T05_' + id)!;

export const places = {
  gate: campus('SOUTH_GATE'), yard: campus('COURTYARD'), notice: campus('NOTICE'), honor: campus('HONOR'),
  building: campus('BUILDING'), field: campus('PLAYGROUND'), dorm: campus('DORM'),
  hall: room('CORRIDOR'), office: room('TEACHER_OFFICE'), classroom: room('XIAOA_CLASSROOM'),
  moon: room('XIAOYUE_CLASSROOM'), wash: room('RESTROOM_APPROACH'),
};
export type Place = keyof typeof places;
export const outdoor = ['gate', 'yard', 'notice', 'honor', 'building', 'field', 'dorm'] as const;
export const indoor = ['hall', 'office', 'classroom', 'moon', 'wash'] as const;
export const isInside = (place: Place) => indoor.some((key) => key === place);
export const placeName = (place: Place) => place === 'classroom' ? '王澳的旧教室' : place === 'moon' ? '小月的旧教室' : places[place].title;
export const campusAnchor = (place: Place) => isInside(place) ? places.building.id : places[place].id;
export function areaId(place: Place) {
  const location = places[place];
  return 'x' in location ? location.areaId : location.id;
}

export function walkPath(from: Place, to: Place) {
  const route = schoolCampusRoute(campusAnchor(from), campusAnchor(to));
  return route.slice(1).flatMap((id, i) => {
    const previous = route[i];
    const edge = schoolCampusRoutePolylines.find(e => (e.from === previous && e.to === id) || (e.to === previous && e.from === id));
    if (!edge) return [];
    return edge.from === previous ? edge.points : [...edge.points].reverse();
  }).map(p => p.x + ',' + p.y).join(' ');
}

export type Material = 'teacher' | 'results' | 'notebook';
export type WalkView = 'memory' | 'place' | 'map' | 'travel' | Material | 'compare' | 'judgment' | 'complete';
export type WalkState = { view: WalkView; place: Place; destination?: Place };
export const materialPlace: Record<Material, Place> = { teacher: 'office', results: 'honor', notebook: 'classroom' };

export function resumeWalk(state: AppState): WalkState {
  const flags = state.game.flags;
  const school = state.modules.act2Research.school;
  if (flags.FLAG_A2_SS_MATCH_CONFIRMED) return { view: 'complete', place: 'classroom' };
  if (school.symbolMatchConfirmed) return { view: 'compare', place: 'classroom' };
  if (flags.FLAG_A2_SCHOOL_SS_FOUND) return { view: 'notebook', place: 'classroom' };
  if (flags.FLAG_A2_SCORE_CHANGE_KNOWN) return { view: 'results', place: 'honor' };
  if (flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN) return { view: 'teacher', place: 'office' };
  const lastArea = school.visitedAreaIds.at(-1);
  const last = (Object.keys(places) as Place[]).find(key => lastArea && areaId(key) === lastArea);
  return { view: last && last !== 'gate' ? 'place' : 'memory', place: last ?? 'gate' };
}
