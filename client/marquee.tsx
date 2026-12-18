import {
  useAgent,
  usePaseo,
  useRpc,
  type PluginChatFooterItemProps,
  type PluginComposerPillItemProps,
  type PluginPopoverProps,
} from "@getpaseo/plugin/client";
import { ComposerPill, Icon, ScrollView, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  BUSY_KEY,
  COLLAPSED_KEY,
  MARQUEE_KEY,
  editRpc,
  readMarquee,
  regenerateRpc,
} from "../shared/marquee";

/** A busy flag older than this is left over from a stopped plugin. */
const STALE_BUSY_MS = 5 * 60_000;

/** The title, pinned above the composer. It stays in view while the chat scrolls. */
export function MarqueePill({ agentId, openPopover }: PluginComposerPillItemProps) {
  const raw = useAgent(agentId, (agent) => agent.metadata[MARQUEE_KEY]);
  const agentTitle = useAgent(agentId, (agent) => agent.title);
  const marquee = useMemo(() => readMarquee(raw), [raw]);
  // ponytail: bind the agent here; popovers get agentId only in apps newer than 0.21.6.
  const Brief = useMemo(
    () =>
      function MarqueeBrief({ theme, layout }: PluginPopoverProps) {
        return (
          <ScrollView>
            <MarqueeCard agentId={agentId} theme={theme} layout={layout} inPopover />
          </ScrollView>
        );
      },
    [agentId],
  );
  if (!agentId || !marquee) return null;
  return (
    <ComposerPill
      icon="PanelTop"
      label={marquee.title ?? agentTitle ?? "Marquee"}
      title="Show the marquee"
      onPress={() => openPopover(Brief)}
    />
  );
}

type CardProps = Pick<PluginChatFooterItemProps, "agentId" | "theme" | "layout"> & {
  /** Always expanded, without the card's border, for the pill's popover. */
  inPopover?: boolean;
};

export function MarqueeCard({ agentId, theme, layout, inPopover }: CardProps) {
  const raw = useAgent(agentId, (agent) => agent.metadata[MARQUEE_KEY]);
  const busyAt = useAgent(agentId, (agent) => agent.metadata[BUSY_KEY]);
  const folded = useAgent(agentId, (agent) => agent.metadata[COLLAPSED_KEY] === true);
  const collapsed = folded && !inPopover;
  const agentTitle = useAgent(agentId, (agent) => agent.title);
  const paseo = usePaseo();
  const regenerate = useRpc(regenerateRpc);
  const editField = useRpc(editRpc);
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const draft = useRef("");

  const marquee = useMemo(() => readMarquee(raw), [raw]);
  const busy =
    typeof busyAt === "string" && Date.now() - Date.parse(busyAt) < STALE_BUSY_MS;
  const s = useMemo(() => styles(theme, layout.compact), [theme, layout.compact]);

  const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : String(error));
  const regen = (retitle: boolean) => void regenerate({ agentId, retitle }).catch(fail);
  const toggle = () =>
    void paseo.agents.ref(agentId).setMetadata({ [COLLAPSED_KEY]: !folded }).catch(fail);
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
    if (commit && text && text !== marquee?.title) {
      void editField({ agentId, field: "title", text }).catch(fail);
    }
  };

  const box = inPopover ? s.sheet : s.card;
  if (!marquee) {
    return (
      <View style={box}>
        <View style={s.header}>
          <Icon name="PanelTop" size={14} color={theme.colors.foregroundMuted} />
          <Text style={[s.muted, s.grow]}>
            {busy ? "Writing the marquee…" : "No marquee yet."}
          </Text>
          {busy ? null : (
            <IconButton icon="Sparkles" label="Generate the marquee" color={theme.colors.foreground} onPress={() => regen(false)} />
          )}
        </View>
      </View>
    );
  }

  const title = marquee.title ?? agentTitle ?? "Untitled session";
  const lock = marquee.titleLocked ? (
    <Icon name="Lock" size={12} color={theme.colors.foregroundMuted} />
  ) : null;
  return (
    <View style={box}>
      <View style={s.header}>
        {editing ? (
          <TextInput
            style={[s.title, s.input, s.grow]}
            defaultValue={title}
            autoFocus
            selectTextOnFocus
            maxLength={60}
            accessibilityLabel="Marquee title"
            onChangeText={(text) => (draft.current = text)}
            onSubmitEditing={() => stopEdit(true)}
            onBlur={() => stopEdit(true)}
            onKeyPress={(event) => event.nativeEvent.key === "Escape" && stopEdit(false)}
          />
        ) : inPopover ? (
          <View style={[s.header, s.grow]}>
            <Text style={[s.title, s.grow]}>{title}</Text>
            {lock}
          </View>
        ) : (
          <Pressable
            style={[s.header, s.grow]}
            accessibilityRole="button"
            accessibilityLabel={collapsed ? "Expand the marquee" : "Collapse the marquee"}
            accessibilityState={{ expanded: !collapsed }}
            onPress={toggle}
          >
            <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} size={16} color={theme.colors.foregroundMuted} />
            <Text style={[s.title, s.grow]} numberOfLines={collapsed ? 1 : 2}>
              {title}
            </Text>
            {lock}
          </Pressable>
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
          label="Generate a new title and refresh the marquee"
          color={theme.colors.foregroundMuted}
          disabled={busy}
          onPress={() => regen(true)}
        />
      </View>
      {collapsed ? null : (
        <View style={[s.body, inPopover && { paddingLeft: 0 }]}>
          <Line label="Asked" text={marquee.ask} s={s} />
          <Line label="So far" text={marquee.progress} s={s} />
          <Line label="Now" text={marquee.current} s={s} />
          {marquee.error ? (
            <Text style={[s.meta, { color: theme.colors.statusDanger }]} selectable>
              Last update failed: {marquee.error}
            </Text>
          ) : marquee.updatedAt ? (
            <Text style={s.meta}>
              Updated {new Date(marquee.updatedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              {marquee.model ? ` · ${marquee.model}` : ""}
            </Text>
          ) : null}
        </View>
      )}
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

function styles(theme: PluginChatFooterItemProps["theme"], compact: boolean) {
  const sm = theme.fontSize?.sm ?? 12;
  const base = theme.fontSize?.base ?? 14;
  return {
    card: {
      marginTop: 12,
      paddingVertical: compact ? 8 : 10,
      paddingHorizontal: compact ? 10 : 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface1,
      gap: 6,
    },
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
    body: { gap: 4, paddingLeft: compact ? 0 : 22 },
    line: { flexDirection: compact ? ("column" as const) : ("row" as const), gap: compact ? 0 : 8 },
    label: {
      width: compact ? undefined : 52,
      color: theme.colors.foregroundMuted,
      fontSize: sm,
      lineHeight: sm * 1.5,
    },
    text: { color: theme.colors.foreground, fontSize: sm, lineHeight: sm * 1.5 },
    muted: { color: theme.colors.foregroundMuted, fontSize: sm },
    meta: { color: theme.colors.foregroundMuted, fontSize: sm - 1, marginTop: 2 },
  };
}
