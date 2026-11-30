# 照片调查验收记录

更新：2026-11-23。分支：`agent/UX-PHOTO-FIRST-20261112-photo-investigation`。

## 资产范围

- 当前 43 张已审核整景均为 1672×941 WebP，与授权 ID 清单逐项一致。原始图片和被拒绝的候选均保留。
- 第二轮比例审计核对第三幕另有 25 张 4:3 镜头：7 张普通环境场景已整景化，18 张文字/物证/取物细节保留原图，逐图理由见 [photo-asset-audit.md](photo-asset-audit.md)。
- `src/assets/ux-photo-wide-20261113/` 的 18 张横向候选（7,990,840 字节）未进入正式构建；逐张 SHA-256 对离线 manifest 核验为 0 个匹配。

## 浏览器实测

使用本机临时 Vite 预览及实际 IAB 页面检查首幕入口和石牌特写。石牌照片裁切为独立内层 `overflow:hidden` 视窗；实测拍立得外框、底部厚纸边、图注和正文均完整显示，figcaption 留在拍立得之外且在弹层内。DOM 几何记录：figure `aspect-ratio:auto`，图注 y=779–798，照片视窗底 y=767，对话框底 y=884。

打开“更多”时，返回桌面 y=190–230、调查进度 y=236–276、章节选择 y=306–346，三者不重叠；章节选择可打开并显示已到达章节。拖动镜片通过专门的 React 测试覆盖：照片按下后移动可见并随速度拉伸，松开回弹并隐藏，控件仍保持隐藏。

本轮尝试用临时保存状态启动第三幕 T00 预览时，页面仍显示首幕入口，未形成新增 T00 场景的浏览器截图；7 个整景的图片来源与热点位置由组件测试逐一验证。新增 T00 整景的独立浏览器目视验收仍待主审完成。

实际 IAB 的 CSS viewport 为 1910×1075；尝试设置 1280×800 的 viewport override 后，页面仍回报 1910×1194，因此本记录不把它冒充为 1280×800 实测。主审承诺另行复核 1280×800、1440×900、1920×1080 并回传截图。

## 自动检查

- `npm test` — 141 个测试文件，735 项通过。
- `npm run build` — 通过。Vite 提示主 JavaScript chunk 大于 500 kB；这是既有构建 advisory。
- `npm run build:offline` — 通过，生成 322 个离线文件，总计 106,156,273 字节。
- `npm run test:offline` — 通过两轮完整流程，包括存档读写、第一至四幕路线、离线本地资源、零外网依赖和零运行时错误。
- `ANCHAO_BROWSER='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:browser` — 未通过：Chrome 在 30 秒上限后仍未退出，Node 返回 `status: null`，测试断言失败。相同页面已由本机 IAB 实际打开和检查；该自动离线 Chrome 冒烟仍需解决环境超时。

离线测试 CSS 选择器匹配器偶尔输出 `BREAK after 15000 iterations` 提示；测试仍成功完成。未上传、打包或合并 main。
