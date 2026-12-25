# UX-ARCHIVE-20261225 旧站采访与双图核对宽屏实施

产品基线 b3a8a36。唯一执行者 Astra 6.3，独立分支 agent/UX-ARCHIVE-20261225-wide。主审 Codex 将在 UX-QIMING-20261225 分支独立检查补丁和完整门禁。只做宽屏 P0，禁止合并推送。

## 目标与边界

实景和物证优先。复用调查顶栏 scene-chrome，宽至少 960 且高至少 630 时启用。旧站文档保留地方教育机构的过去年代感，采访、逐字稿、截图、双图核对、调查笔记和出发场景使用冷峻纪实界面，暖白字、石墨操作层、琥珀反馈。复用游戏原资源。确保焦点回退、减少遮挡，保留媒体失败回退与减弱动态，不改变原剧情判定和标记坐标。

允许写入 src/scenes/act2/T07Investigation.tsx、T07Investigation.test.tsx、T07ArchivePlayer.tsx、T07ArchiveComparison.tsx、T07ArchiveMotion.tsx、t07ArchiveMedia.tsx（上述同目录），以及 src/act2/t07Cinema.css、src/act2/t07Finale.css。其他路径全部只读，特别是本工单、公共调查壳、数据、资源、剧情、存档、状态机、夹具和打包脚本。禁止改公共接口、资源 ID、存档结构、事件名及条件。

## 验收

Chrome 独立夹具 docs/ux-search-20261124/preview.html?stage=video，检查旧站、视频、比较和操作覆盖。执行 git diff --check、npm test -- src/scenes/act2/T07Investigation.test.tsx src/scenes/act2/t07MediaState.test.ts、npm run build。最终报告执行者、变更路径、提交、实际测试、已知风险和跨界请求。主审负责全套、离线与文档。
