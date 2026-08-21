#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROFILE="${DSH_PROFILE:-web}"

if command -v dsh >/dev/null 2>&1; then
  DSH=(dsh)
else
  command -v npx >/dev/null 2>&1 || { echo "错误：未找到 dsh 或 npx" >&2; exit 1; }
  DSH=(npx --yes @deepseek-ai/dsh)
fi

echo "==> 1/2 dsh plugin --profile $PROFILE add $REPO_DIR"
"${DSH[@]}" plugin --profile "$PROFILE" add "$REPO_DIR"

echo "==> 2/2 链接宿主 peer"
if [ ! -e "${DSH_HOME:-$HOME/.dsh}/profiles/node_modules/@deepseek-ai/schemastery" ]; then
  echo "    profiles/node_modules 尚未愈合，先跑一次 --dump-config"
  "${DSH[@]}" --profile "$PROFILE" --dump-config >/dev/null
fi
node "$REPO_DIR/scripts/link-host-peers.mjs"

echo "完成。重启 DSH（npx @deepseek-ai/dsh web）。可用 dsh --profile $PROFILE --dump-config 确认存在 # == dsh-task-notify 层。"
