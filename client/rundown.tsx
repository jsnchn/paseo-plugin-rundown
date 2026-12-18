import {
  useAgent,
  useRpc,
  type PluginComposerPillItemProps,
  type PluginPopoverProps,
} from "@getpaseo/plugin/client";
import { ComposerPill, Icon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BUSY_KEY, RUNDOWN_KEY, editRpc, readRundown, regenerateRpc } from "../shared/rundown";

/** A busy flag older than this is left over from a stopped plugin. */
const STALE_BUSY_MS = 5 * 60_000;

/** A pill above the composer. Pressing it opens the brief. */
export function RundownPill({ agentId, openPopover }: PluginComposerPillItemProps) {
  // ponytail: bind the agent here; popovers get agentId only in apps newer than 0.21.6.
  const Popover = useMemo(
    () =>
      function RundownPopover({ theme, layout }: PluginPopoverProps) {
        return (
          <ScrollView>
            <Brief agentId={agentId} theme={theme} layout={layout} />
          </ScrollView>
        );
      },
    [agentId],
  );
  if (!agentId) return null;
  return (
    <ComposerPill
      icon="PanelTop"
      label="Rundown"
      title="Show the rundown"
      onPress={() => openPopover(Popover)}
    />
  );
}

type BriefProps = Pick<PluginPopoverProps, "theme" | "layout"> & { agentId: string };

function Brief({ agentId, theme, layout }: BriefProps) {
  const raw = useAgent(agentId, (agent) => agent.metadata[RUNDOWN_KEY]);
  const busyAt = useAgent(agentId, (agent) => agent.metadata[BUSY_KEY]);
  const agentTitle = useAgent(agentId, (agent) => agent.title);
  const regenerate = useRpc(regenerateRpc);
  const editField = useRpc(editRpc);
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const draft = useRef("");

  const rundown = useMemo(() => readRundown(raw), [raw]);
  const busy =
    typeof busyAt === "string" && Date.now() - Date.parse(busyAt) < STALE_BUSY_MS;
  const s = useMemo(() => styles(theme, layout.compact), [theme, layout.compact]);

  const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : String(error));
  const regen = (retitle: boolean) => void regenerate({ agentId, retitle }).catch(fail);
  // A ref, not state: Escape unmounts the input, and its blur must not save through a stale closure.
  const editingRef = useRef(false);
  const startEdit = (title: string) => {
    draft.current = title;
    editingRef.current = true;
    setEditing(true);
  };
  const stopEdit = (commit: boolean) => {
    if (!editingRef.current) return;
    editingRef.current = false;
    setEditing(false);
    const text = draft.current.trim();
    if (commit && text && text !== rundown?.title) {
      void editField({ agentId, field: "title", text }).catch(fail);
    }
  };

  if (!rundown) {
    return (
      <View style={[s.sheet, s.header]}>
        <Icon name="PanelTop" size={14} color={theme.colors.foregroundMuted} />
        <Text style={[s.muted, s.grow]}>
          {busy ? "Writing the rundown…" : "No rundown yet."}
        </Text>
        {busy ? null : (
          <IconButton icon="Sparkles" label="Generate the rundown" color={theme.colors.foreground} onPress={() => regen(false)} />
        )}
      </View>
    );
  }

  const title = rundown.title ?? agentTitle ?? "Untitled session";
  return (
    <View style={s.sheet}>
      <View style={s.header}>
        {editing ? (
          <TextInput
            style={[s.title, s.input, s.grow]}
            defaultValue={title}
            autoFocus
            selectTextOnFocus
            maxLength={60}
            accessibilityLabel="Rundown title"
            onChangeText={(text) => (draft.current = text)}
            onSubmitEditing={() => stopEdit(true)}
            onBlur={() => stopEdit(true)}
            onKeyPress={(event) => event.nativeEvent.key === "Escape" && stopEdit(false)}
          />
        ) : (
          <View style={[s.header, s.grow]}>
            <Text style={[s.title, s.grow]}>{title}</Text>
            {rundown.titleLocked ? (
              <Icon name="Lock" size={12} color={theme.colors.foregroundMuted} />
            ) : null}
          </View>
        )}
        {busy ? <Text style={s.muted}>Updating…</Text> : null}
        <IconButton
          icon="Pencil"
          label="Edit the title"
          color={theme.colors.foregroundMuted}
          onPress={() => startEdit(title)}
        />
        <IconButton
          icon="RefreshCw"
          label="Generate a new title and refresh the rundown"
          color={theme.colors.foregroundMuted}
          disabled={busy}
          onPress={() => regen(true)}
        />
      </View>
      <View style={s.body}>
        <Line label="Asked" text={rundown.ask} s={s} />
        <Line label="Happened" text={rundown.progress} s={s} />
        <Line label="Left off" text={rundown.current} s={s} />
        {rundown.error ? (
          <Text style={[s.meta, { color: theme.colors.statusDanger }]} selectable>
            Last update failed: {rundown.error}
          </Text>
        ) : rundown.updatedAt ? (
          <Text style={s.meta}>
            Updated {new Date(rundown.updatedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
            {rundown.model ? ` · ${rundown.model}` : ""}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Line({ label, text, s }: { label: string; text: string | null; s: Styles }) {
  if (!text) return null;
  return (
    <View style={s.line}>
      <Text style={s.label}>{label}</Text>
      <Text style={[s.text, s.grow]} selectable>
        {text}
      </Text>
    </View>
  );
}

function IconButton(props: { icon: string; label: string; color: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      hitSlop={8}
      style={{ padding: 4, opacity: props.disabled ? 0.4 : 1 }}
      onPress={props.onPress}
    >
      <Icon name={props.icon} size={14} color={props.color} />
    </Pressable>
  );
}

type Styles = ReturnType<typeof styles>;

function styles(theme: PluginPopoverProps["theme"], compact: boolean) {
  const sm = theme.fontSize?.sm ?? 12;
  const base = theme.fontSize?.base ?? 14;
  return {
    sheet: { padding: compact ? 16 : 14, gap: 8 },
    header: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
    grow: { flex: 1, minWidth: 0 },
    title: { color: theme.colors.foreground, fontSize: base, fontWeight: "600" as const },
    input: {
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: 4,
      backgroundColor: theme.colors.surface2,
    },
    body: { gap: 4 },
    line: { flexDirection: compact ? ("column" as const) : ("row" as const), gap: compact ? 0 : 8 },
    label: {
      width: compact ? undefined : 64,
      color: theme.colors.foregroundMuted,
      fontSize: sm,
      lineHeight: sm * 1.5,
    },
    text: { color: theme.colors.foreground, fontSize: sm, lineHeight: sm * 1.5 },
    muted: { color: theme.colors.foregroundMuted, fontSize: sm },
    meta: { color: theme.colors.foregroundMuted, fontSize: sm - 1, marginTop: 2 },
  };
}
