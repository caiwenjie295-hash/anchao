# 第三幕宽屏全程验收

本地 Vite 启动后访问 /docs/a3-walk/full.html，从第三幕启程过场开始。页面先将 localStorage 隔离到内存，手动刷新从头开始。脚本使用新的浏览器上下文，重载时从本次标签页的临时快照恢复，不读写正式存档。

在项目根目录运行，所需依赖为项目 Node、Vite、Playwright 和 Chrome 或 Chromium。按本机位置设置模块入口和浏览器路径，已安装可直接解析的 Playwright 和匹配 Chromium 时可以省略这两项。

```powershell
$env:ANCHAO_URL = 'http://127.0.0.1:5177'
$env:PLAYWRIGHT_PATH = 'D:\暗潮开发\A3-worktrees\qa-tools\node_modules\playwright\index.mjs'
$env:ANCHAO_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node docs/a3-walk/full.mjs
```

服务端可用 npm run dev -- --host 127.0.0.1 --port 5177 --strictPort 启动。脚本默认使用 1280 × 720，ANCHAO_WIDTH、ANCHAO_HEIGHT 可改为 1920 和 1080，ANCHAO_REDUCE=1 使用减弱动态。ANCHAO_OUTPUT 指定项目外的输出父目录，默认在系统临时目录下。终端首行打印本次新建的目录。run.log 记录动作和异常，出错时尝试保存 failure.png。

脚本只读取场景配置来确定点击坐标，以按钮、地面行走、E 和 C 操作各处调查。依次核对启程、校门合影、双热点、漏查折返、黑板划痕、回看不写入、两张词表、旧照放大、消防栓回忆、笔记与第四幕衔接。在教室和返程各重载一次并经桌面续查。最后以返程快照缩窄至 820 × 700，检查照片模式。图像构图、声音和动作自然度仍需人工观察。

每处正常截图前等待步行底图及弹窗图片加载并完成解码。山路入口 trail.png 检查双人步行，cable.png 与 cable-break.png 检查电缆近景独立显示。石庙与厨房尽头使用静景按钮，检查没有人物。校门与石庙地点分别保存为 gate.png 和 temple.png，照片对照另存为 gate-comparison.png 和 temple-comparison.png。进入第四幕 T01 后核对第三幕已调查的不同线索正好 59 条。
