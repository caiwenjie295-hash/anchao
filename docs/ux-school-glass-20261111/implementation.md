# UX-SCHOOL-GLASS-20261111 实施记录

## 交付范围

- **A 立体主行动钮**：保持虚拟桌面、密集工具和列表按钮的原平面样式，只给少数调查主行动使用墨蓝/铜金硬阴影及按压反馈。A 由 `7034810` 完成，父审实际比对确认桌面控件没有变化。
- **B 液态玻璃指针**：以本地 canvas 位移图和临时 Blob URL 绘制径向折射透镜；不内嵌 `data:image`，在工具区/按下拖动/离开/滚动或窗口变化时清理，保留照片热点上的跟随，粗指针及减少透明度设置不显示透镜。`c0d1cb3` 完成组件，`efbac6c` 调整 WebKit 与标准 `backdrop-filter` 声明顺序，使 Vite production CSS 保留标准滤镜。
- **C 学校流程**：把原地图工作台换为材料驱动的 `memory → teacher → results → notebook → compare → judgment → complete`。原照片、聊天、成绩和笔记继续复用原资产与 StateManager API；进入已读材料时登记对应来源，只补旧存档中已经有已读 Flag 的支持来源，不替玩家选择判断。双 S 可并排或重合确认；完成后再进入启明浏览器。

## 学校回看与保存

- 流程入口从既有已读状态恢复：老师回忆、完整成绩/致谢、笔记、双 S 比较、暂定时间线和完成状态均对应各自已到步骤。
- 页面导航显示持久已读高水位和本次到达的最高步骤；未知后续步骤不可跳过，已读步骤可直接回看。重进会从保存状态恢复。
- 回看已确认的双 S 比较时提供“返回判断，继续整理”，不要求重复确认；回看原材料不会清空来源或已选判断。
- 时间线确认完成后，回看时判断项保持禁用，组件也会忽略后续修改请求，避免污染已确认存档。
- 原件图片可放大查看并关闭回焦；图片加载失败时显示说明，成绩转录仍可读。成绩转录包含原七个名次。
- 没有更改 core、业务规则、存档 schema 或桌面。错误因果判断继续被原 manager 规则阻止；A1 首幕符号 Flag 仍须真实获得。

## 验证

- `PATH=/private/tmp/node-v24.15.0-darwin-arm64/bin:$PATH node node_modules/vitest/vitest.mjs run src/scenes/act2/SchoolInvestigation.test.tsx src/scenes/act2/SchoolSymbolComparison.test.tsx src/scenes/act2/Act2SpaciousLayout.test.tsx`：3 个文件、10 项通过。
- `PATH=/private/tmp/node-v24.15.0-darwin-arm64/bin:$PATH node node_modules/typescript/bin/tsc -b`：通过。
- `PATH=/private/tmp/node-v24.15.0-darwin-arm64/bin:$PATH node node_modules/vite/bin/vite.js build`：通过。Vite 仍提示现有单一主 chunk 超过 500 kB；本次不做代码拆分。
- `git diff --check`：通过。

父审负责 App/offline 接线、全量门禁及学校流程真实浏览器验收；本记录不把这些尚未由本分支执行的验证标为已完成。B 的生产滤镜已由父审在实际 Chromium 页面复核，Safari 的磨砂动效未单独验证。
