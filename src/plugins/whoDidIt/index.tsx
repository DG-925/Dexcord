/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import * as DataStore from "@api/DataStore";
import { showNotification } from "@api/Notifications";
import { migratePluginSettings } from "@api/Settings";
import { addTitleBarButton, removeTitleBarButton, TitleBarOrder,titleBarSettings } from "@api/TitleBarButtons";
import { UserAreaButton, UserAreaRenderProps } from "@api/UserArea";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { openUserProfile } from "@utils/discord";
import { Logger } from "@utils/Logger";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { ChannelStore, Constants, GuildStore, IconUtils, Modal, moment, openModal, PermissionsBits, PermissionStore, RestAPI, SnowflakeUtils, useEffect, UserStore, useState } from "@webpack/common";

migratePluginSettings("WhoDidIt", "WhoMutedMe");

const logger = new Logger("WhoDidIt");
const cl = classNameFactory("vc-whodidit-");
const KEY = "WhoDidIt_v1";

// Audit log action types
const MEMBER_UPDATE = 24;
const MEMBER_MOVE = 26;
const MEMBER_DISCONNECT = 27;

type Kind = "mute" | "deaf" | "move" | "disconnect";
type Found = "found" | "probably" | "no-access" | "not-found";

interface VoiceState { userId: string; guildId?: string; channelId?: string | null; mute: boolean; deaf: boolean; }
interface AuditEntry { id: string; user_id: string; target_id?: string; changes?: { key: string; new_value: unknown; }[]; options?: { channel_id?: string; }; }
interface AuditUser { id: string; username: string; global_name?: string; }
interface WhoEvent { at: number; guildId: string; kind: Kind; channelId?: string; modId?: string; modName?: string; found: Found; }

const TEXT: Record<Kind, { icon: string; did: string; }> = {
    mute: { icon: "🔇", did: "server muted you" },
    deaf: { icon: "🎧", did: "server deafened you" },
    move: { icon: "↪️", did: "moved you" },
    disconnect: { icon: "⛔", did: "disconnected you" }
};

let events: WhoEvent[] = [];
let unseen = 0;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

let current = { channelId: null as string | null, guildId: null as string | null, mute: false, deaf: false };
// When you pick a channel or press Disconnect yourself, Discord sends this first
let selfSelect = { channelId: undefined as string | null | undefined, at: 0 };

async function auditLog(guildId: string, actionType: number) {
    const { body } = await RestAPI.get({
        url: Constants.Endpoints.GUILD_AUDIT_LOG(guildId),
        query: { action_type: actionType, limit: 10 }
    });
    return body as { audit_log_entries: AuditEntry[]; users: AuditUser[]; };
}

async function findModerator(ev: WhoEvent): Promise<Pick<WhoEvent, "modId" | "modName" | "found">> {
    const guild = GuildStore.getGuild(ev.guildId);
    if (!guild || !PermissionStore.can(PermissionsBits.VIEW_AUDIT_LOG, guild)) return { found: "no-access" };

    const me = UserStore.getCurrentUser().id;
    const age = (e: AuditEntry) => Date.now() - SnowflakeUtils.extractTimestamp(e.id);
    const action = ev.kind === "move" ? MEMBER_MOVE : ev.kind === "disconnect" ? MEMBER_DISCONNECT : MEMBER_UPDATE;
    const { audit_log_entries, users } = await auditLog(ev.guildId, action);

    // Mute and deafen entries name you. Move and disconnect entries don't, and Discord groups repeats
    // into one older entry, so those are a best guess.
    const entry = ev.kind === "mute" || ev.kind === "deaf"
        ? audit_log_entries.find(e => e.target_id === me && age(e) < 60_000 && e.changes?.some(c => c.key === ev.kind && c.new_value === true))
        : audit_log_entries.find(e => age(e) < 15 * 60_000 && (ev.kind === "disconnect" || e.options?.channel_id === ev.channelId));
    if (!entry) return { found: "not-found" };

    const user = users.find(u => u.id === entry.user_id);
    return {
        modId: entry.user_id,
        modName: user ? user.global_name || user.username : "A moderator",
        found: ev.kind === "mute" || ev.kind === "deaf" ? "found" : "probably"
    };
}

const where = (ev: WhoEvent) => {
    const guild = GuildStore.getGuild(ev.guildId)?.name ?? "a server";
    const channel = ev.channelId && ChannelStore.getChannel(ev.channelId)?.name;
    return ev.kind === "move" && channel ? `to ${channel} in ${guild}` : `in ${guild}`;
};

const who = (ev: WhoEvent) => ev.modName ?? "A moderator";

const note = (ev: WhoEvent) => ({
    found: "",
    probably: "Probably, based on the audit log.",
    "no-access": "You can't view this server's audit log, so their name isn't shown.",
    "not-found": "It wasn't in the audit log, so their name isn't shown."
})[ev.found];

async function report(ev: WhoEvent) {
    Object.assign(ev, await findModerator(ev).catch(e => {
        logger.error("Couldn't read the audit log", e);
        return { found: "not-found" as const };
    }));

    events = [ev, ...events].slice(0, 50);
    unseen++;
    DataStore.set(KEY, events);
    changed();

    showNotification({
        title: `${TEXT[ev.kind].icon} ${who(ev)} ${TEXT[ev.kind].did}`,
        body: [`${who(ev)} ${TEXT[ev.kind].did} ${where(ev)}.`, note(ev)].filter(Boolean).join(" "),
        icon: ev.modId && UserStore.getUser(ev.modId) ? IconUtils.getUserAvatarURL(UserStore.getUser(ev.modId), false, 64) : undefined,
        onClick: openHistory
    });
}

function onMyVoiceState(vs: VoiceState) {
    const before = current;
    current = { channelId: vs.channelId ?? null, guildId: vs.guildId ?? null, mute: vs.mute, deaf: vs.deaf };
    if (!before.channelId) return;

    if (before.channelId !== current.channelId) {
        const selfAction = selfSelect.channelId === current.channelId && Date.now() - selfSelect.at < 10_000;
        if (selfAction) return;
        if (current.channelId && current.guildId) report({ at: Date.now(), guildId: current.guildId, kind: "move", channelId: current.channelId, found: "not-found" });
        else if (!current.channelId && before.guildId) report({ at: Date.now(), guildId: before.guildId, kind: "disconnect", found: "not-found" });
        return;
    }

    if (!current.guildId) return;
    if (current.deaf && !before.deaf) report({ at: Date.now(), guildId: current.guildId, kind: "deaf", found: "not-found" });
    else if (current.mute && !before.mute) report({ at: Date.now(), guildId: current.guildId, kind: "mute", found: "not-found" });
}

function useEvents() {
    const [, setN] = useState(0);
    useEffect(() => {
        const l = () => setN(n => n + 1);
        listeners.add(l);
        return () => { listeners.delete(l); };
    }, []);
    return events;
}

function History({ onClose }: { onClose(): void; }) {
    const list = useEvents();

    if (!list.length) return <Paragraph>Nothing yet. If someone server mutes, deafens, moves or disconnects you, it shows up here.</Paragraph>;

    return (
        <div className={cl("list")}>
            {list.map(ev => {
                const { modId } = ev;
                const mod = modId ? UserStore.getUser(modId) : null;
                return (
                    <div key={ev.at} className={cl("row")}>
                        <span className={cl("icon")}>{TEXT[ev.kind].icon}</span>
                        {mod && <img className={cl("avatar")} src={IconUtils.getUserAvatarURL(mod, false, 64)} alt="" />}
                        <div className={cl("text")}>
                            <div>
                                {modId
                                    ? <button className={cl("name")} onClick={() => { onClose(); openUserProfile(modId); }}>{who(ev)}</button>
                                    : <b>{who(ev)}</b>}
                                {" "}{TEXT[ev.kind].did} {where(ev)}
                            </div>
                            <div className={cl("sub")}>{[moment(ev.at).fromNow(), note(ev)].filter(Boolean).join(" · ")}</div>
                        </div>
                    </div>
                );
            })}
            <Button size="small" variant="secondary" onClick={() => { events = []; DataStore.set(KEY, events); changed(); }}>
                Clear history
            </Button>
        </div>
    );
}

function openHistory() {
    unseen = 0;
    changed();
    openModal((props: RenderModalProps) => (
        <Modal {...props} size="md" title="Who did it" actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}>
            <ErrorBoundary>
                <History onClose={props.onClose} />
            </ErrorBoundary>
        </Modal>
    ));
}

function GavelIcon({ className }: { className?: string; }) {
    return (
        <svg className={className} width="20" height="20" viewBox="0 0 24 24">
            <path fill="currentColor" d="M14.3 2.3a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1-1.4 1.4l-.6-.6-3.6 3.6.6.6a1 1 0 0 1-1.4 1.4l-6-6a1 1 0 0 1 1.4-1.4l.6.6 3.6-3.6-.6-.6a1 1 0 0 1 0-1.4ZM9.6 12.6l1.8 1.8-7.7 7.7a1.3 1.3 0 0 1-1.8-1.8l7.7-7.7ZM13 20h8a1 1 0 1 1 0 2h-8a1 1 0 1 1 0-2Z" />
        </svg>
    );
}

function UnseenBadge() {
    useEvents();
    return unseen > 0 ? <span className="vc-procord-menu-badge" style={{ background: "#f23f43" }} /> : null;
}

function HistoryButton({ iconForeground, hideTooltips, nameplate }: UserAreaRenderProps) {
    useEvents();
    const { groupButtons } = titleBarSettings.use(["groupButtons"]);
    if (groupButtons) return null;
    return (
        <UserAreaButton
            tooltipText={hideTooltips ? undefined : unseen ? `Who did it: ${unseen} new` : "Who did it"}
            icon={<GavelIcon className={iconForeground} />}
            redGlow={unseen > 0}
            plated={nameplate != null}
            onClick={openHistory}
        />
    );
}

export default definePlugin({
    name: "WhoDidIt",
    description: "Shows who server muted, deafened, moved or disconnected you, from the server's audit log. Open the history from the Dexcord menu in the title bar.",
    authors: [Devs.DG],
    tags: ["Voice", "Notifications"],

    flux: {
        VOICE_CHANNEL_SELECT({ channelId }: { channelId: string | null; }) {
            selfSelect = { channelId, at: Date.now() };
        },
        VOICE_STATE_UPDATES({ voiceStates }: { voiceStates: VoiceState[]; }) {
            const me = UserStore.getCurrentUser()?.id;
            const mine = voiceStates.find(vs => vs.userId === me);
            if (mine) onMyVoiceState(mine);
        }
    },

    userAreaButton: {
        icon: GavelIcon,
        render: props => <HistoryButton {...props} />
    },

    toolboxActions: {
        "Who did it": openHistory
    },

    async start() {
        addTitleBarButton("vc-whodidit", null, TitleBarOrder.WhoDidIt, { label: "Who did it", group: "Tools", icon: GavelIcon, action: openHistory, Badge: UnseenBadge });
        events = (await DataStore.get<WhoEvent[]>(KEY)) ?? [];
    },

    stop() {
        removeTitleBarButton("vc-whodidit");
    }
});
