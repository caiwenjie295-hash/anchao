# A1-DESK-ROUND3 第一幕对话与探索引导

基线 82ea0010，唯一写入者 Codex，独立工作树 codex/A1-DESK-ROUND3。依据 game/01–04、维护导航和用户本轮确认的交互方案。第三轮替代第二轮 6/45/90 秒文案策略。

## 目标
母亲逐句来信，玩家发送预设回复。首次可见只清未读，见到对话结尾才确认失踪。进度即时给心声，H 明示，清单可收起重开，20 秒柔光、35 秒停滞或反复搜索错误自动帮助。保护阅读与输入。

## 所有权和冻结接口
允许本单、同名 reviews 文档、维护导航.md、解压后开始.md、data/{chats,flags}.json、src/data/wechatData.ts、src/modules/wechat/、src/desktopAct1/、src/story/act1PhaseBController.ts 及对应测试、src/story/act1FullFlow.acceptance.test.ts、scripts/verify-offline.mjs。仅第一幕可在原有 flags 字典增量存储 FLAG_A1_MOM_TURN 数字游标，缺失时兼容旧档。保持 chat:opened 事件与阶段含义，保留全部资源 ID。第二至四幕、存档 schema、剧情条件、搜索、媒体、其余代码只读。合并后如需回退使用 git revert -m 1。

## 验收
git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline。真实 Chrome 宽窄屏，按键与点击、切换与读档、失踪前后防剧透、卡关和完整第一幕。报告路径、版本、验证范围与遗留问题。
