# A3-FULL 第三幕全程步行调查
基线 snapshot/f9e3c45（本地解压快照）。只做本地集成，不上传、不合并主线。
## 目标与边界
T00 车内前奏至 T07 离场，宽屏双人透视步行、遮挡、近场手动观察、回查及渐进提示。保留全部原镜头和观察、阶段前置、Flag、schema、存档、第四幕衔接和窄屏或失败照片回退。
## 唯一写入者
- engine 在 codex/A3-FULL-integration 写 src/scenes/act3/Act3Investigation.tsx 和同级 walk/**（排除 locations/**、evidence/**）、src/core/domain/act3.ts、src/core/stateManager.ts、src/core/types.ts、src/story/investigation/act3RoutePolicy.ts、对应测试、本单和维护导航.md，负责 T02/T07、引擎与本地 cherry-pick。
- locations 在 agent/A3-FULL-locations 写 src/scenes/act3/walk/locations/**、src/assets/act3Walk/locations/**，负责余下六阶段地点。
- evidence 在 agent/A3-FULL-evidence 写 src/scenes/act3/walk/evidence/** 与 docs/a3-walk/** 新文件，负责全章特写、记录与验收脚本。
只读依赖为 data/ 原剧情、调查框架、原图集与音频、A3-WALK 与 A3-SOUND 工单及已有评审。禁止写入其他路径。
## 契约
walk/locations/index.ts 导出 locations: WalkLocation[]，每阶段首间为入口，每房至少一独有数字镜头定位存档。walk/contract.ts 定义地面千分比截线与站位。action 数字为镜头序号，双热点用零基 hotspot，字符串为房间 id 或 exit，requires 为前置镜头号，low 为蹲下。photo 为 IMG_ ID 或导入 URL，foreground 为 polygon() 列表。
walk/evidence/index.tsx 导出 WalkEvidence，参数 stage:Act3ActiveStage、detail:Act3Lens 或 'notes'、found:string[]、hotspot:number、onClose:()=>void、onObserve:(number:number)=>void、fallbackFocus:()=>HTMLElement|null。引擎登记观察及音效。
## 验收
按用户要求禁止过程测试，全部交付后主审统一执行 git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline 和 Chrome 键鼠、存读档、回退及第四幕衔接验收。交付报告列角色、内容、SHA、路径、验证、遗留和跨界请求。

## 本地交接
- locations 192c7ca 与 evidence 771b144、6699cdb 已依次纳入集成分支。原始照片按未裁切比例定位，第一层初访与返程沿用既有宽幅场景。人物为有限帧图集，陪伴角色会避让但不做刚体碰撞。
- 读档恢复房间入口。观察按钮与寻路分离，H 只显示方向，不自动移动或登记线索。T07 回忆在关闭特写时登记，出口仍要求全部返程必需观察。
- 新增 itinerary.test.ts 和 docs/a3-walk/full.mjs 等验收入口。执行者按要求未运行测试、构建或试玩，等待主审统一验收。

## 首轮验收退修
- 主审追加授权 engine 写 src/scenes/act3/FieldTrail.test.tsx。在每个原照片用例中先断言正确房间和阶段，模拟底图失败后保留全部原断言。
- locations 07b17d8 与 evidence 84cc2f0 已纳入本地集成。山路改用原有无人远景，石庙与神龛标记 still。近景 E 优先可看的未读物件，最后一个可用出口为默认前进方向。保留返回与重看，底座受木架观察前置约束。
- 底图 load 后才显示双人图层与操作，低优先级缓存相邻底图。执行者未运行检查，交主审复验。
