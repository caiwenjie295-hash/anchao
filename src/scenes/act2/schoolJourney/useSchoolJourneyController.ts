import { useEffect, useState } from 'react';
import type { StateManager } from '../../../core/stateManager';
import { useAppSelector } from '../../../core/hooks/useAppSelector';
import { equalAct2SchoolSnapshot, selectAct2SchoolSnapshot } from '../../../core/store/selectors';
import { act2School } from '../../../data/act2SchoolData';
import type { Act2SchoolInferenceId } from '../../../core/types';
import { deriveInitialSchoolStep, deriveSchoolJourneyHighWater, SCHOOL_JOURNEY_STEPS, synchronizeReadSchoolSources, type SchoolJourneyStep } from './schoolJourneyModel';

export function useSchoolJourneyController(manager: StateManager, onReturnToDesktop?: () => void) {
  const snapshot = useAppSelector(manager, selectAct2SchoolSnapshot, equalAct2SchoolSnapshot);
  const [step, setStep] = useState<SchoolJourneyStep>(() => deriveInitialSchoolStep(manager.getState()));
  const [highestReachedIndex, setHighestReachedIndex] = useState(() => SCHOOL_JOURNEY_STEPS.indexOf(deriveInitialSchoolStep(manager.getState())));
  const [feedback, setFeedback] = useState('');
  const flags = snapshot.game.flags;
  const school = snapshot.modules.act2Research.school;
  const persistedHighWaterIndex = SCHOOL_JOURNEY_STEPS.indexOf(deriveSchoolJourneyHighWater(manager.getState()));
  const highWaterIndex = Math.max(persistedHighWaterIndex, highestReachedIndex, SCHOOL_JOURNEY_STEPS.indexOf(step));
  const highWaterStep = SCHOOL_JOURNEY_STEPS[highWaterIndex];

  useEffect(() => {
    if (step === 'teacher') {
      manager.visitAct2SchoolArea('AREA_A2_T05_TEACHER_OFFICE');
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_TEACHER');
      manager.acknowledgeAct2TeacherAccount();
      synchronizeReadSchoolSources(manager);
    } else if (step === 'results') {
      manager.visitAct2SchoolArea('AREA_A2_T05_HONOR_ROLL');
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_RANKS');
      manager.readAct2SchoolRanks();
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_QIMING_TEXT');
      manager.readAct2QimingTestimonial();
      synchronizeReadSchoolSources(manager);
    } else if (step === 'notebook') {
      manager.visitAct2SchoolArea('AREA_A2_T05_XIAOA_CLASSROOM');
      manager.inspectAct2SchoolHotspot('HOTSPOT_A2_T05_SCHOLAR_NOTE');
      manager.inspectAct2SchoolNotebook();
    } else if (step === 'judgment' || step === 'complete') {
      synchronizeReadSchoolSources(manager);
    }
  }, [manager, step]);

  const goTo = (target: SchoolJourneyStep) => {
    const targetIndex = SCHOOL_JOURNEY_STEPS.indexOf(target);
    const currentHighWaterIndex = Math.max(
      SCHOOL_JOURNEY_STEPS.indexOf(deriveSchoolJourneyHighWater(manager.getState())),
      highestReachedIndex,
      SCHOOL_JOURNEY_STEPS.indexOf(step),
    );
    if (targetIndex < 0 || targetIndex > currentHighWaterIndex || target === step) return;
    setFeedback('');
    setStep(target);
  };

  const continueJourney = () => {
    const index = SCHOOL_JOURNEY_STEPS.indexOf(step);
    const next = SCHOOL_JOURNEY_STEPS[index + 1];
    if (next && next !== 'judgment' && next !== 'complete') {
      setHighestReachedIndex((current) => Math.max(current, index + 1));
      setFeedback('');
      setStep(next);
    }
  };

  const confirmSymbol = () => {
    if (flags.FLAG_A1_SS_FOUND !== true || flags.FLAG_A2_SCHOOL_SS_FOUND !== true) {
      setFeedback('这次比对暂时不能确认：需要先读到两处原始图案。');
      return;
    }
    manager.confirmAct2SchoolSymbolMatch();
    if (manager.getState().modules.act2Research.school.symbolMatchConfirmed) {
      setHighestReachedIndex((current) => Math.max(current, SCHOOL_JOURNEY_STEPS.indexOf('judgment')));
      setFeedback('图形相似已记录；图案本身仍不能说明来源。');
      setStep('judgment');
    } else {
      setFeedback('比对还不能记录，请确认第一幕山洞照片与这页原笔记都已读到。');
    }
  };

  const continueToJudgment = () => {
    if (!manager.getState().modules.act2Research.school.symbolMatchConfirmed) return;
    setHighestReachedIndex((current) => Math.max(current, SCHOOL_JOURNEY_STEPS.indexOf('judgment')));
    setFeedback('图形相似已记录；现在整理已读来源与暂定判断。');
    setStep('judgment');
  };

  const selectInference = (inferenceId: Act2SchoolInferenceId) => {
    if (manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED === true) return;
    manager.selectAct2SchoolInference(inferenceId);
    if (inferenceId === 'bounded-timeline') {
      setFeedback('已选暂定判断：保留时间关联，并说明原因仍未知。');
    } else {
      setFeedback('这条因果结论超出了现有记录；材料没有证明性情或身份变化由启明造成。');
    }
  };

  const confirmTimeline = () => {
    manager.confirmAct2SchoolTimeline();
    if (manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED === true) {
      setHighestReachedIndex((current) => Math.max(current, SCHOOL_JOURNEY_STEPS.indexOf('complete')));
      setStep('complete');
      setFeedback('暂定判断已记入笔记。图案来源和变化原因仍待核实。');
    } else {
      setFeedback('目前材料还不足以记录这条判断；请先完成双 S 对照、读到两种来源并选择有边界的判断。');
    }
  };

  const enterQiming = () => {
    if (manager.getState().game.flags.FLAG_A2_SS_MATCH_CONFIRMED !== true) return;
    manager.enterAct2QimingResearch();
    onReturnToDesktop?.();
    manager.openApp('browser');
  };

  return {
    snapshot,
    step,
    school,
    flags,
    feedback,
    highWaterStep,
    goTo,
    continueJourney,
    confirmSymbol,
    continueToJudgment,
    selectInference,
    confirmTimeline,
    enterQiming,
    selectedInference: school.selectedInferenceId,
    canConfirmSymbol: flags.FLAG_A1_SS_FOUND === true && flags.FLAG_A2_SCHOOL_SS_FOUND === true && !school.symbolMatchConfirmed,
    canConfirmTimeline: school.symbolMatchConfirmed
      && school.selectedEvidenceIds.length >= 2
      && school.selectedInferenceId === 'bounded-timeline'
      && flags.FLAG_A2_SS_MATCH_CONFIRMED !== true,
    resultRanks: act2School.hotspots.find((hotspot) => hotspot.id === 'HOTSPOT_A2_T05_RANKS')?.ranks ?? [],
  };
}
