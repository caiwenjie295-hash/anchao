# A4-CINEMA 第四幕沉浸式演出

基线 f6939c3。只在本地任务分支提交。保留 T01–T10 原文原序、动作门槛、分段高水位、章节回看、旧档与完整版。只读剧情规范、数据、资源表、存档与前三幕，禁止改动未分配文件、依赖、生成物或 main。

## 唯一写入者
- cinema 在 codex/A4-CINEMA-integration 负责工单、维护导航、src/scenes/act4 下的 Act4NarrativeReader.tsx、Act4Experience.tsx、cinema/、reader/（以下除外）、src/act4/act4.css、相关测试与必要公共接入。负责集成两支提交。
- desk 在 agent/A4-CINEMA-desk 负责 src/scenes/act4 下的 desk/、reader/Act4ReaderCover.tsx、Act4PrivateBlog.tsx、privateBlog.css、Act4Ending.tsx 及对应测试。
- escape 在 agent/A4-CINEMA-escape 负责 src/scenes/act4 下的 escape/、reader/Act4LastConsciousness.* 及对应测试。

## 接口
保留已有组件与事件契约。desk/Act4Desk.tsx 和 escape/Act4Escape.tsx 分别具名导出 Act4Desk、Act4Escape，接收 stage、blockId 两个 string、pageIndex、pageCount 两个 number、children ReactNode。由各自组件导入作用域样式 .a4-desk、.a4-escape。外层 .a4-cinema[data-stage]，内部保留原 block-stack、block、segment 和现有交互钩子。T01–04、T10 交给 desk，T09 交给 escape。保留键盘、窄屏、减少动态与无图回退。

## 验收
按用户指示开发期只读核阅，报告路径、提交、未验事项。全部完成后由主审统一执行 git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline 与真实浏览器宽窄屏、存档和离线检查。禁止推送或合入 main。

## 补充接口与验收分工
desk 额外导出 DeskInbox、DeskLogin，escape 提供 EscapeWalk。动作回调归集成层。主审另行指定的验收与打包代理独占 docs/a4-cinema/**、解压后开始.md、启动开发.command、启动开发.cmd 和 scripts/release/package-dev.mjs。剧情依照同目录第四幕_王澳开发计划下的开发计划表、线索与揭示契约和谜题与互动设计。
