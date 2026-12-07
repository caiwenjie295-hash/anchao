# UX-BRIDGE-HANDOFF-20261207 搜索后去桥头

基线 `e2edeae`，分支 `codex/UX-BRIDGE-HANDOFF-20261207`，唯一写入者 Codex。

第二幕任一次相关搜索后，桌面调查卡说明去桥头的理由并提供出发按钮。玩家可继续浏览，也可点一次按钮直接进入桥头。浏览器负责搜索和回看。已经到桥头、尚未看过原转场的旧档仍能正常进入。

允许修改 `src/App.tsx`、`src/components/DesktopTaskCard.tsx`、`src/components/scenePolish/desktopTaskRailLayout{,.test}.ts`、`src/modules/browser/BrowserApp{,.test}.tsx`、`src/data/investigationProgress/{act2,model}.ts`、`src/styles.css`、`src/design/{applications,theme}.css`、`data/task_guides.json`、`src/story/act2T01T03.acceptance.test.ts`、`scripts/verify-offline.mjs`、本工单及 `维护导航.md`。

只读依赖为 T01 查询分类与控制器、现有阶段操作、剧情转场登记和桌面窗口状态。禁止修改阶段门槛、Flag、存档结构、桥头对话与图书馆谜题、校园内容及素材。

验收单次相关搜索、无关搜索、回看、现场进入、窄屏布局和旧档转场。集中执行 `npm test`、`npm run build`、`npm run build:offline`、`npm run test:offline`、`git diff --check`，完成宽、窄视口浏览器实测。
