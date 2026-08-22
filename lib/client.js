window.__ModuleLoader__.load({
  id: "dsh-task-notify",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    var React = require("react");

    var NS = "task-notify";
    var CSS_ID = "dsh-task-notify-css";

    var T = {
      card: "#ffffff",
      ink: "#1a1a1c",
      mute: "#6b6d73",
      line: "#2eab61",
      hairline: "#dcdde1",
      settingsBg: "var(--dsw-alias-bg-layer-1)",
      settingsInk: "var(--dsw-alias-label-primary)",
      settingsMute: "var(--dsw-alias-label-secondary)",
      settingsBorder: "var(--dsw-alias-border-l1)",
    };

    var DEFAULTS = {
      enabled: true,
      osNotify: true,
      toast: true,
      toastMs: 30000,
      sound: "Glass",
      notifySubagents: false,
    };

    var settingsStore = { value: null, subs: [] };
    var toastStore = { items: [], subs: [] };

    function emit(store) {
      for (var i = 0; i < store.subs.length; i++) store.subs[i]();
    }

    function subscribe(store, fn) {
      store.subs.push(fn);
      return function () {
        store.subs = store.subs.filter(function (item) { return item !== fn; });
      };
    }

    function useStore(store) {
      var tick = React.useState(0);
      React.useEffect(function () {
        return subscribe(store, function () { tick[1](function (n) { return n + 1; }); });
      }, []);
      return store;
    }

    function currentSettings() {
      return settingsStore.value || DEFAULTS;
    }

    function readSettings(api) {
      if (!api) return Promise.resolve(null);
      return api.settings.describe({}).then(function (res) {
        if (!(res && res.result && res.result.ok)) return null;
        var namespaces = res.result.value.namespaces || [];
        var nsView = namespaces.find(function (n) { return n.ns === NS; });
        if (!nsView || !nsView.value) return null;
        var value = nsView.value;
        return {
          enabled: value.enabled !== false,
          osNotify: value.osNotify !== false,
          toast: value.toast !== false,
          toastMs: typeof value.toastMs === "number" && value.toastMs >= 0 ? value.toastMs : DEFAULTS.toastMs,
          sound: typeof value.sound === "string" ? value.sound : DEFAULTS.sound,
          notifySubagents: value.notifySubagents === true,
          revision: nsView.revision,
        };
      }).catch(function () { return null; });
    }

    function refreshSettings(api) {
      readSettings(api).then(function (value) {
        if (value) {
          settingsStore.value = value;
          emit(settingsStore);
        }
      });
    }

    function patchSettings(api, path, value) {
      if (!api) return;
      api.settings.mutate({
        ns: NS,
        ops: [{ op: "set", path: path, value: value }],
      }).catch(function () {});
    }

    function addToast(item) {
      var next = toastStore.items.concat([item]);
      toastStore.items = next.length > 5 ? next.slice(next.length - 5) : next;
      emit(toastStore);
      var ms = currentSettings().toastMs;
      if (ms > 0) setTimeout(function () { dismissToast(item.id); }, ms);
    }

    function dismissToast(id) {
      toastStore.items = toastStore.items.filter(function (item) { return item.id !== id; });
      emit(toastStore);
    }

    function ensureCss() {
      if (typeof document === "undefined") return function () {};
      if (document.querySelector("style[data-plugin-css=" + JSON.stringify(CSS_ID) + "]")) {
        return function () {};
      }
      var tag = document.createElement("style");
      tag.dataset.plugin = "dsh-task-notify";
      tag.dataset.pluginCss = CSS_ID;
      tag.textContent = [
        ".dsh-done-layer { position: absolute; inset: 0; pointer-events: none; }",
        ".dsh-done-stack { position: absolute; top: 16px; right: 16px; display: flex; flex-direction: column; gap: 8px; max-width: 360px; pointer-events: auto; }",
        ".dsh-done-toast { position: relative; background: " + T.card + "; color: " + T.ink + "; border: 1px solid " + T.hairline + "; border-left: 4px solid " + T.line + "; border-radius: 12px; padding: 12px 30px 12px 14px; box-shadow: 0 10px 28px rgba(16,16,20,.16); cursor: pointer; }",
        ".dsh-done-kicker { font-size: 12px; font-weight: 600; letter-spacing: .02em; color: " + T.line + "; margin-bottom: 4px; }",
        ".dsh-done-body { font-size: 13px; color: " + T.ink + "; line-height: 1.4; }",
        ".dsh-done-close { position: absolute; top: 8px; right: 8px; border: 0; background: transparent; color: " + T.mute + "; cursor: pointer; font-size: 14px; line-height: 1; padding: 0; }",
        ".dsh-done-card { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 8px; border: 1px solid " + T.settingsBorder + "; background: " + T.settingsBg + "; }",
        ".dsh-done-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; color: " + T.settingsInk + "; }",
        ".dsh-done-hint { font-size: 12px; color: " + T.settingsMute + "; line-height: 1.5; }",
      ].join("\n");
      document.head.appendChild(tag);
      return function () {
        if (tag.parentNode) tag.parentNode.removeChild(tag);
      };
    }

    function ToastStack(props) {
      var useSessions = props.useSessions;
      var ids = useSessions(function (s) { return s.ids; });
      var byId = useSessions(function (s) { return s.byId; });
      useStore(toastStore);
      useStore(settingsStore);
      var prevRef = React.useRef({});

      React.useEffect(function () {
        var prev = prevRef.current;
        var next = {};
        var opts = currentSettings();
        for (var i = 0; i < ids.length; i++) {
          var id = ids[i];
          var row = byId[id];
          if (!row) continue;
          var running = row.running === true;
          next[id] = running;
          if (prev[id] === true && running === false) {
            if (!opts.enabled || !opts.toast) continue;
            if (!opts.notifySubagents && row.parentId) continue;
            addToast({
              id: id + ":" + Date.now(),
              title: "任务完成",
              body: row.title || row.displayTitle || "会话已结束本轮回复",
            });
          }
        }
        prevRef.current = next;
      }, [ids, byId]);

      if (toastStore.items.length === 0) return null;
      return React.createElement("div", { className: "dsh-done-layer" },
        React.createElement("div", { className: "dsh-done-stack" },
          toastStore.items.map(function (item) {
            return React.createElement("div", {
              key: item.id,
              className: "dsh-done-toast",
              onClick: function () { dismissToast(item.id); },
            },
              React.createElement("div", { className: "dsh-done-kicker" }, item.title),
              React.createElement("div", { className: "dsh-done-body" }, item.body),
              React.createElement("button", {
                className: "dsh-done-close",
                type: "button",
                "aria-label": "关闭",
                onClick: function (event) {
                  event.stopPropagation();
                  dismissToast(item.id);
                },
              }, "×")
            );
          })
        )
      );
    }

    function Toggle(props) {
      return React.createElement("label", { className: "dsh-done-row" },
        React.createElement("span", null, props.label),
        React.createElement("input", {
          type: "checkbox",
          checked: props.checked,
          onChange: function (event) { props.onChange(event.target.checked); },
        })
      );
    }

    function SettingsCard(props) {
      useStore(settingsStore);
      var api = props.api;
      var opts = currentSettings();
      return React.createElement("div", { className: "dsh-done-card" },
        React.createElement("div", { className: "dsh-done-hint" }, "主会话每轮回复结束后提醒。页面 Toast 和系统 HUD 默认都停留 30 秒。"),
        React.createElement(Toggle, {
          label: "启用提醒",
          checked: opts.enabled,
          onChange: function (v) { patchSettings(api, ["enabled"], v); },
        }),
        React.createElement(Toggle, {
          label: "macOS 系统通知",
          checked: opts.osNotify,
          onChange: function (v) { patchSettings(api, ["osNotify"], v); },
        }),
        React.createElement(Toggle, {
          label: "页面右上角 Toast",
          checked: opts.toast,
          onChange: function (v) { patchSettings(api, ["toast"], v); },
        }),
        React.createElement(Toggle, {
          label: "也提醒子代理",
          checked: opts.notifySubagents,
          onChange: function (v) { patchSettings(api, ["notifySubagents"], v); },
        })
      );
    }

    var inject = ["slots"];

    function apply(ctx) {
      ctx.effect(ensureCss, "task-notify:css");
      var connection = ctx.get("connection");
      var api = connection ? connection.api : null;
      refreshSettings(api);

      var remote = ctx.get("remote");
      if (remote && remote.$on) {
        remote.$on("settings/document-updated", function () { refreshSettings(api); });
      }
      ctx.on("connection/reset", function () { refreshSettings(api); });

      ctx.slots.inject("shell.overlay", function () {
        return ctx.slots.register(
          { name: "shell.overlay", id: "dsh-task-notify-toast", order: 40, label: "任务完成提醒" },
          function (props) {
            return React.createElement(ToastStack, { useSessions: props.useSessions });
          }
        );
      });

      ctx.slots.inject("settings.plugin.item", function () {
        return ctx.slots.register(
          { name: "settings.plugin.item", key: NS, order: 40 },
          function () { return React.createElement(SettingsCard, { api: api }); }
        );
      });
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
