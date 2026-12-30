# 第四幕本地试玩与浏览器验收

在项目根目录安装依赖后运行 `npm run dev -- --host 127.0.0.1 --port 5177 --strictPort`。访问 http://127.0.0.1:5177/docs/a4-cinema/index.html ，可加 `?stage=T09` 直接从指定阶段开始。预览在载入 App 前把 localStorage 替换为内存存储。刷新重新开始，不写入正式存档。阶段预览补齐前置章节和动作，仅用于观察本阶段。

## 浏览器验收

使用 Node 24.15.0 和项目外的 Playwright 安装。另开一个 PowerShell，在项目根目录根据本机位置设置路径。

```powershell
$env:PLAYWRIGHT_PATH = 'D:\qa\node_modules\playwright\index.mjs'
$env:ANCHAO_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:ANCHAO_OUTPUT = 'D:\qa\screenshots'
node docs/a4-cinema/full.mjs
```

默认从 T01 走到结局。每次创建新目录，保存 PNG、run.log 和各章节入口的 JSON。读档时通过同一页刷新重新载入内存存档。脚本检查翻页、空格、目录、自动阅读、邮件日期、登录、博客、档案、两次步行、广播、最后邮件与结局。截图需人工复核排版和演出。首次进入会额外切换到 390 × 740。可设置 ANCHAO_WIDTH、ANCHAO_HEIGHT 全程使用指定尺寸，ANCHAO_REDUCE=1 请求减少动态。其他端口用 ANCHAO_URL 指定本地 HTTP 根地址。

单独检查后半程可设 `$env:ANCHAO_STAGE = 'T09'`。从之前的章节入口重跑可设 `$env:ANCHAO_RESUME = 'D:\qa\screenshots\anchao-cinema-示例\T09.json'`，优先于阶段参数。然后重新运行同一条 node 命令。恢复后继续走到结局。完整验收前请清除这两个环境变量。

## 本地打包

先由主审完成构建、离线验收和提交。在 Git 工作树运行 `node scripts/release/package-dev.mjs "D:\交付\暗潮开发包.zip"`。目录须已存在，文件须为新文件。可再传一份项目外的 .md、.txt 或 .pdf 验收报告绝对路径。脚本读取 Git 跟踪文件的当前工作副本和已有的暗潮离线目录，不会重建离线版。ZIP32 容量上限约 4 GiB。
