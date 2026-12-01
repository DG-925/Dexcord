/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ApplicationCommandInputType, sendBotMessage } from "@api/Commands";
import { showNotification } from "@api/Notifications";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin from "@utils/types";
import { Constants, GuildStore, IconUtils, moment, PermissionsBits, PermissionStore, RestAPI, SnowflakeUtils, UserStore } from "@webpack/common";

const logger = new Logger("WhoMutedMe");

// Audit log action for member changes such as server mute and deafen
const MEMBER_UPDATE = 24;

type Kind = "mute" | "deaf";

interface VoiceState { userId: string; guildId?: string; channelId?: string | null; mute: boolean; deaf: boolean; }
interface AuditEntry { id: string; user_id: string; target_id: string; changes?: { key: string; new_value: unknown; }[]; }
interface AuditUser { id: string; username: string; global_name?: string; }
interface Event { at: number; guildId: string; kind: Kind; by: string; }

const last = new Map<string, { mute: boolean; deaf: boolean; inVoice: boolean; }>();
const history: Event[] = [];

const label = (kind: Kind) => kind === "mute" ? "server muted" : "server deafened";

async function findModerator(guildId: string, kind: Kind): Promise<{ name: string; id: string; } | "no-access" | "not-found"> {
    const guild = GuildStore.getGuild(guildId);
    if (!guild || !PermissionStore.can(PermissionsBits.VIEW_AUDIT_LOG, guild)) return "no-access";

    const me = UserStore.getCurrentUser().id;
    const { body } = await RestAPI.get({
        url: Constants.Endpoints.GUILD_AUDIT_LOG(guildId),
        query: { action_type: MEMBER_UPDATE, limit: 10 }
    });

    const entry = (body.audit_log_entries as AuditEntry[]).find(e =>
        e.target_id === me
        && Date.now() - SnowflakeUtils.extractTimestamp(e.id) < 60_000
        && e.changes?.some(c => c.key === kind && c.new_value === true)
    );
    if (!entry) return "not-found";

    const user = (body.users as AuditUser[]).find(u => u.id === entry.user_id);
    return { id: entry.user_id, name: user ? user.global_name || user.username : "a moderator" };
}

async function report(guildId: string, kind: Kind) {
    const guildName = GuildStore.getGuild(guildId)?.name ?? "a server";
    const result = await findModerator(guildId, kind).catch(e => {
        logger.error("Couldn't read the audit log", e);
        return "not-found" as const;
    });
    const mod = typeof result === "object" ? result : null;

    history.unshift({ at: Date.now(), guildId, kind, by: mod?.name ?? (result === "no-access" ? "a moderator (you can't view the audit log)" : "a moderator (not in the audit log)") });
    history.length = Math.min(history.length, 20);

    const modUser = mod && UserStore.getUser(mod.id);
    showNotification({
        title: `You were ${label(kind)}`,
        body: mod
            ? `${mod.name} ${label(kind)} you in ${guildName}.`
            : result === "no-access"
                ? `A moderator ${label(kind)} you in ${guildName}. You can't view the audit log there, so their name isn't shown.`
                : `A moderator ${label(kind)} you in ${guildName}. It wasn't in the audit log yet, so their name isn't shown.`,
        icon: modUser ? IconUtils.getUserAvatarURL(modUser, false, 64) : undefined
    });
}

export default definePlugin({
    name: "WhoMutedMe",
    description: "Tells you who server muted or deafened you, when you can see the server's audit log. See recent ones with /whomutedme.",
    authors: [Devs.DG],
    tags: ["Voice", "Notifications"],

    flux: {
        VOICE_STATE_UPDATES({ voiceStates }: { voiceStates: VoiceState[]; }) {
            const me = UserStore.getCurrentUser()?.id;
            for (const vs of voiceStates) {
                if (vs.userId !== me || !vs.guildId) continue;
                const before = last.get(vs.guildId);
                last.set(vs.guildId, { mute: vs.mute, deaf: vs.deaf, inVoice: !!vs.channelId });
                // Joining a channel already muted is where you started, not a change
                if (!before?.inVoice || !vs.channelId) continue;
                if (vs.deaf && !before.deaf) report(vs.guildId, "deaf");
                else if (vs.mute && !before.mute) report(vs.guildId, "mute");
            }
        }
    },

    commands: [
        {
            name: "whomutedme",
            description: "Show who server muted or deafened you lately",
            inputType: ApplicationCommandInputType.BUILT_IN,
            execute: (_, ctx) => {
                const lines = history.map(e =>
                    `${moment(e.at).fromNow()}: ${label(e.kind)} in ${GuildStore.getGuild(e.guildId)?.name ?? "a server"} by ${e.by}`
                );
                sendBotMessage(ctx.channel.id, { content: lines.length ? lines.join("\n") : "Nobody has server muted or deafened you since Discord started." });
            }
        }
    ]
});
