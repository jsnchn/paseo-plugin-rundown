import type { PluginClientContext } from "@getpaseo/plugin/client";
import { RundownPill } from "./client/rundown";
import { SettingsScreen } from "./client/settings";
import { editRpc, regenerateRpc, type RundownField } from "./shared/rundown";

const USAGE =
  "/rundown refreshes the brief. /rundown retitle writes a new title. /rundown title|ask|happened|leftoff <text> sets a line. Any other text is a note for the summarizer.";

const FIELDS: Record<string, RundownField> = {
  title: "title",
  ask: "ask",
  asked: "ask",
  happened: "progress",
  leftoff: "current",
};

export default function contribute(client: PluginClientContext) {
  client.addComposerPillItem({ id: "rundown", title: "Rundown", Component: RundownPill });
  client.addSettingsScreen({ id: "settings", title: "Rundown", icon: "PanelTop", Component: SettingsScreen });
  client.addSlashCommand({
    name: "rundown",
    description: "Refresh or edit this tab's rundown",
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
        if (!text) throw new Error(`Add the text: /rundown ${verb} <text>`);
        await rpc(editRpc, { agentId, field: FIELDS[verb], text });
      } else {
        await rpc(regenerateRpc, { agentId, note: args || undefined });
      }
    },
  });
  return () => {};
}
