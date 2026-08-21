import { spawn } from "node:child_process";
import process from "node:process";
import z from "@deepseek-ai/schemastery";
import { settingsNamespace } from "@deepseek-ai/dsh-settings";

export const name = "task-notify";
export const inject = ["settings"];

const NS = settingsNamespace("task-notify");

export const Config = z.object({
  enabled: z.boolean().default(true),
  osNotify: z.boolean().default(true),
  toast: z.boolean().default(true),
  sound: z.string().default("Glass"),
  notifySubagents: z.boolean().default(false),
});

function clip(text, max) {
  const value = typeof text === "string" ? text : "";
  if (value.length <= max) return value;
  return value.slice(0, max);
}

function appleQuote(text) {
  return `"${clip(text, 80).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")}"`;
}

function sessionTitleOf(ctx, agent) {
  const titles = ctx.get("sessionTitle");
  if (titles === undefined) return "";
  try {
    const snap = titles.get(agent.session);
    if (snap && typeof snap.title === "string") return snap.title;
  } catch {
    // title fold may not be ready for a just-created session
  }
  return "";
}

function isRoot(ctx, agentId) {
  const agents = ctx.get("agents");
  if (agents === undefined) return true;
  const roots = agents.roots();
  if (!Array.isArray(roots)) return true;
  for (const agent of roots) {
    if (agent && agent.id === agentId) return true;
  }
  return false;
}

function sendOs(title, body, sound) {
  if (process.platform !== "darwin") return;
  const parts = [
    "display notification",
    appleQuote(body),
    "with title",
    appleQuote("DSH"),
    "subtitle",
    appleQuote(title),
  ];
  if (typeof sound === "string" && sound.length > 0) {
    parts.push("sound name", appleQuote(sound));
  }
  const child = spawn("osascript", ["-e", parts.join(" ")], { stdio: "ignore" });
  child.on("error", () => {});
}

export function apply(ctx, config) {
  const scope = ctx.settings.register(NS, Config, { base: config });
  const options = () => scope.get();
  const lastStatus = Object.create(null);

  ctx.on("agent/status", (payload) => {
    if (!payload || typeof payload !== "object") return;
    const agent = payload.agent;
    const status = payload.status;
    if (!agent || typeof agent.id !== "string") return;
    if (status !== "idle" && status !== "running") return;
    const prev = lastStatus[agent.id];
    lastStatus[agent.id] = status;
    if (prev !== "running" || status !== "idle") return;
    const opts = options();
    if (!opts.enabled || !opts.osNotify) return;
    if (!opts.notifySubagents && !isRoot(ctx, agent.id)) return;
    const title = sessionTitleOf(ctx, agent);
    sendOs("任务完成", title || "会话已结束本轮回复", opts.sound);
  });

  ctx.on("agent/disposed", (payload) => {
    const agent = payload && payload.agent;
    if (agent && typeof agent.id === "string") delete lastStatus[agent.id];
  });
}
