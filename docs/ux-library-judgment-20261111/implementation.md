# 判断页支持片段实施记录

产品提交：`49c06678d2a91ec1edf05e5bbe019412fa4030ed`。

## 实施内容

- 志异原文页的抽屉只保留按需现代文说明，不再提供支持片段的选取或移出按钮。
- 判断页顶部按已读来源分组显示片段出处、标签和原文。每条沿用原 `evidence.id`，用原有 `toggleAct2TaleEvidence` 更新选择；来源计数继续按不同篇目计算。
- 片段数量不足时明确提示至少选择两篇不同来源；满足来源数但未选判断时提示选择暂定判断。移出唯一来源的片段会立即重新阻止确认。
- 回看原文关闭判断面板，不打开说明抽屉。书本末页提供“返回判断”，保留原有选择与推断；回焦到可用的返回按钮。
- 暂定判断已确认后，片段选择按钮与判断选项均禁用。确认动作、Flag、存档结构、正文和分页规则保持原有实现。

## 验证

- `PATH=/private/tmp/node-v24.15.0-darwin-arm64/bin:$PATH node_modules/.bin/vitest run src/scenes/act2/LibraryResearch.test.tsx src/scenes/act2/TalesInvestigation.test.tsx`：2 个测试文件、29 项通过。
- `PATH=/private/tmp/node-v24.15.0-darwin-arm64/bin:$PATH npm run build`：通过。Vite 输出现有的大型主包提示。
- `git diff --check`：通过。

1280×800 / 1440×900 实际界面验收由主审在该提交上完成；本记录不将其列作已验证结果。
