# 按钮、液态玻璃与学校流程最终验收

结论：APPROVED，本地。完整验收与最终产品冻结19a61e2aaca82528187fdb1f4416e1bf61a20867；后续只有审查/导航文档提交，不把生成目录作为新交付包。原桌面、拍立得、素材和main保持，未创建ZIP或上传。

## 完整组合检查

Node24.15.0，ANCHAO_BROWSER为本机Google Chrome，执行npm run quality:gate -- --base-ref=8281e5a。最终quality-gate-final.log以QUALITY GATE PASSED结束。

- 138测试文件、716项：unit180、component505、acceptance31全部通过。
- TypeScript、网页构建、离线构建通过。
- 默认双轮A–K流程、四幕新学校/图书馆正常UI路线、照片编辑、存档重载、结束、清零及干净重载通过；没有缩短轮数、移除断言或放宽超时。
- 本地资源、无外部网络资源、零运行错误通过；279文件、86,765,591 bytes完整性校验通过；真实Mac Chrome以file方式挂载桌面与本地图像通过。
- 受保护src/core、src/data、src/assets、Desktop/Taskbar、依赖及锁文件相对8281e5a无变更。

首次门禁quality-gate.log在组件组一项旧PhotoViewport.cover测试失败：mock把全部媒体查询共用一个最后listener，新光标注册覆盖了compact查询模拟。c22b3b4/父ecb95ea将模拟改为按查询缓存和分发监听，原控件/缩放/重置断言均保留，目标16项通过后重跑完整门禁通过。未为测试更改产品行为。ecb95eac先前完整门禁已通过；最终补学校标题outline:none的局部!important，避免通用焦点样式覆盖。19a61e2再次完整门禁通过，实际标题outlineStyle=none，按钮焦点不变；最终日志为此次结果，前一通过日志另存quality-gate-ecb95eac.log。现有主chunk警告和JSDOM CSS匹配提示未改阈值。

## 真实桌面页面

1280×800与1440×900在生产构建隔离夹具走通memory→teacher→results→notebook→compare→judgment→complete→浏览器：原两张回忆照片、老师原文、七个名次600/400/300/130/88/53/20、成绩与致谢两原件、旧笔记均可见；原件放大/关闭、两种比较布局、回看已达步骤、错误因果阻断、正确判断、完成后锁定及浏览器后续均通过。比较并排初始有明确确认，重合不要求对齐。换步后局部scene.scrollTop=0，标题回到可见位置，无横向溢出。真实App正常微信进入及重载验收单独1项通过。

实看修正：笔记主图显式与局部同处grid首格，避免主图被排到第二行；程序聚焦标题不画交互框；长页换步不继承旧滚动。所有修复由Luna Max提交，已纳入最终门禁。

桌面15项控件底色/圆角/阴影/padding/宽高与改前JSON完全一致。六应用85个窗口按钮无新增10px立体投影；仅调查主CTA采用铜金10px阴影/10px圆角，判断项和工具栏保持平面。证据desktop-final.json与flat-application-final.json。

## 液态玻璃与拍立得

Chromium生产页面A1/A3的mode=refract、标准backdrop-filter=url(...) saturate(...) brightness(...)且透镜可见。A1/A3热点打开原特写/拍立得；A3放大至125%仍可跟随，打开特写时隐藏，移出照片隐藏。reduce与coarse夹具条件均禁用；组件覆盖无画布/无滤镜磨砂、reduced transparency、重绑及Blob回收。父光标局部2文件5项通过。

初版生产只保留WebKit别名，Chromiumcomputed值none；efbac6c/父89cd668调整声明顺序后重新构建实看通过。不能用玻璃边框出现替代折射验证。

Safari真实打开A1并点击热点特写通过；磨砂跟随未作单独动态验收，兼容选择与无画布回退由组件测试覆盖。手机不专项；旧A1持续擦除/接近热点白光不在本轮完成声明内。

## 定位与证据

外层03_测试与验收/UX-SCHOOL-GLASS-20261111：quality-gate-final.log为最终完整结果，quality-gate.log保留首次失败；school-app-integration.log为真实App接线。screenshots中school-final-preview-1440.png、school-memory-1280.png、school-notebook-fixed-1440.png、school-judgment-final-1280.png与school-judgment-1440.png为学校；liquid-glass-a1-production-1280.png、liquid-glass-a3-production-1280.png及polaroid-preserved-a3.png为照片交互。旧阶段截图不作为最终结果。

独立风格区src/scenes/act2/schoolJourney/schoolJourney.css；数据/读源/步骤API定位同目录schoolJourneyModel与useSchoolJourneyController。预览使用隔离内存存档，刷新回到夹具入口，不读写玩家存档。

## 2026-11-12 用户纠偏：物理形变与实际底图折射

APPROVED，最终冻结068b230，完整日志glass-physics-gate-final.log以QUALITY GATE PASSED结束。716项/138文件、TypeScript/网页/离线构建、默认双轮A–K与扩展四幕、存档重载/清零/无网络/零运行错误、279文件86,768,887bytes及本机Chrome file全部通过。a69c38c首次物理节点全门禁亦通过，随后补热点分层，再以068b230完成最终全门禁。

前版只有lerp位置与倾斜，没有速度形变；位移强度约4px且依赖backdrop输入，computed字符串不能证明用户看到折射。现以当前真实img的显示bbox/object-fit/object-position复制照片采样，filter primitive显式userSpace并将位移scale提高到64；镜片轮廓随速度旋转拉伸，样本层反向补偿，避免整体照片跟着旋转；角度/形状均停稳后才停帧。仍是前端视觉近似，不声称光学光线追踪。

真实IAB鼠标通过scroll坐标0页仅移动指针，无运行时改DOM伪造：移动捕获scaleX1.115、Y.936，停下回1.00005/.99997，sample=true；保存同一位置无镜片对照、移动及停稳照片。A1提高手写热点层级，避免clone遮字；PhotoViewport将原单实例按钮移到透明marker-layer，复用同一planeStyle/worldTransform，父层pointer-events:none、按钮auto，手势和aria原样。A3真实放大/平移后两个transform一致，热点正常点开原拍立得；源码/定向回归同时核对缩放平移、区域拖动和轻点激活。

证据：screenshots/glass-physics-baseline.png、glass-physics-moving.png、glass-physics-settled.png为位移/回弹初始对照；glass-physics-final-moving.png为热点上层修订后；glass-physics-a3-zoom-pan.png为查看器平移缩放。原生Chrome子代理仅确认照片载入，未捕获动态，不把该结果冒充动态验收；动态证据由父IAB取得。Safari磨砂动态未专项，触屏/reduce保留原回退。原学校/桌面/拍立得/素材/main保持，不打ZIP/上传。
