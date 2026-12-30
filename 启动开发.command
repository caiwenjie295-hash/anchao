#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npm >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0] !== "24"))'; then
  echo "请安装 Node.js 24（含 npm），推荐 24.15.0。"
  read -r "reply?按回车关闭"
  exit 1
fi
[[ -f node_modules/vite/bin/vite.js ]] || npm ci || exit 1
npm run dev -- --host 127.0.0.1 --open
