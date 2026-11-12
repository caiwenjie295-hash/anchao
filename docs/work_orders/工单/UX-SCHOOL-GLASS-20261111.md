# UX-SCHOOL-GLASS-20261111 立体按钮、液态玻璃与学校叙事调查

基线8281e5a，集成codex/UX-DESIGNEER-20261110-review。用户明确要求具体编码交Luna Max；父只合同/审查/QA集成。只本地，不ZIP、不上传、不合main。电脑优先；原虚拟桌面与拍立得保持。当前修订延续用户允许低于30%继续的授权。

## 产品决定

### 2026-11-12 用户追加：玻璃物理感与真实折射（重新实施中）

用户实看反馈现有透镜缺少拖拽形变和底图折射。前轮滤镜computed生效不能作为底图采样正确的充分证明。本次仅重开B，由原Luna Max在原独立执行树修改src/design/liquidGlass/**，必要时可修改PhotoViewport.tsx/test与A1光标接线以传递原图及显示几何，不改变其布局/加载/热点/缩放业务；其他已完成学校/按钮/拍立得/桌面只读。父负责合同、导航与真实生产验收。

验收需观察鼠标快速移动/转向的速度形变与阻尼回弹，并在相同照片位置对比透镜内外纹理的真实位移；静态边框、高光、模糊及computed滤镜字符串不能替代效果验证。缩放/平移后底图采样须对齐，不抢拖动和热点事件；reduce/coarse及不支持环境保留可用回退，资源和监听清理保持。先提交诊断再实施，局部行为回归和生产构建后父实看；不ZIP、不上传。

### A 低密度关键按钮（按用户最新补充收窄）

用户最新要求桌面控件保持平面，只有调查页等按钮较少时做立体按钮，覆盖此前“所有按钮”说法。采用Uiverse absoluteSTrange参考的主CTA硬阴影10→hover7→active0/下压5px，墨蓝/铜金/暖纸配色，圆角10px；只在低密度关键动作上用，不全局升级按钮。

明确允许：A1页脚拍照/继续；story/journey单个继续CTA；学校当前continue/compare确认/最终判断确认/后续启明按钮；图书馆单个记录与最终确认；A3少量明确前后/结束行动等。使用精准selector或显式标记，不按DOM数量动态切换。大小适配原空间，短CTA不换行、禁用与focus清楚，respect reduce motion。

桌面/全部应用窗口内控件、工具栏、密集列表/章节/进度面板、照片/地图热区、图书馆书脊/目录/页角、支持片段/判断选项、缩放/关闭/次级header操作都维持原平面样式。撤销首版press-buttons.css中范围过广的覆盖，使旧样式自然恢复，不去修改各应用原文件。新样式独立在src/design/press-buttons.css，App只加import；原虚拟桌面壁纸/图标/Dock/任务卡/窗口框/Taskbar完全不改。

### B 液态玻璃指针

参考https://ui.aceternity.com/components/liquid-glass 与官方registry/liquid-glass-demo.json、liquid-glass.json。参考JSON只读已下载/private/tmp/anchao-liquid-glass-reference.json、/private/tmp/anchao-liquid-glass-demo-reference.json。基础组件本身无新依赖，demo只有motion；采用本仓React/CSS/SVG/ref+RAF适配，不盲跑shadcn脚手架或增加Tailwind/Motion/外部图。保留来源注释/链接。

在真实调查照片内用透明玻璃透镜跟随鼠标：折射/弧形高光边缘/轻微弹性跟随，不做全屏漂浮卡片；让热点与原片仍清晰。细指针与可悬停时启用；pointer-events:none不挡热点、拖动/缩放/按键，移出/弹窗/控件区/切图/卸载清理并恢复原指针。Chromium支持时实际SVG折射，Safari/Firefox保留可用的玻璃磨砂/高光回退；reduce motion关闭跟随，reduce transparency避免透明，触屏不出现跟随层。不得向存档逐帧写入，不重复叠遮罩，不改当前PhotoViewport擦除/光晕规则。新组件/数学辅助/样式放src/design/liquidGlass/，与照片业务分离。

接入A1的.scene-image-frame，及PhotoViewport有真实调查hotspots的图片（过滤普通无热点查看器、缩略图、单纯比对/阅读与打开的控件区）。PhotoViewport新增可选liquidGlassCursor覆盖开关，默认按hotspots.length>0判断，marker的几何/事件不变。resourceKey重挂载光标；A1不要改grid/布局或加载修复。

### C 学校流程

不沿用地图工作台与已读3/3/再勾两份清单。按Terra报告及用户确定方向重做：小月变化前的记忆/旧照引入→老师的两个月休学与返校后变化→一份完整成绩材料（原名次页和原感谢落款同处顺读）→旧教室笔记→双S并排/重合对照→有证据边界的最终判断→浏览器核查启明。每一步提出一个新问题并由实际材料回答，允许回看已到内容，当前问题/下一步清楚；不把后面启明结论提前写入前段。

阅读与登记合并：玩家主动进入某材料后，沿既有visit/inspect/read API登记它，不再额外“记下”再勾来源。对已显示且合法读到的学校材料首次登记时用既有toggleAct2SchoolEvidence同步收入来源（幂等、只补未收且已读，不自动选判断、不在入口先读全部）。无需在最后重复勾材料，展示收集到的事实及未知，让玩家主动选有边界判断并确认。保留manager原两来源/比较/判断确认门槛与schema13，错误因果推断仍不接受。若旧存档已读但未选，进入最后整理时可按已读Flag补齐原支持来源一次；不改core。

学校新模块独立放src/scenes/act2/schoolJourney/：控制/步骤派生与视图/材料组件分开，样式schoolJourney.css以.school-journey与--school-*局部变量管理。SchoolInvestigation.tsx仅兼容入口适配，SchoolSymbolComparison.tsx可复用并修清晰确认与缺条件说明，新学校不依赖旧地图CSS堆叠。原故事原句/成绩600,400,300,130,88,53,20/手写原图/原文ID与资源字节保持；不伪造整张新证据图，可用HTML把两张原件排成一份完整成绩材料，原件缩放/失败转录可达。

双S主动作在并排和重合两种视图均明确可见，文案只支持形状相似、来源未明；不把切overlay/精确对齐当隐形条件。保留原A1与笔记材料前置，缺材料清楚说明；不得偷设A1发现Flag。注意Terra自然从旧library隔离入口进入学校时，那个QA入口历史缺A1_SS_FOUND，不能据此删除真实游戏规则：父负责修该隔离历史并单列，不冒充产品主线bug已证实。

## 文件所有权

唯一执行Luna Max，新独立agent/UX-SCHOOL-GLASS-20261111-luna-max工作树，允许：
- src/App.tsx（只加press-buttons.css import）与src/design/press-buttons.css
- src/design/liquidGlass/**
- src/components/PhotoViewport.tsx及src/components/PhotoViewport.test.tsx、src/design/photoInteractions/PhotoViewportSpotlight.test.tsx（仅必要交互兼容）
- src/components/PhotoViewport.cover.test.tsx（最终组合验收发现旧matchMedia mock把所有查询共用单个listener；修为按查询分别分发；后续玻璃分层允许新增照片/marker层几何与变换一致断言，不改既有控件/缩放/回焦/区域拖动断言）
- src/scenes/act1/Act1SceneExperience.tsx及同名test（仅接入光标，不改原状态/布局）
- src/scenes/act2/SchoolInvestigation.tsx、SchoolInvestigation.test.tsx、SchoolSymbolComparison.tsx、SchoolSymbolComparison.test.tsx
- src/scenes/act2/schoolJourney/**
- src/scenes/act2/Act2SpaciousLayout.test.tsx（仅学校用例迁移，桥头用例不改）
- docs/ux-school-glass-20261111/implementation.md

其他只读，禁止core/data/story生产代码、原素材、Desktop/Taskbar、依赖/锁文件/构建配置与其他历史工作树。父独占当前合同/同目录其他docs/review/导航/进度、scripts/verify-offline.mjs与src/story/act2T01T05.acceptance.test.ts（仅正常UI迁移、保留业务）、docs/ux-casepath-20261003/validation/fixtureCheckpoints.ts、fixtureCheckpoints.test.ts（只修前序历史A1_SS_FOUND）、QA夹具配置与外层QA目录。

## 接线接口与节点顺序

SchoolJourney根.school-journey，data-school-step=memory|teacher|results|notebook|compare|judgment|complete。当前下一步用data-school-action=continue；回看用data-school-go=<step>且不得跳未读后续。末尾保留data-action-id=A2_T05_CONFIRM_TIMELINE与A2_T05_TO_QIMING，判断选项data-school-inference=<原ID>；两原件data-asset-id仍用原ID，成绩文字转录用data-school-ranks容器，其中strong为依次七个名次。SchoolSymbolComparison保留图案range的aria-label与t05-comparison根，可新增data-school-action=confirm-symbol。未到相应步不自动登记后续材料，完成后返回/旧存档可复看。

按3个可审查节点提交：A按钮→B光标→C学校。每节点先局部验证与diff-check给SHA，父可先审查真实页面；学校必须新流程/旧存档/未到不登记/错误判断/比较与继续等行为回归，保留原core规则，旧地图UI断言按本需求迁移但不弱化业务断言。动态光标需定位/鼠标离开/重绑/粗指针/reduce/无画布或滤镜回退清理行为测试；纯按钮样式真实页面检查即可，不写镜像CSS单元测试。

最终父冻结产品后跑一次完整quality gate（137+测试全组/网页build/离线运行/双轮四幕/完整性/本机Chrome），期间不要纳入新文档提交以免包版本检查不一致。实际1280/1440验证学校从记忆到浏览器完整走通；原桌面对比/六应用和工具栏保持平面、A1/A2图书馆/A3/A4少量CTA立体、小控件不挤/短CTA不换行/禁用与焦点，以及A1和PhotoViewport玻璃跟随与热点点击/缩放/离开回退。仅本地QA，不打ZIP不推送。父通过后写APPROVED、更新维护导航记录独立样式区域。
