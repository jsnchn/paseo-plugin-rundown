import type { PluginClientContext } from "@getpaseo/plugin/client";
import { MarqueePill } from "./client/marquee";
import { SettingsScreen } from "./client/settings";
import { editRpc, regenerateRpc, type MarqueeField } from "./shared/marquee";

const USAGE =
  "/marquee refreshes the brief. /marquee retitle writes a new title. /marquee title|ask|happened|leftoff <text> sets a line. Any other text is a note for the summarizer.";

const FIELDS: Record<string, MarqueeField> = {
  title: "title",
  ask: "ask",
  asked: "ask",
  happened: "progress",
  leftoff: "current",
  // Older names for the same lines.
  sofar: "progress",
  now: "current",
};

export default function contribute(client: PluginClientContext) {
  client.addComposerPillItem({ id: "marquee", title: "Marquee", Component: MarqueePill });
  client.addSettingsScreen({ id: "settings", title: "Marquee", icon: "PanelTop", Component: SettingsScreen });
  client.addSlashCommand({
    name: "marquee",
    description: "Refresh or edit this tab's marquee",
    argumentHint: "[retitle | title|ask|happened|leftoff <text> | help | <note>]",
    context: "agent",
    async onSubmit({ args, agent, rpc }) {
      const word = args.split(/\s+/, 1)[0] ?? "";
      const verb = word.toLowerCase();
      const text = args.slice(word.length).trim();
      const agentId = agent.id;
      if (verb === "help") throw new Error(USAGE);
      if (verb === "retitle" || (verb === "title" && !text)) {
        await rpc(regenerateRpc, { agentId, retitle: true });
      } else if (FIELDS[verb]) {
        if (!text) throw new Error(`Add the text: /marquee ${verb} <text>`);
        await rpc(editRpc, { agentId, field: FIELDS[verb], text });
      } else {
        await rpc(regenerateRpc, { agentId, note: args || undefined });
      }
    },
  });
  return () => {};
}
