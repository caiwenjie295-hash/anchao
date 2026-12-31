import type { AppState } from '../core/types';
import { isSymbolVisible } from '../data/photoData';
import { searchPageResults } from '../modules/browser/browserSearchCatalog';
import { MOM_READ_FLAG, MOM_TRIGGERED_FLAG, XIAOA_MISSING_KNOWN_FLAG } from '../data/wechatData';

export const openingLine = '下午的面试也不知道怎么样了……打开微信看看有没有消息吧。';

export function thoughtStage({ game: { flags, phase }, modules: { scene, photos } }: AppState) {
  if (scene.currentSceneId || scene.journeyStarted) return 'field';
  if (flags.FLAG_A1_SS_FOUND) return 'finish';
  if (scene.capturedPhotoIds.includes('IMG_A1_H_003')) {
    if (photos.activePhotoId !== 'IMG_A1_H_003') return 'photos';
    const adjustment = photos.adjustments.IMG_A1_H_003;
    return adjustment && isSymbolVisible(adjustment) ? 'inspect' : 'adjust';
  }
  if (phase === 'F') return 'depart';
  if (!flags[MOM_TRIGGERED_FLAG]) return 'evening';
  if (!flags[XIAOA_MISSING_KNOWN_FLAG]) return flags[MOM_READ_FLAG] ? 'talk' : 'unread';
  if (!flags.FLAG_A1_MAIL_XIAOA_OPENED) return 'letter';
  if (!flags.FLAG_A1_NEWS_FOUND) return 'news';
  return 'route';
}

export type Stage = ReturnType<typeof thoughtStage>;

export function includesTarget(stage: Stage, query: string) {
  const target = stage === 'news' ? 'PAGE_A1_E_001' : 'PAGE_A1_E_002';
  return searchPageResults(query, null).pages.some(page => page.id === target);
}

// Only the current goal is exposed. Steps before the cursor have already been done.
function guide(line: string, title: string, steps: string[], cursor = 0) {
  return { line, title, steps, cursor };
}

export function guidance(state: AppState, stage: Stage, matched: boolean) {
  const app = state.desktop.activeAppId;
  const chat = app === 'wechat';
  const browser = app === 'browser';
  const mail = app === 'mail';
  const photo = app === 'photos';
  switch (stage) {
    case 'evening':
      return guide(chat ? '' : openingLine, '看看有没有面试消息',
        ['双击桌面微信，或点任务栏的微信图标', '查看微信里的新消息'], chat ? 1 : 0);
    case 'unread':
      return guide('嗯？妈找我……看看她发的微信。', '看看妈妈发来的消息',
        ['打开微信', '在会话列表里点「母亲」'], chat ? 1 : 0);
    case 'talk':
      return guide(chat ? '' : '还没跟妈聊完，回微信看看。', '回复母亲',
        ['打开微信', '进入「母亲」的会话', '点「发送」或按回车回复，读完妈妈的来信'], chat ? 2 : 0);
    case 'letter':
      return guide(mail ? '这么多邮件……在收件箱搜一下「小A」吧。' : '小A……我记得他给我发过邮件。打开邮箱找找看吧。',
        '找到小A的旧邮件', ['读完母亲的微信', '打开邮箱，进入收件箱', '在搜索框输入「小A」', '阅读小A的《我出去一趟》'],
        !mail ? 1 : matched ? 3 : 2);
    case 'news':
      return guide(!browser ? '桐岫县……打开浏览器，查查当年的失踪报道。' : matched ? '搜救第七天……看看这篇报道。' : '用邮件里的县名，加上「失踪」搜一下。',
        '查找当年的失踪报道', ['读完小A的邮件', '打开浏览器', '搜索「桐岫县失踪」', '打开标题含「搜救持续至第七日」的报道'],
        !browser ? 1 : matched ? 3 : 2);
    case 'route':
      return guide(matched && browser ? '七公里……看看这条路是怎么走的。' : '鸡公岭北侧……在浏览器搜搜鸡公岭的徒步游记吧。',
        '核对进山的路线', ['阅读搜救报道', '打开浏览器', '搜索「鸡公岭徒步」', '阅读「林道与溪谷之间的七公里」'],
        !browser ? 1 : matched ? 3 : 2);
    case 'depart':
      return guide('他说回来再跟我细说……我想去走一遍。先整理线索，准备出发吧。',
        '准备去鸡公岭', ['核对报道和游记', '点任务栏的「整理线索 / 准备出发」', '确认后选择「前往鸡公岭」'], 1);
    case 'field':
      return guide('刚才那地方，我还想再看一眼。回现场吧。', '继续现场调查', ['点任务栏的「回到…现场」']);
    case 'photos':
      return guide(app === 'explorer' ? '找到了，打开那张山洞留言墙的照片看看。' : '山洞里那面墙……打开资源管理器，看看拍的照片吧。',
        '查看带回的照片', ['打开资源管理器', '双击「山洞留言墙」，触屏轻点即可'], app === 'explorer' ? 1 : 0);
    case 'adjust':
      return guide('墙角太暗了……调高曝光和阴影，再加一点对比度呢？',
        '看清墙角的阴影', ['回到「山洞留言墙」照片', '调高曝光、阴影和对比度', '观察暗处浮现的刻痕'], photo ? 1 : 0);
    case 'inspect':
      return guide('等等……这里有道刻痕，点开仔细看看。',
        '辨认墙上的痕迹', ['回到「山洞留言墙」照片', '点照片上出现的刻痕'], photo ? 1 : 0);
    case 'finish':
      return guide('这些痕迹会有关系吗……对着照片再理一理思绪吧。',
        '整理发现', ['回到「山洞留言墙」照片', '点「整理思绪」回顾线索'], photo ? 1 : 0);
  }
}
