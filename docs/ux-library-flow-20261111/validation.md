# 图书馆交互修订验收

状态：实施中。用户已允许本轮低于30%继续；基线318b363。不得把旧718项/离线结果作为本轮完成证据。

初始已在真实1280x800 iframe复现：书架热区matches:hover=true时背景rgb(233,238,233)、shadow=none；通用investigation.css的button:hover:not(:disabled)特异度高于原consult:hover，造成灰块。现有翻页仅纸角/边框nudge，不能代表纸页翻动。

最终需记录：hover背景透明/仅黄边、键盘焦点；补母志直接记录后同页、证据状态与防重复；页角下一页无T04转场且原阶段/Flag保持；正反翻页层、快速翻页最多一层、结束清理、reduce静态；1280/1440真浏览器及完整gate/离线/Chrome/hash。原拍立得与桌面保持。

产物/截图位于外层03_测试与验收/UX-LIBRARY-FLOW-20261111，不进Git。
