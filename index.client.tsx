import type { PluginClientContext } from "@getpaseo/plugin/client";
import { MarqueeCard, MarqueePill } from "./client/marquee";
import { SettingsScreen } from "./client/settings";
import { COLLAPSED_KEY, editRpc, regenerateRpc, type MarqueeField } from "./shared/marquee";

const USAGE =
  "/marquee refreshes everything. /marquee retitle writes a new title. /marquee title|ask|sofar|now <text> sets a line. /marquee collapse|expand folds it. Any other text is a note for the summarizer.";

const FIELDS: Record<string, MarqueeField> = {
  title: "title",
  ask: "ask",
  asked: "ask",
  sofar: "progress",
  now: "current",
};

export default function contribute(client: PluginClientContext) {
  client.addChatFooterItem({ id: "marquee", Component: MarqueeCard });
  client.addComposerPillItem({ id: "marquee", title: "Marquee", Component: MarqueePill });
  client.addSettingsScreen({ id: "settings", title: "Marquee", icon: "PanelTop", Component: SettingsScreen });
  client.addSlashCommand({
    name: "marquee",
    description: "Refresh or edit this tab's marquee",
    argumentHint: "[retitle | title|ask|sofar|now <text> | collapse | expand | help | <note>]",
    context: "agent",
    async onSubmit({ args, agent, rpc, paseo }) {
      const word = args.split(/\s+/, 1)[0] ?? "";
      const verb = word.toLowerCase();
      const text = args.slice(word.length).trim();
      const agentId = agent.id;
      if (verb === "help") throw new Error(USAGE);
      if (verb === "collapse" || verb === "expand") {
        await paseo.agents.ref(agentId).setMetadata({ [COLLAPSED_KEY]: verb === "collapse" });
      } else if (verb === "retitle" || (verb === "title" && !text)) {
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
