# A1-DESK-ROUND1 第一幕私人桌面与声音
基线为用户给出的《暗潮-完整开发包》快照 d4ec982，专用 worktree 位于 codex/A1-DESK-ROUND1。按 AGENTS.md 由主审准备、验收，Astra 轻度为产品代码唯一写入者。只在本地工作，不合并、上传或改变主线和存档。

## 范围
第一幕模拟桌面还原整屏工作区，保留六应用及原壁纸。加入剧情时钟、未读通知、按需找思路、出发和续查入口、系统菜单、原创配乐及操作反馈。不能突破既有信息可见和已读规则。保留第一幕现场、全部后续幕的界面、功能、音轨与存档。详细依据见 game/01–04 和维护导航中桌面、微信、调查、离线条目。

## 文件所有权
- Astra 轻度独占 src/App.tsx、src/components 下的桌面、窗口和任务栏文件、src/desktopAct1/**、src/media/desktopAct1*、src/story/act1PhaseBController.ts、src/modules/wechat/WechatApp.tsx 中必要的通知定位接入及上述同名测试。可在 src/App.test.tsx、scripts/verify-offline.mjs、scripts/test-browser.mjs 及其第一幕 UI 交互辅助文件更新已改变的 UI 路径，保留后续流程断言。可新增第一幕样式和测试，禁止全局样式污染。
- 主审独占 src/assets/audio/desktopAct1/**、本单、docs/reviews/A1-DESK-ROUND1.md、维护导航.md 和试玩入口。剩余文件只读，特别是 game、data、剧情规则、公共类型、存档、第二至四幕、既有素材和全部生成物。不得改动他人代码或删减验收。
- 容许 UI 内部新增可选参数与第一幕专用组件、使用已有事件和音轨切换。不改存档格式、资源 ID、剧情条件与应用 ID。主审交付生成的音频文件，待明细确认后使用。
- 完成后只提交自己负责的路径，报告提交、改动、实测和未尽项。主审组合验证 git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline 及真实浏览器宽窄屏，保留新包原始文件备份后更新本地试玩。
