# UX-SCHOOL-WALK-20261204 回母校找王澳
基线 c2a1d35，分支 codex/UX-SCHOOL-WALK-20261204，唯一写入者 Codex。
从微信旧照进入校园，以实景和可步行的地图串起宣传栏、办公室、光荣榜和旧教室，支持自由走访和旧档续查。操场及支线空间可选。学校原件与第一幕符号沿用既有资源。
允许写入 src/scenes/act2/schoolJourney/、SchoolInvestigation 入口和测试、SchoolSymbolComparison 文案、学校关联验收用例、scripts/verify-offline.mjs 学校段、data/task_guides.json 学校提示、本工单及维护导航；只读 act2SchoolData、StateManager、素材、存档。禁止修改其他幕、阶段、Flag、存档结构与公共接口。
验收双顺序、材料读取、旧档、可选场所、窄屏桌面及进入启明。集中执行 npm test、npm run build、npm run build:offline、npm run test:offline 和 git diff --check。报告提交、验证与限制。

同一走访工单的收尾修订：玩家从老师原话和纸面材料各选一处做批注，和小月谈一件还没弄清的事，明确提交检索时才推进到启明。继续复用既有学校 API、个人笔记及浏览器草稿请求；允许同步学校阶段的进度文案及 docs/ux-designeer-20261110/fixture.tsx 的学校收尾试玩定位。允许修订 BrowserApp.tsx 与对应测试的挂载草稿恢复，搜索数据沿用原件。
