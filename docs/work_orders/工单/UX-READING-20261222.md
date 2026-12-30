# UX-READING-20261222 县图书馆与校园宽屏样板

基线 386b3ea。Codex 独占写入独立工作树 codex/UX-READING-20261222-wide。先冻结工单再实施。

## 目标与边界

继续 P0 的 A 冷峻纪实界面和 B 南方旧梦场景美术。先实施图书馆全景、查阅架与阅读层，再处理校园场景和原件层级。复用现有照片、书和地图。独立试玩，按效果提取共享顶栏，保留桥头风格与可操作性。窄屏沿用既有实现。无 P1–P3 玩法改动。

## 所有权和冻结接口

允许写入 src/act2/bridgeCinema.css、src/components/investigation/InvestigationShell.tsx、src/components/investigation/sceneChrome.css、src/scenes/act2/BridgeInvestigation.tsx、src/scenes/act2/LibraryResearch.tsx、src/scenes/act2/LibraryShelf.tsx、src/scenes/act2/LibraryResearch.test.tsx、src/design/library-gazette.css、src/design/libraryCinema.css、src/scenes/act2/SchoolInvestigation.tsx、src/scenes/act2/SchoolInvestigation.test.tsx、src/scenes/act2/schoolJourney/{SchoolJourney,CampusMap,CampusPlace,SchoolFieldNotes,SchoolMaterials}.tsx、src/scenes/act2/schoolJourney/schoolCinema.css、src/scenes/act2/schoolJourney/schoolWalk.css、src/scenes/act2/schoolJourney/schoolJourney.css、docs/work_orders/工单/UX-READING-20261222.md、docs/reviews/UX-READING-20261222.md、维护导航.md、docs/progress_log.md、docs/changelog.md、docs/todo.md。只读沿用 src/core、src/data、data、资源、存档、App 章节挂载、既有调查动作、照片坐标、旧版样式与隔离试玩入口。共享组件只允许向后兼容的可选展示配置和样式。禁止修改未列路径、其他工作树、章节/事件/剧情条件、素材 ID、存档格式、打包配置。不得推送或合并。

## 验收与交付

宽屏 Chrome 真实操作查阅、翻页、卷末说明、校园地图和原件等场景，检查键盘、遮挡、减弱动态及旧样板。执行 git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline、node scripts/release/verify-offline-package.mjs、npm run test:browser。记录唯一写入者、提交、文件、测试、遗留与跨界请求。
