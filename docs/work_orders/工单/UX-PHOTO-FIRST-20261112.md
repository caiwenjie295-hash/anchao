# UX-PHOTO-FIRST-20261112 进山调查照片主体化

状态：实现与定向验收完成，留待主审复核。唯一编码执行者：Luna High。执行基线为 `codex/UX-DESIGNEER-20261110-review`，实际提交分支为独立执行分支 `agent/UX-PHOTO-FIRST-20261112-photo-investigation`。

## 文件边界

- 允许写入：`src/scenes/act1/Act1SceneExperience.tsx`、`src/scenes/act1/SceneClueFocus.tsx`、`src/scenes/act1/act1InteractionGuidance.css`、`src/scenes/act1/Act1SceneExperience.test.tsx`、`src/scenes/act1/SceneClueFocus.test.tsx`、`src/scenes/act3/Act3Investigation.tsx`、`src/act3/act3Scene.css`、`src/components/PhotoViewport.tsx`、`src/components/PhotoViewport*.test.tsx`、`src/components/investigation/InvestigationShell.tsx`、`src/components/investigation/InvestigationShell.test.tsx`、`src/components/investigation/InvestigationNavigation.tsx`、`src/components/investigation/InvestigationNavigation.test.tsx`、`src/components/investigation/investigation.css`、`src/design/photoInteractions/photoInteractions.css`、`src/design/photoInteractions/*.test.tsx`、`scripts/verify-offline.mjs`、本工单及 `docs/ux-photo-first-20261112/` 验收文档。共享壳层与导航的改动仅用于照片调查展示。
- 只读依赖：`src/core/`、`src/data/`、`data/`、`src/assets/`、剧情规范与素材。
- 禁止路径：桌面壳层、存档 schema、剧情 Flag/条件、资源 ID 与原素材、学校和图书馆专用样式、发行压缩包；不合并 `main`、不上传。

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
