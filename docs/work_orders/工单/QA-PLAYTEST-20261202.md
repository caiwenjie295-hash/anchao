# QA-PLAYTEST-20261202 四幕试玩问题修正

基线采用 `fa985ce`，包含第三幕的液态玻璃与金色光晕。唯一写入者为 Codex。

- 修正预载缓存的单段媒体请求。缓存仍保存完整且已校验的文件，从中读取连续字节时返回正确的 206。保留缓存失败后的源站回退。
- 第三幕外门的两处必要观察为离开对应照片的前置条件。补齐原路回退，已越过线索的旧档可从缺项说明回看已到过的照片，仍须由玩家查看线索。
- 桥头四个人物使用各自的照片区域，人物索引沿用既有入口。第四幕的游戏文本和素材说明统一使用「鸡公岭」。

允许写入 `public/anchao-preload-sw.js`、`scripts/startup/serviceWorker.test.mjs`、`data/act3_t01.json`、`src/core/types.ts` 中的第三幕路线类型、`src/data/act3Data.ts` 及其测试、`src/story/investigation/act3RoutePolicy.ts`、`src/scenes/act3/Act3Investigation.tsx` 及其测试、`src/data/act2BridgePresentation.ts`、`src/scenes/act2/BridgeInvestigation.tsx` 及其测试、`src/act2/t02Bridge.css`、`src/data/narrative/act4Narrative.ts`、`src/data/act4/laterContent.ts`、`data/images.json`、本工单和维护导航。

只读依赖为存档迁移、第三幕阶段和剧情标志、共享照片与液态玻璃组件、桥头照片原件及独立原文。主分支与生成产物不纳入此次提交。

完成后统一验收 `npm test`、网页构建及离线构建与流程。用生产网页核对 Service Worker 已接管后的播放、定位、截图，复现外门旧档返回、桥头宽窄窗口实点和第四幕地名。

## 验收结果

- `npm test` 通过 141 个测试文件的 728 项测试。网页构建、离线构建及 `npm run test:offline` 通过，覆盖四幕流程和存档重载。
- Chrome 使用生产构建和隔离存档。源站只允许采访素材预载，之后所有视频请求由 Worker 缓存提供。字节请求返回 206，16 秒全程可定位，播放、逐字稿定位、拖动至 9.5 秒、截图与并排核对通过。
- 从操场旧档打开两个遗漏的现场观察，补齐后直接进入 T02。操场已观察热点使用透明命中区和金色小标记。
- 在 1440px 桌面和 390px 模拟触屏分别点选四位桥头人物，复验原先误选的坐标。第四幕 T08 翻页读到「鸡公岭」。
