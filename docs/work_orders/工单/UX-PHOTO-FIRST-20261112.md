# UX-PHOTO-FIRST-20261112 进山调查照片主体化

状态：主审要求返修并追加照片扩展验收；在同一执行分支继续实现，留待主审复核。唯一编码执行者：Luna High。执行基线为 `codex/UX-DESIGNEER-20261110-review`，实际提交分支为独立执行分支 `agent/UX-PHOTO-FIRST-20261112-photo-investigation`。

## 文件边界

- 允许写入：`src/scenes/act1/Act1SceneExperience.tsx`、`src/scenes/act1/SceneClueFocus.tsx`、`src/scenes/act1/act1InteractionGuidance.css`、`src/scenes/act1/Act1SceneExperience.test.tsx`、`src/scenes/act1/SceneClueFocus.test.tsx`、`src/scenes/act3/Act3Investigation.tsx`、`src/act3/act3Scene.css`、`src/components/PhotoViewport.tsx`、`src/components/PhotoViewport*.test.tsx`、`src/components/investigation/InvestigationShell.tsx`、`src/components/investigation/InvestigationShell.test.tsx`、`src/components/investigation/InvestigationNavigation.tsx`、`src/components/investigation/InvestigationNavigation.test.tsx`、`src/components/investigation/investigation.css`、`src/design/photoInteractions/photoInteractions.css`、`src/design/photoInteractions/*.test.tsx`、`scripts/verify-offline.mjs`、本工单及 `docs/ux-photo-first-20261112/` 验收文档。共享壳层与导航的改动仅用于照片调查展示。
- 只读依赖：`src/core/`、`src/data/`、`data/`、`src/assets/`、剧情规范与素材。
- 禁止路径：桌面壳层、存档 schema、剧情 Flag/条件、资源 ID 与原素材、学校和图书馆专用样式、发行压缩包；不合并 `main`、不上传。

### 追加返修授权（2026-11-13）

- 用户授权继续处理主审指出的字幕、原图坐标映射、液态玻璃接近热点变金、第一幕洞穴涂鸦常显、扩图加载回退和 16:9 场景照片验证。
- 允许在原清单基础上写入 `src/design/photoInteractions/FilmSubtitle.tsx`、`filmSubtitle.css`、`wideScenePhoto.ts`、对应 `*.test.ts`、`src/design/liquidGlass/LiquidGlassCursor.tsx`、`liquidGlassCursor.css`、`hotspotProximity.test.ts`、`src/components/photoViewport.css`、`src/assets/ux-photo-wide-20261113/`、本工单与同任务验收文档。
- 用户提供的 `/private/tmp/anchao-a1-extensions/*-extension.png` 是第一幕五张扩展底图；只作为新增 16:9 背景压缩入新资源目录，原图保持在中央叠层。T01/T02候选由用户另行准备，执行者不得重复生成。
- 仅可用 AI 图像生成扩展侧边环境，并用运行时原图叠层保持中央原图和线索坐标；禁止用 Python/PIL 制图、拼接或修图，禁止修改现有图片字节。T00_004 已有模板试样；后续扩图还须按实际资产、模板接缝和浏览器结果逐项验收后才登记为完成。
- 照片扩展使用新的旁路资源目录和现有资源 ID 关联，不改 `data/images.json`、资源 ID、剧情、存档或原图；回退时使用当前原图及既有重试行为。
- 初始工单由用户负责第三幕 T00 的其余 9 张扩图；在 2026-11-23 的比例审计追加要求后，范围调整为只保留电缆断点 `IMG_A3_T00_005` 和排水沟 `IMG_A3_T00_010` 的原始物证构图。T00 普通环境照片由主审交付 001–003 候选，本执行分支生成 006–009，并分别保留候选原图和正式 WebP。不得改写证据图片或资源 ID。

### 错位扩图与整景返修（2026-11-15）

- 复核确认 14 张扩图有接缝：Act1 5 张、Act3 9 张。允许为已接入扩图不佳的照片生成完整场景替换图；保留原证据线索含义，并按新场景重新校准热点。
- 纠正第一幕场景身份后，按五张真实原图重新生成并逐线索核对；接入 4 张可信第一幕整景：旧林道、溪谷、留言墙、破庙。入口候选改写题字石门牌匾，保留原图。连同第三幕已通过的 T03_005、T03_006、T04_006、T05_003，共接入 8 张整景；其余 6 张坏扩图已屏蔽并显示完整原图。每张理由见 `docs/ux-photo-first-20261112/photo-asset-audit.md`。
- 根据主审复核，Act1/Act3 照片热点悬停不再画矩形框；热点接近提示通过金色液态玻璃表达。键盘焦点仍清晰可见，“需要提示？”保持短暂柔光提示。
- 留言墙的 14 条剧情文字和破庙“补”字在整景上精确叠回；整景失败回退后原始照片保留真实字迹。原图加载失败时观察按钮显示文字线索，PhotoViewport 重试入口继续可用。
- 留言墙拍立得对没有独立近景的刻字使用原始现场照片裁切，并在裁切中心显示当前选中的准确原文；A.W 优先使用原始独立近景，不生成伪造文字。
- 用户追加比例审计：第三幕另有 25 张 4:3 镜头照片。T00 普通环境 001–003 与 006–009 接入 16:9 整景；T00 电缆断口/排水沟及 T03–T07 的 16 张门牌、窥孔、纸片、厨房物证、隐藏笔记等细节保留原图，分类见照片审计。
- 主审反馈返修：拍立得裁切外层解除继承的 4:3 高度；更多菜单中的章节入口与返回/进度按钮分离；液态镜片在照片拖动时可见并按速度形变，松手回弹，热点与控制按钮仍清空。
- 当前检查：43 张完整场景许可资源。Vitest 141 文件/734 项通过；`npm run build`、`npm run build:offline`、`npm run test:offline` 均通过。离线 manifest SHA-256 确认没有打入 18 张被禁用横向候选。
- 浏览器实测：本机实际视口 1910×1075 检查了首幕入口和石牌裁切弹层；纸框、图注、标题和观察正文都在对话框内。菜单三个按钮 bounding box 无重叠且章节选择可打开。IAB 的 1280×800 覆盖接口未改变页面 CSS viewport；主审负责最终 1280×800、1440×900、1920×1080 截图复核，报告仍待其回传。

## 目标

以第一幕首次进山与第三幕再次进山的照片调查为范围，让照片和热点成为视觉主体。桌面保持平面且不改动；不打包、不上传、不合并 main。手机不作专项。

- 首幕 `src/scenes/act1/Act1SceneExperience.tsx`：精简标题和工具，进度、章节及返回入口集中于按需展开的更多菜单；场景说明及观察记录按需展开，拍照及继续保留明确的可用条件和失败说明。首次操作提示简短且可收起。
- 第三幕 `src/scenes/act3/Act3Investigation.tsx` 已使用 `InvestigationShell` 的 `photoStage`；审查并精简其照片、旁白、现场记录和导航的空间分配，避免重复已有的折叠交互。
- 照片保持原有比例与可见范围；保留热点、键盘访问、缩放/平移、液态玻璃、拍立得、图片加载失败回退及实际剧情门槛。玻璃效果不能遮挡线索。
- 普通热点默认不显示方框；接近时液态玻璃逐渐变金，进入可点击范围后加强提示；原照片及剧情文字、图案保持原样。进图约 20 秒仍有未调查热点时，主动显示“需要提示？”，点击短暂照亮一处未调查热点的大致区域，不自动登记。
- 热点图片统一使用现有 3D `PolaroidPhoto`：有独立近景则显示原近景，否则按热点在原图的位置裁切；不合成/伪造图片。图片缺失或失败时显示真实观察文字与重试。关闭恢复原图和查看位置并回焦；支持减少动态的静态样式。
- 样式尽量放入照片调查专用区域；不得修改桌面、故事数据、核心规则、存档 schema、素材和原资源 ID。共享组件改动须限定到照片调查，不影响图书馆或学校。
- 首次提示计时与高亮只用组件临时状态，不写存档。桌面保持原样，手机不专项。

## 验收

由独立执行分支完成具体编码，报告变更和定向测试；主审审查后在 1280×800 和 1440×900 真实页面分别从首次进山与再次进山验证照片可读、热点点击、拍立得、主行动与回退。按仓库规则执行完整测试及构建、离线和浏览器门禁。保留既有业务断言，不将隔离预览当作真实完整通关。
