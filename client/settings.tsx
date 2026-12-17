import { usePaseo, useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  Loading,
  SettingsCard,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { marqueeSettings } from "../shared/marquee";

type Option = { label: string; value: string };
const SESSION_MODEL: Option = { label: "Same as the session (default)", value: "" };

export function SettingsScreen({ theme }: PluginSurfaceProps) {
  const settings = useSettings(marqueeSettings);
  const paseo = usePaseo();
  const [models, setModels] = useState<Option[]>([]);

  useEffect(() => {
    let live = true;
    paseo.providers
      .snapshot()
      .then(({ entries }) => {
        if (!live) return;
        setModels(
          entries
            .filter((entry) => entry.enabled !== false)
            .flatMap((entry) =>
              (entry.models ?? [])
                .filter((model) => model.isSelectable !== false)
                .map((model) => ({
                  label: `${entry.label ?? entry.provider} · ${model.label}`,
                  value: `${entry.provider}/${model.id}`,
                })),
            ),
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [paseo]);

  if (settings.status === "loading") return <Loading />;
  if (settings.status !== "ready") {
    return <Text style={{ color: theme.colors.statusDanger }}>{settings.error}</Text>;
  }
  const { values, revision } = settings;
  const options = [SESSION_MODEL, ...models];
  if (!options.some((option) => option.value === values.model)) {
    options.push({ label: values.model, value: values.model });
  }

  return (
    <SettingsSection title="Generation">
      <SettingsCard>
        <SettingsSelect
          label="Model"
          hint="Writes the marquee title and summaries. By default each session uses its own model."
          value={values.model}
          options={options}
          onValueChange={(model) => void settings.save({ ...values, model }, revision)}
        />
        <SettingsSwitch
          label="Update subagents after each turn"
          hint="When off, a subagent's marquee updates only when you ask."
          value={values.subagents}
          onValueChange={(subagents) => void settings.save({ ...values, subagents }, revision)}
        />
      </SettingsCard>
    </SettingsSection>
  );
}
