import type { PluginHandlerContext, PluginServerContext } from "@getpaseo/plugin/server";
import { edit, helpers, refresh, type RefreshOptions } from "./server/rundown";
import { RUNDOWN_KEY, editRpc, rundownSettings, regenerateRpc } from "./shared/rundown";

type Paseo = PluginHandlerContext["paseo"];

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(rundownSettings);
  const readSettings = async () => {
    const state = await settings.read();
    return state.status === "ready" ? state.values : { model: "", subagents: false };
  };

  // One job at a time per agent, so updates never interleave their metadata writes.
  const chains = new Map<string, Promise<unknown>>();
  function serial<T>(agentId: string, job: () => Promise<T>): Promise<T> {
    const result = (chains.get(agentId) ?? Promise.resolve()).then(job);
    const settled = result.catch(() => {});
    chains.set(agentId, settled);
    void settled.then(() => chains.get(agentId) === settled && chains.delete(agentId));
    return result;
  }

  // Turns that end while an update waits in line fold into that update: it reads the newest timeline.
  const waiting = new Set<string>();
  function autoRefresh(paseo: Paseo, agentId: string, opts: Omit<RefreshOptions, "model">) {
    if (waiting.has(agentId)) return;
    waiting.add(agentId);
    serial(agentId, async () => {
      waiting.delete(agentId);
      await refresh(paseo, agentId, { ...opts, model: (await readSettings()).model });
    }).catch((error) => console.error("[rundown] update failed", agentId, error));
  }

  const skip = async (agent: { background: boolean; parentAgentId: string | null }) =>
    agent.background || (agent.parentAgentId !== null && !(await readSettings()).subagents);

  // Name the tab as soon as the first turn starts, instead of after a long first turn.
  server.addHook("agent.turn.before", async ({ agent }, { paseo }) => {
    if (agent.metadata[RUNDOWN_KEY] || (await skip(agent))) return;
    autoRefresh(paseo, agent.id, {});
  });

  server.addHook("agent.turn.after", async ({ agent, outcome }, { paseo }) => {
    if (outcome.kind === "canceled" || (await skip(agent))) return;
    autoRefresh(paseo, agent.id, { turn: true });
  });

  server.handle(regenerateRpc, async ({ agentId, retitle, note }, { paseo }) => {
    const { model } = await readSettings();
    await serial(agentId, () => refresh(paseo, agentId, { model, retitle, note, full: true }));
    return { ok: true as const };
  });

  server.handle(editRpc, async ({ agentId, field, text }, { paseo }) => {
    await serial(agentId, () => edit(paseo, agentId, field, text));
    return { ok: true as const };
  });

  return async () => {
    await Promise.allSettled([...helpers].map((helper) => helper.archive()));
  };
}
