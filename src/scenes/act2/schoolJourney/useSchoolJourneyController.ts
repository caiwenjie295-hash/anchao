import { useCallback, useEffect, useState } from 'react';
import type { StateManager } from '../../../core/stateManager';
import { useAppSelector } from '../../../core/hooks/useAppSelector';
import { equalAct2SchoolSnapshot, selectAct2SchoolSnapshot } from '../../../core/store/selectors';
import { requestBrowserSearch } from '../../../modules/browser/browserSearchRequest';
import { fieldNote, leads, type Excerpts, type Lead } from './SchoolFieldNotes';
import { synchronizeReadSchoolSources } from './schoolJourneyModel';
import { areaId, isInside, materialPlace, resumeWalk, type Material, type Place, type WalkView } from './schoolWalk';

export function useSchoolJourneyController(manager: StateManager, onReturnToDesktop?: () => void) {
  const snapshot = useAppSelector(manager, selectAct2SchoolSnapshot, equalAct2SchoolSnapshot);
  const [walk, setWalk] = useState(() => resumeWalk(manager.getState()));
  const [feedback, setFeedback] = useState('');
  const [picks, setPicks] = useState<Excerpts>({ line: null, paper: null });
  const [topic, setTopic] = useState<Lead | null>(null);
  const flags = snapshot.game.flags;
  const school = snapshot.modules.act2Research.school;
  const teacherRead = flags.FLAG_A2_LEAVE_OF_ABSENCE_KNOWN === true;
  const thanksRead = flags.FLAG_A2_QIMING_NAME_FOUND === true;
  const ready = teacherRead && thanksRead && school.symbolMatchConfirmed;

  useEffect(() => { synchronizeReadSchoolSources(manager); }, [manager]);

  const show = (view: WalkView) => {
    setFeedback('');
    setWalk(current => ({ view, place: current.place }));
  };
  const arrive = useCallback((place: Place) => {
    // Moving through the real corridor leaves the original silent visual memory.
    if (isInside(place)) manager.visitAct2SchoolArea('AREA_A2_T05_CORRIDOR');
    const id = areaId(place);
    if (id) manager.visitAct2SchoolArea(id);
    setWalk({ view: 'place', place });
  }, [manager]);
  const travel = (destination: Place) => {
    setFeedback('');
    if (destination === walk.place || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      arrive(destination);
    } else {
      setWalk({ view: 'travel', place: walk.place, destination });
    }
  };
  const openMaterial = (material: Material) => {
    if (walk.place !== materialPlace[material]) return;
    // Some old saves contain read flags without a corresponding visit.
    manager.visitAct2SchoolArea(areaId(walk.place)!);
    if (material === 'teacher') {
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_TEACHER');
      manager.acknowledgeAct2TeacherAccount();
    } else if (material === 'results') {
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_RANKS');
      manager.readAct2SchoolRanks();
    } else {
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_SCHOLAR_NOTE');
      manager.inspectAct2SchoolNotebook();
    }
    synchronizeReadSchoolSources(manager);
    show(material);
  };
  const readThanks = () => {
    manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_QIMING_TEXT');
    manager.readAct2QimingTestimonial();
    synchronizeReadSchoolSources(manager);
  };
  const afterCompare = () => {
    if (flags.FLAG_A2_SS_MATCH_CONFIRMED) show('complete');
    else if (teacherRead && thanksRead) show('judgment');
    else {
      show('place');
      setFeedback(teacherRead ? '图案记下了。还得看看光荣榜上，王澳自己写过什么。' : '图案记下了。还得问问班主任，王澳是从什么时候开始变的。');
    }
  };
  const confirmSymbol = () => {
    manager.confirmAct2SchoolSymbolMatch();
  };
  const confirmTimeline = () => {
    const state = manager.getState();
    const entry = fieldNote(picks);
    if (!ready || !entry || state.game.flags.FLAG_A2_SS_MATCH_CONFIRMED) return;
    // Only the explicitly clipped passages are appended to the player's own notebook.
    const previous = state.modules.notepad.userText;
    manager.setNotepadUserText(previous ? previous + '\n\n' + entry : entry);
    manager.selectAct2SchoolInference('bounded-timeline');
    manager.confirmAct2SchoolTimeline();
    if (manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED) show('complete');
  };
  const enterQiming = (lead: Lead) => {
    if (!manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED) return;
    requestBrowserSearch(manager, leads[lead].query, true);
    onReturnToDesktop?.();
    manager.openApp('browser');
  };
  return { walk, flags, school, feedback, teacherRead, thanksRead, ready, show, arrive, travel, openMaterial,
    readThanks, afterCompare, confirmSymbol, picks, setPicks, topic, setTopic, confirmTimeline, enterQiming };
}
