# A1-DESK-ROUND2 第一幕独白与个人随记

基线 2265f56。执行者只写各自路径。交接要求见根目录第一幕桌面第二轮开发方向.md、维护导航.md 和 game/01–04，尤其流程第 2–3 节。

## 目标和交付

开场一秒内有心声，闲置再引导微信。H 与触屏的「想一想」按已知信息分层提示。保留 1.2 秒及 35 秒来信和真实已读。随记负责回看，消除剧透和米白任务界面。微信列表与设置、任务栏配色协调。现场和后续幕保留原体验。

## 所有权和冻结接口

- 主审 Codex 在 codex/A1-DESK-ROUND2 独占 src/App.tsx、src/desktopAct1/ 中除 journal.css 外的文件、src/media/desktopAct1Sound.ts、src/App.test.tsx、scripts/verify-offline.mjs、本单、同名审查文件、维护导航.md 和第一幕桌面第二轮开发方向.md。负责心声、接入与组合验收。
- 执行 Agent 在 agent/A1-DESK-ROUND2-journal 独占 src/modules/notepad/ 下的组件和测试、src/desktopAct1/journal.css、src/modules/wechat/WechatApp.tsx。以现有第一幕状态判断随记视图，用 .desktop--a1 限制样式。由执行者在 NotepadApp.tsx 导入 journal.css。主审可在执行者提交交回后统一修正验收问题。
- 只读其余文件，包括数据、阶段、Flag、公共类型、存档、旧音画和第二至四幕。禁止更改共享事件、资源 ID、推进条件与存档格式。可新增第一幕内部组件及私有参数。

## 验收

按交接清单覆盖空桌面、先开应用、输入、来信、通知、乱序探索、随记及后续幕。执行者运行相关测试、类型检查和 git diff --check，报告变更、提交、验证与待办。主审运行 git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline，真实 Chrome 宽窄屏并留存截图和开场录像。

## 联调补充

随记与微信分支已完成交接。主审接管上述文件，另可在 src/components/Taskbar.tsx 统一第一幕「随记」的可见名称与读屏名，更新 scripts/verify-offline.mjs 中第一幕的窗口名称。保留续查按钮的原选择器与其他幕的测试条件。

主审同步根目录解压后开始.md 中的 H 键说明，避免试玩说明仍指向旧入口。
