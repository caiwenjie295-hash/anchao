# 暗潮：电脑端改造云端交接

## 2026-11-12 玻璃物理效果纠偏（APPROVED，本地）

用户纠偏已由Luna Max完成，最终产品/完整门禁068b230（执行bbb603e、9dfb356、c828cd5）。速度驱动dt弹簧追随、方向拉伸和停下回弹；显式复制当前真实照片显示几何，局部SVG位移scale64，形状层与样本逆变换分离，避免照片随轮廓旋转。A1热点在镜片上；PhotoViewport以单独透明marker-layer复用相同planeStyle/worldTransform，保留原按钮、手势、aria与坐标。

主审真实IAB生产页捕获移动scaleX1.115/Y.936，停下回1.00005/.99997，sample=true；无镜片对照与移动/停稳截图见外层QA/glass-physics-*.png。A3放大、平移后两层transform相同，热点能打开原拍立得。716项/138文件、网页/离线构建、默认双轮A–K及扩展四幕/存档/清零/无网络/零运行错误、279文件86,768,887bytes校验、本机Chrome file均通过，最终glass-physics-gate-final.log。旧computed滤镜生效不是折射实测的充分证据，以下前轮记录保留为历史。

定位src/design/liquidGlass/**与PhotoViewport的marker-layer；只显示动态跟随，按键拖动照片时让出操作，未接管拖拽事件。Safari磨砂动态未单独实测，触屏/reduce禁用回退保留；原学校、按钮、桌面、拍立得、素材与main不变。不ZIP、不上传。

## 2026-11-12 学校流程、液态玻璃与稀疏主按钮（APPROVED，本地）

Luna Max产品已集成至codex/UX-DESIGNEER-20261110-review，最终产品与完整组合验收冻结19a61e2。716项/138文件、网页构建、默认双轮A–K及扩展四幕离线/存档重载/清零/无网络/零运行错误、279文件SHA和Mac Chrome file全部通过；1280×800与1440×900学校从记忆到浏览器实看通过。合同、实施、审查与证据见UX-SCHOOL-GLASS-20261111对应文档；外层03_测试与验收/UX-SCHOOL-GLASS-20261111保存日志/截图。

定位：src/design/press-buttons.css只覆盖稀疏调查主CTA，10/7/0硬影；桌面15项样式/尺寸与改前完全一致，六应用85个窗口按钮无新增立体效果。src/design/liquidGlass/接A1与有热点PhotoViewport，Chromium实际径向折射；标准滤镜声明须放WebKit之后以防生产压缩丢失，Blob映射随图清理，触屏/reduce禁用，Safari磨砂运动未单独实测。

学校入口SchoolInvestigation.tsx仅薄适配；独立src/scenes/act2/schoolJourney/中SchoolJourney为视图、SchoolMaterials为原件、useSchoolJourneyController为合法API/回看、schoolJourneyModel为已读步骤/幂等来源，schoolJourney.css以.school-journey与独有shell--school-journey限定样式。顺序记忆→老师→完整成绩与落款→旧笔记→双S→边界判断→浏览器；阅读收入来源，玩家选判断。已确认判断不可改，回看比较可返判断，换步重置局部滚动。改风格优先只动该CSS与材料视图，勿改core/schema13/素材/桌面。

旧Terra报告已完成并作为学校方向参考；旧library隔离入口遗漏A1_SS_FOUND已在QA夹具补合法历史，不删除真实A1前置。原拍立得、素材、main与远程保持；用户要求只本地，不ZIP/上传/合main。手机不专项，旧第一幕持续擦除/接近热点白光仍为独立待办，本轮玻璃不冒称完成那项。

## 2026-11-11 支持片段集中到判断页（APPROVED，本地）

产品fa9ce85：LibraryResearch判断页首部按已读来源显示片段原文与选择/移出；正文support-tab仅现代文说明。openMaterial回看不再自动开支持层，returnToJudgment提供返回并保持选择；支持两来源与原判断规则保持，确认后禁改。新样式锚点judgment-evidence-*；TalesInvestigation.test与scripts/verify-offline覆盖正常UI新路线。合同、实施、审查与详细验收见UX-LIBRARY-JUDGMENT-20261111对应文档。

719项、构建、默认双轮四幕与本机Chrome/完整性、1280/1440真实页面通过；质量脚本因说明提交发生一次包版本标记不一致，受影响构建/完整性/Chrome重验通过，游戏文件表无变化，详见validation。只本地，不打包/上传/合main。已按用户要求创建Terra独立新对话01a1c93e-1ef6-7800-9c67-fa35fb524588，盲测图书馆和学校，先只玩UI，冻结事实后给学校整体流程建议；交接见docs/ux-library-judgment-20261111/盲测交接.md。已启动不代表报告已完成，尚未改学校。

## 2026-11-11 图书馆流畅交互修订（APPROVED，本地）

产品b875e5c已纳入codex/UX-DESIGNEER-20261110-review：书架透明底加黄色边缘光晕；补母志直接记录且留页，页角直入同卷旧录，无T04中间卡；400ms正反纸叶，快速点击/关闭/reduce清理。原拍立得与虚拟桌面保持。719项（137文件）、网页/离线构建、默认双轮四幕/存档/清零/无网络/零错误、279文件SHA和Mac Chrome file通过；1280/1440实际页面通过。定位docs/ux-library-flow-20261111/及同任务工单/review。

用户最新明确不打离线压缩包、不上传GitHub，当前只保留本地，不合main；旧远程/ZIP不含这轮修订。五小时低于30%已获本轮继续授权。手机与旧第一幕擦除/接近热点白光仍是范围外待办。

## 2026-11-11 v4f补丁已合并（APPROVED）

当前改造分支codex/UX-DESIGNEER-20261110-review已纳入用户v4f图书馆、聚光及A4改动；按用户补充取舍保留原PolaroidPhoto，排除补丁的InvestigationDetail/对应测试/polaroidCard.css三项替换。main与第一幕2f013da布局修复不变。定位与验收见docs/ux-library-v4f-20261111/，合同与审查见同任务工单/review。源码本地仍在_worktrees/UX-DESIGNEER-20261110-review。

718项（137文件）通过，网页/离线build通过，279文件86,762,598bytes SHA校验和真实Mac Chrome file通过；新版正常UI路径双轮离线及四幕流程/存档重载/清零/无网络/零运行时错误全部通过。完整gate初次在图片内联断言失败，已加no-inline修复，保留原断言，重跑受影响build/离线/包/Chrome检查通过。最终产品82a8284；最后文档提交仅重建同源包。用户七条待改意见及missing-pages=true保留，手机未专项；旧第一幕擦除/白光请求不在此次图书馆整合中宣称完成。


更新：2026-11-10。

最新用户纠偏节点：`2f013da`修复A1首场景被说明挤没、图片灰绿侧底与动作按钮断行；1280实看/build通过，本轮全量与离线尚未重验。新增“持续擦除黑遮罩+靠近热点白光”尚未实施。五小时剩30%暂停约束仍有效。当前ZIP为旧eb970196；继续先读`docs/work_orders/工单/UX-SCENE-CORRECTIONS-20261110.md`与对应validation，不要把下方上一轮APPROVED当本轮验收。
**三项交互与电脑视觉、完整离线门禁已完成（APPROVED）。691项测试通过；main保持旧版本。**

仓库：<https://github.com/caiwenjie295-hash/anchao>（按用户要求临时公开，可匿名拉取）。
接续分支：`codex/UX-DESIGNEER-20261110-review`；不要使用旧main作为本次改造源码。

参考映射与后续调整先读：[下一步参考与实施清单](docs/ux-designeer-20261110/下一步参考与实施清单.md)。逐项列明指定网站/作品、借鉴点、应用位置、实现顺序与验收标准。

本地改造源码：`/Volumes/IOS开发/解密网页游戏/暗潮-Mac开发包-2026-10-13-78787aba/_worktrees/UX-DESIGNEER-20261110-review`。最新源码与离线运行压缩包位于外层`01_最新交付/`，名称含“三项交互验收”，包含压缩图片和交接说明，不含Git历史或依赖安装目录。

## 用户要求与当前状态

- 电脑端优先，手机端暂不专项处理。
- 虚拟桌面禁止修改：壁纸、图标、任务卡、Dock与窗口外框已经恢复原样，并用同尺寸截图对照。
- 已实施第一轮：开场照片/片名错峰入场；六应用内部视觉；调查页墨蓝工具栏、主次按钮与暖纸特写；章节/进度面板的分隔；A2/A4阅读层。
- 最后收口和验证结果见 `docs/ux-designeer-20261110/implementation.md`、`validation.md`。不得把基线测试或局部测试写成最终全量验收。
- **本轮已实施**：第三幕鼠标聚光调查遮罩、第三幕/第一幕独立照片拍立得特写、图书馆边框/间距专项。实现与最终验收见 `docs/ux-photo-interact-20261110/`。
- 原剧情、Flag、schema13、资源ID、素材、小说文本与主线推进保持原样。

## 本轮三项对应效果

1. 调查照片上显示半透明黑色提示遮罩，提示“移动鼠标调查”；鼠标扫过局部亮起。保留既有高亮热点及键盘操作，不强迫擦开照片，不自动发现线索。连续指针值用ref/CSS变量等处理，不逐帧重渲染整棵React树。
2. 重点整理图书馆目录、书架、正文、翻页工具之间的边框与间距。减少层层卡片，统一内容内距、区块间距与工具分组，保证普通电脑窗口内可用。
3. 点高亮热点后，在现有细节界面展示拍立得式照片：暖白纸边、较厚底边、保留原标题和线索说明，轻微指针倾斜、离开复位；保持关闭/Esc/回焦，减少动态偏好关闭跟随与倾斜。

参考：

- <https://designeer.xyz/finds/burakaslan-2118755268502896747>
- <https://designeer.xyz/finds/heydamir-2115063463063998736>
- <https://designeer.xyz/finds/adityasur11-2111313755112137098>

借鉴交互与版式，不复制参考站的图片、标识、人物或代码。

## 云端启动

先选择上述分支，再阅读 `AGENTS.md`、`维护导航.md` 和 `docs/work_orders/工单/UX-PHOTO-INTERACT-20261110.md`。后续实现遵守独立分支/工作树和文件所有权，不直接改main。

运行环境以 `.node-version` 为准：Node **24.15.0**，npm 11.x。

```sh
npm ci --engine-strict
npm run dev -- --host 0.0.0.0
```

```sh
npm test -- --testTimeout=20000
npm run build
npm run build:offline
npm run test:offline
```

完整门禁 `npm run quality:gate` 还需要可用Chrome；Linux可设置 `ANCHAO_BROWSER=/usr/bin/google-chrome`。仓库已有工作流，分支推送本身不等于CI已经运行。

## 图片与关键路径

压缩图片是普通Git文件，已随分支包含，**无需从本机额外拷贝，也不是LFS占位文件**。

- `src/assets/compressed/`：既有压缩图片/图集及 `asset-map.json`，约41 MiB。
- `src/assets/` 下其他正式WebP目录：后续调查与场景图片；总计272份受Git跟踪的WebP。
- `src/assets/audio/`：既有背景音乐。
- `src/core/assetLoader.ts`、`src/assets/compressed/asset-map.json`：保持现有资源解析，不另写远端图片地址。
- `src/design/theme.css`：仅应用内部与场景的主题、开场、通用按钮/面板；不要把token放回`:root`影响虚拟桌面。
- `src/design/applications.css`：六应用内容。
- `src/design/evidence.css`：调查/阅读/高优先级样式覆盖。
- `src/components/PhotoViewport.tsx`、`src/design/photoInteractions/`：调查遮罩和拍立得展示组件；第三幕显式开启聚光，第一幕仅独立照片复用纸框。
- `src/scenes/act4/Act4NarrativeReader.tsx`：第四幕阅读呈现；不能改原文、分页预算和高水位规则。
- `docs/ux-designeer-20261110/fixture.html` 与 `viewport.html`：开发用隔离内存存档预览，不读写玩家正式存档，不进入正式构建入口。

`node_modules/`、`dist/`、离线生成包和本机日志不上传。云端通过源码重建。
