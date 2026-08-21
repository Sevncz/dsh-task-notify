import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import process from "node:process";
import z from "@deepseek-ai/schemastery";
import { settingsNamespace } from "@deepseek-ai/dsh-settings";

export const name = "task-notify";
export const inject = ["settings"];

const NS = settingsNamespace("task-notify");
const HUD_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "bin");
const HUD_SOURCE = join(HUD_DIR, "hud.swift");
const HUD_BIN = join(HUD_DIR, "hud");

export const Config = z.object({
  enabled: z.boolean().default(true),
  osNotify: z.boolean().default(true),
  toast: z.boolean().default(true),
  toastMs: z.number().step(1).min(0).default(30000),
  sound: z.string().default("Glass"),
  notifySubagents: z.boolean().default(false),
});

function clip(text, max) {
  const value = typeof text === "string" ? text : "";
  if (value.length <= max) return value;
  return value.slice(0, max);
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

function spawnDetached(command, args) {
  const child = spawn(command, args, {
    stdio: "ignore",
    detached: true,
  });
  child.unref();
  child.on("error", () => {});
}

function sendOs(title, body, sound, durationMs) {
  if (process.platform !== "darwin") return;
  const args = [
    clip(title, 80),
    clip(body, 160),
    String(durationMs),
    typeof sound === "string" ? sound : "",
  ];
  if (existsSync(HUD_BIN)) {
    spawnDetached(HUD_BIN, args);
    return;
  }
  spawnDetached("swift", [HUD_SOURCE, ...args]);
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
    sendOs("任务完成", title || "会话已结束本轮回复", opts.sound, opts.toastMs);
  });

  ctx.on("agent/disposed", (payload) => {
    const agent = payload && payload.agent;
    if (agent && typeof agent.id === "string") delete lastStatus[agent.id];
  });
}
