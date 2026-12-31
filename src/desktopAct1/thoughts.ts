import type { AppState } from '../core/types';
import { isSymbolVisible } from '../data/photoData';
import { MOM_TRIGGERED_FLAG, XIAOA_MISSING_KNOWN_FLAG } from '../data/wechatData';

export const openingLine = '都快八点了……今天应该也不会有面试通知了吧。';

// Each row moves from a passing thought to a concrete way to investigate.
// Nothing in the journal or task guide is safe to narrate verbatim.
export const thoughts = {
  evening: ['……再看一眼微信吧。'],
  unread: ['妈这个时候找我……', '先看看妈在微信里说了什么吧。'],
  letter: ['小 A……好久没听到这个名字了。', '我跟他最后一次联系，是什么时候来着？', '有些话他不爱在微信里说。以前的邮件还在吗？'],
  news: ['那件事，当时应该有人写过吧。', '那几天的新闻，网上还能找到吗？', '用邮件里的地名，查查当年的失踪报道吧。'],
  route: ['他那天走的是哪条路？', '那条路上，会不会有人也走过？', '搜救报道里提到的地方，或许有驴友写过游记。'],
  depart: ['反正明天也没什么安排。去看看吧。', '出发前，再把手里的东西理一理。'],
  field: ['刚才那地方，我还想再看一眼。', '先回到现场吧。'],
  photos: ['那面墙上，有一块暗得看不清……', '山洞里拍的照片，传到电脑上了吧？', '去文件夹里找找那张留言墙的照片。'],
  adjust: ['那块阴影里，好像还有什么。', '把暗处调亮一点，会不会看得清些？'],
  inspect: ['等等……那里有道刻痕。', '那道刻痕，得仔细看看。'],
  finish: ['这几处痕迹……会有关系吗？', '再看一眼那张照片，理一理思绪吧。'],
};

export function thoughtStage({ game: { flags, phase }, modules: { scene, photos } }: AppState): keyof typeof thoughts {
  if (scene.currentSceneId || scene.journeyStarted) return 'field';
  if (flags.FLAG_A1_SS_FOUND) return 'finish';
  if (scene.capturedPhotoIds.includes('IMG_A1_H_003')) {
    if (photos.activePhotoId !== 'IMG_A1_H_003') return 'photos';
    const adjustment = photos.adjustments.IMG_A1_H_003;
    return adjustment && isSymbolVisible(adjustment) ? 'inspect' : 'adjust';
  }
  if (phase === 'F') return 'depart';
  if (!flags[MOM_TRIGGERED_FLAG]) return 'evening';
  if (!flags[XIAOA_MISSING_KNOWN_FLAG]) return 'unread';
  if (!flags.FLAG_A1_MAIL_XIAOA_OPENED) return 'letter';
  if (!flags.FLAG_A1_NEWS_FOUND) return 'news';
  return 'route';
}
