# UX-LIBRARY-FLOW-20261111 图书馆交互修订

用户当前明确三项修订，且已明确授权“这次继续，允许低于30%”，本任务不再按旧30%线停。基线318b363；原拍立得、虚拟桌面、第一幕修复/main/素材/剧情/存档核心不改。

目标：①全景查阅架热区hover不出现灰色矩形，只黄色边缘柔光，焦点可见，按钮仍可点；兼顾架内书脊不被通用hover灰底覆盖。②补母志页“记录/摘录”直接保存既有证据/笔记，留在当前补母志页显示已记录，去掉多余摘录抽屉步骤、后记CTA/继续转场；页角下一页顺滑进入同卷志异（保持卷末分题页与三篇内容）。③真实可见的正/反纸页翻动，约400ms，可有翻页纸叶/光影；不只整本淡入淡出。减少动态不翻，快速连续翻页/关闭/换书/卸载要清理，不叠动画，不改变分页/Flag。

唯一产品写入Luna Max，在新agent/UX-LIBRARY-FLOW-20261111-luna-max树/分支。允许：src/scenes/act2/LibraryResearch.tsx、LibraryResearch.test.tsx；src/design/library-gazette.css；src/design/evidence.css（仅新library冲突必要限定）；docs/ux-library-flow-20261111/implementation.md。新展示叶子若必要仅src/scenes/act2/libraryPageTurn.tsx和同目录libraryPageTurn.test.tsx。未列出路径只读，禁止core/data/story生产代码/App/桌面/素材/原文/依赖/构建配置。原库测试可按用户新流程迁移但不弱化读页/可选记录/两来源/判断规则。

主审独占：src/story/act2T01T03.acceptance.test.ts（仅新直接记录/页角续读的实际App验收迁移）；本合同、docs/ux-library-flow-20261111/除implementation.md外文档；docs/reviews/同任务md；维护导航/CLOUD_HANDOFF/progress/changelog/todo；scripts/verify-offline.mjs（UI步骤与T04不出现的断言迁移，原双轮/四幕/业务/无网络/零错误/清零/超时全部保留）。

T04去转场建议：enterEndmatter从library通过原manager.setAct2Stage('tales')后，调用现有manager.acknowledgeStoryTransition('TRANSITION_A2_T04')记录此处已无转场；仅已达条件时，保持原剧情Flag和阶段动作。不改transition数据/核心逻辑，不自动推进其他阶段。新增回归断言getPendingStoryTransition不会再返回T04，旧版存档保留兼容；主审实际App预览检查无闪卡。

样式先读最终cascade，不照抄文件开头历史规则，保持当前金框/双页/flex与测量分页，动画不改变测量面板或抽屉分页。可能旧theme.css通用hover specificity更高，局部排除/高特异覆盖透明背景，光晕不可变成填充矩形。原静止照片与纸卡不涉及。

执行：一次完成小范围源码+相关回归/build后尽快提交SHA；不要扩大重构、依赖或重复全量检查。主审纳入后1280/1440真浏览器：指针hover无灰底/黄边；记录留页、下一页无转场；动画与快速翻页/静态回退，原内容不裁切；然后完整quality gate与离线、本机Chrome、包hash；通过再推原review分支，不合main。最终交付源码/离线包同源。

最终状态：APPROVED，产品b875e5c；完整719项/离线/真实桌面验收通过。用户后续明确“无需打包离线包或上传GitHub，等需要时再说”，因此撤销本合同早先推送/ZIP交付安排，只提交本地源码与验收文档，不合main。
