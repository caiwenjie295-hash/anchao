# UX-READING-20261222 图书馆与校园宽屏验收

Codex 为本地分支 codex/UX-READING-20261222-wide 唯一写入者。基线 386b3ea，工单 111fbf1，公共顶栏和图书馆 c98a9d0，校园 333b267。未合并或推送，无跨界写入请求。

## 改动

- InvestigationShell.tsx 和 sceneChrome.css 共用调查顶栏，保留章节入口。BridgeInvestigation.tsx 与 bridgeCinema.css 接入。
- LibraryResearch.tsx、对应测试、library-gazette.css 和 libraryCinema.css 处理实景、查阅架、阅读、焦点、卷末对照。短窗口中可独立滚动人物对照，下方保留判断选项。
- SchoolInvestigation.tsx、对应测试、schoolJourney 下 SchoolJourney.tsx、CampusMap.tsx、SchoolMaterials.tsx 和 schoolCinema.css 处理走访、室内实景、原件与成绩转录。无剧情条件、存档、素材变更。同步维护导航、待办、开发记录与更新日志。

## 本机 Chrome 试玩

隔离夹具图书馆与学校分别走通 960×630、1024×768、1280×720、1440×900（减弱动态）、2560×1080。检查书签、缺卷、三篇读完、现代文、改选判断、进校、校内地图、手写落款、教师回忆、笔记重合、批注、与小月对话并进入搜索。1280×720 另查放大、方向键、Esc 焦点返回及留校后再交谈。桥头在 1024×768、1280×720、1440×900 回归出示照片后前往图书馆。无页面或控制台错误。仅覆盖宽屏，窄屏和合并另排。

## 验证

git diff --check、npm test -- --testTimeout=20000（142 文件 737 项）、npm run build 通过。333b267 的离线双轮、324 文件清单和 Chrome 本地启动验证通过。构建仍提示部分分块较大，离线检查出现 csstree-match 迭代提示，运行错误为零。收尾加深纸面反馈并在 960×630 复查反馈颜色和滚动，随后重建离线包并复核清单及启动。
