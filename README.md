# dsh-task-notify

DeepSeek Harness **宿主级**插件：主会话每轮回复结束后发 macOS 系统通知，并在页面右上角弹出 toast。

挂在宿主层，**所有会话**（含重启前创建的旧会话、任意预设）自动可用。

## 安装

```bash
cd /Users/aryewen/tcode/github/dsh-task-notify
./install.sh
# 重启 DSH：npx @deepseek-ai/dsh web
```

升级 DSH 不会清除安装：组合包层在 profile 的 `dsh.profile.bundles` 里，源码在本仓库。

## 行为

- 只提醒**根会话**从 `running` 回到 `idle`（本轮结束）
- 子代理默认不提醒，避免刷屏
- macOS：`osascript` 系统通知，声音 `Glass`
- Web：`shell.overlay` toast，约 7 秒后消失
- 设置 → Plugins 里可开关：总开关 / 系统通知 / Toast / 子代理

## 配置

用户 patch（`~/.dsh/profiles/web/cordis.patch.yml`）按 `id` 覆盖整行 config（不是深合并）：

```yaml
- id: dsh-task-notify
  name: dsh-task-notify
  config:
    enabled: true
    osNotify: true
    toast: true
    sound: Glass
    notifySubagents: false
```

`sound` 设为空字符串可关闭提示音。
