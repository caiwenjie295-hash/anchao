# UX-PLAYTEST-DESIGN-20261202 四幕视觉试玩修订

基线 `b0407cc`，唯一写入者为 Codex。依据 Sol High 的四幕实玩和用户确认的修改方向。

## 设计

实景保持完整的照片和现场声。用近墨色、可读的冷灰工具和紧凑的动作栏，让画面承担寻找证据的工作。近处薄玻璃与暖金色高光、查看后的勾标承担观察反馈。

聊天、县志、旧站、档案和邮件保留各自的版式。纸面页由原件与宋体正文主导，工具与目录使用现有无衬线体。动作出现的位置跟随被查看的内容。短动效来自已经完成的核对或离场动作，沿用减少动态效果设置。

## 范围与接口

- 第一幕合并桌面调查提示。新消息进入聊天视口后确认阅读。将地点带入入口放在邮件阅读区下缘，恢复场景记录的标题层级。
- 第二幕修正小月对白的深色阅读配色。整理桥头人物索引、高中档案目录、口述和图片的层级。
- 第三幕沿用 T01 的路线规则封住 T00 漏查，并恢复已到过的路段。窄屏宽景采用 4:3 取景，图下「看图」可展开全图和缩放。标牌使用现场与旧合影并排对照，撤离后展示出口照片和已取的笔记。
- 第四幕合并常用翻页按钮与页码，给广播独立的推进入口，把最后一封邮件完整呈现。保留各段已读、回看和结束判定。

只读依赖为 01–04 剧情规范、现有 Flag、存档 schema、资源登记、旧站和县志数据。允许复用已登记的照片和细节图。生成文件、主分支及外部服务不属于本工单。

### 写入路径

- `data/act3_t00.json`、`src/scenes/act3/Act3Investigation.tsx` 及其测试、`src/act3/act3Scene.css`
- `src/components/{AppWindow,PhotoViewport}.tsx`、`src/components/photoViewport.css`、`src/components/investigation/{InvestigationNavigation,InvestigationShell}.tsx`、`src/components/investigationProgress.css`、`src/design/{evidence,press-buttons}.css`
- `src/modules/wechat/WechatApp.tsx`、`src/modules/mail/MailApp.tsx`、`src/modules/mail/mailIdentity.css`、`src/modules/browser/browserSearch.css`、`src/design/applications.css`、`src/styles.css`、`src/scenes/act1/act1InteractionGuidance.css`
- `src/scenes/act2/BridgeInvestigation.tsx`、`src/act2/{t02Bridge,t07Finale}.css`、`src/scenes/act2/schoolJourney/{SchoolJourney,SchoolMaterials}.tsx`、`src/scenes/act2/schoolJourney/schoolJourney.css`
- `src/scenes/act4/Act4NarrativeReader.tsx`、`src/scenes/act4/{Act4ReaderBehavior,Act4LaterExperience}.test.tsx`、`src/scenes/act4/reader/{Act4ReaderPager,Act4ReaderStoryBody,Act4LastConsciousness}.tsx`、广播样式与测试、`src/act4/act4.css`、`src/data/narrative/act4Presentation.ts`、`src/App.test.tsx`
- `scripts/verify-offline.mjs` 中受影响的 UI 路径、维护导航及本工单

## 验收

一次集中运行 `npm test`、`npm run build`、`npm run build:offline`、`npm run test:offline`。在生产网页用隔离进度核对发生改动的关键视图，重点实点第三幕旧档恢复及新线路、正文对比、窄幅构图、第四幕结尾。交付记录注明分支、提交、验证和实际覆盖。

## 验收记录

- 141 个测试文件、729 项通过，网页构建和离线构建通过。离线验收取一轮四幕主线，覆盖图片编辑、线索、存档重载、重置和结局，未发现网络依赖或运行时错误。
- 真实 Chrome 1440×900 实点第一幕新消息及邮件带词、桥头人物和高中档案。第二幕八句对白最低对比为 10.94:1，第三幕记录缺项标题为 11.21:1。电缆和排水沟前进限制、旧档双项回查、标牌两图和撤离镜头均走通。
- 390×844 实点第三幕外门、全图切换及热点，画面宽 390、高 293，字幕紧接画面。第四幕实点九页笔记和 13 步广播，以旧档页码载入完整邮件，触控进入结局。其余窄屏场景未逐页实玩。
- 验收截图在开发包的 `03_测试与验收/视觉修订-20261202`。
