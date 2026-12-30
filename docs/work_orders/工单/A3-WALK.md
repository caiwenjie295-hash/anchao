# A3-WALK 第三幕三空间探索

基线 20c5da1。Codex 主审为唯一写入者，独立工作树 UX-MOUNTAIN-20261228，分支 codex/A3-WALK-three-rooms。

## 目标与验收
按确认方案实现宽屏 T02 和 T07 的走廊、教室、拐角。键鼠移动、透视、遮挡、双人动作、近距离调查、自由折返、返程渐进提示。读档和桌面返回从当前空间入口继续。保留旧档、原剧情与窄屏照片模式。不合并、不推送。

## 冻结接口及文件所有权
允许写入 src/scenes/act3/**、src/act3/**、src/assets/act3Walk/**、src/core/{types,stateManager,domain/act3,compatibility/saveMigration}.ts 及相邻测试、src/story/investigation/act3RoutePolicy.ts、本工单、docs/a3-walk/**、docs/reviews/A3-WALK.md 和维护导航.md。允许新增第三幕专用调查和换房方法。以已有镜头标识定位房间，返程教室缺少独立镜头，允许以可选 returningClassroom 标记补充，保持原 schema、Flag 和资源 ID。只读依赖为原剧情 data/act3_t02.json、data/act3_t07.json、原图及调查框架。禁止修改其他路径。

## 验证与报告
运行 git diff --check、npm test、npm run build、npm run build:offline、npm run test:offline，Chrome 1280×720、1920×1080 试玩含补查、返程、读档与第四幕衔接。报告路径、提交、实测、遗留和跨界请求。
