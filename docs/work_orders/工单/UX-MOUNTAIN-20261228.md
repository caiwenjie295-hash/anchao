# UX-MOUNTAIN-20261228 第三幕宽屏山路与旧址调查

基线 `9760f3a`。本地任务分支 `codex/UX-MOUNTAIN-20261228-wide`，独立工作树 UX-MOUNTAIN-20261228。Codex 主审是唯一执行和写入者。

## 目标与交付

延续 A 冷峻纪实界面与 B 南方旧梦实景。第二幕出发到第三幕山路的过场、线索热点、旁白、现场记录、路线和证物特写共用一套清晰的宽屏层级。以山路、外门实测为起点，复用第三幕其余地点的现场框架。边玩边修正键鼠操作和焦点，交付可复跑的隔离试玩、测试与维护记录。暂不做窄屏改版、玩法扩充、合并或推送。

## 冻结接口及文件所有权

- 允许写入 `src/scenes/act3/` 中 Act3Investigation.tsx、Act3Investigation.test.tsx、FieldTrail.tsx、FieldNotes.tsx、FieldEvidence.tsx、FieldTrail.test.tsx，`src/act3/` 中 fieldCinema.css、fieldEvidence.css，及 `src/components/investigation/useWideInvestigation.ts`。仅在抽取复用同一宽屏查询时允许写入 `src/scenes/act2/BridgeCinema.tsx`、`src/scenes/act2/T07Investigation.tsx`、`src/modules/browser/QimingNotes.tsx`。保持其外部行为。
- 文档仅含本工单、`docs/ux-mountain-20261228/play-wide.mjs`、`docs/reviews/UX-MOUNTAIN-20261228.md`、`维护导航.md`、`docs/progress_log.md`、`docs/changelog.md` 和 `docs/todo.md`。
- 只读依赖包括现有 InvestigationShell、InvestigationDetail、PhotoViewport、StoryTransition、原始照片、act3Presentation、act3RoutePolicy、原状态管理和隔离夹具。所有其他路径禁止编辑，尤其 App、src/core、src/data、src/story、data、媒体、构建与存档。
- 沿用事件、剧情、状态、资源 ID 和回退。照片与标记共用坐标。不泄露未发现物品，不跳过路线前置，查看路线和聚焦不登记线索。只有主动观察才能记录。宽至少 960 且高至少 630 时启用。过场样式仅针对 TRANSITION_A3_T00。

## 验收与报告

Chrome 隔离试玩第二幕出发到第三幕、缩放、观察、特写焦点、路线、材料回看、阶段推进和后段纸片。覆盖短屏、常规及超宽视口、减弱动态。执行 `git diff --check`、`npm test -- --testTimeout=20000`、`npm run build`、`npm run build:offline`、`npm run test:offline`、`node scripts/release/verify-offline-package.mjs`、`npm run test:browser`。记录角色、变更路径、提交、实测结果、遗留和跨界请求。按用户要求暂不验窄屏，不作合并批准。

## 试玩补充范围（同一主审，实施前冻结）

第三幕宽屏按“返回桌面”后，桌面卡片仍指向已不在屏幕上的“继续探索”，只能绕到“调查进度”里续玩。允许同一写入者补改 `src/components/DesktopTaskCard.tsx` 与相邻的 `DesktopTaskCard.test.tsx`，仅在宽屏第三幕离开现场后显示续查入口和正确提示。复用只读 InvestigationProgressContext 的 onContinueInvestigation，不改 App、状态、持久化或进度抽屉。补验桌面一键续查、调查进度续查与已离开旧址时的入口。

教室存在两条越过必需观察后无法返回的路线。宽屏展示层依据现有路径查询显示原因和主动观察入口，保留原 actionId，禁止修改底层条件和剧情数据。补验允许通行的可选观察和受阻入口。
