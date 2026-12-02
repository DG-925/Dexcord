/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import { ChannelStore, MessageCache, SelectedChannelStore, SelectedGuildStore, showToast, useState } from "@webpack/common";

const logger = new Logger("ServerSleep");
const MINUTE = 60_000;

// When you last looked at each server (DMs count as one place, "@me")
const lastVisit = new Map<string, number>();
export const stats = { channels: 0, messages: 0 };
let timer: ReturnType<typeof setInterval> | null = null;

const settings = definePluginSettings({
    sleepAfter: {
        type: OptionType.SLIDER,
        description: "Put a server to sleep after this many minutes without opening it",
        markers: [5, 10, 15, 30, 60],
        default: 15,
        stickToMarkers: true
    },
    sleepDms: {
        type: OptionType.BOOLEAN,
        description: "Also put DMs and group chats to sleep when you haven't opened them for a while",
        default: true
    },
    notify: {
        type: OptionType.BOOLEAN,
        description: "Show a small message when servers are put to sleep",
        default: false
    },
    sleepNow: {
        type: OptionType.COMPONENT,
        component: SleepNowSetting
    }
});

function SleepNowSetting() {
    const [, setN] = useState(0);
    return (
        <div>
            <Paragraph style={{ marginBottom: 8 }}>
                This session: {channelsText(stats.channels)} put to sleep, {stats.messages.toLocaleString()} messages freed from memory.
                Sleeping servers load their messages again when you open them.
            </Paragraph>
            <Button
                size="small"
                onClick={() => {
                    const r = sleepInactive(0);
                    showToast({ text: r.channels ? `Put ${channelsText(r.channels)} to sleep (${r.messages.toLocaleString()} messages)` : "Nothing to put to sleep right now" });
                    setN(n => n + 1);
                }}
            >
                Sleep all other servers now
            </Button>
        </div>
    );
}

const channelsText = (n: number) => `${n} ${n === 1 ? "channel" : "channels"}`;

const placeOf = (guildId: string | null | undefined) => guildId ?? "@me";

function markVisited(guildId: string | null | undefined) {
    lastVisit.set(placeOf(guildId), Date.now());
}

// Discord keeps every channel's loaded messages in memory until restart. Clearing them is what Discord
// itself does on reconnect, and the messages load again the next time the channel opens.
export function sleepInactive(afterMs: number) {
    const now = Date.now();
    const currentChannel = SelectedChannelStore.getChannelId();
    const voiceChannel = SelectedChannelStore.getVoiceChannelId();
    // The place you're looking at and the place you're in voice in never sleep
    const awake = new Set([placeOf(SelectedGuildStore.getGuildId())]);
    if (voiceChannel) awake.add(placeOf(ChannelStore.getChannel(voiceChannel)?.guild_id));

    const cache = MessageCache._channelMessages;
    const ids: string[] = cache instanceof Map ? [...cache.keys()] : Object.keys(cache ?? {});
    const result = { channels: 0, messages: 0 };

    for (const channelId of ids) {
        if (channelId === currentChannel || channelId === voiceChannel) continue;

        const place = placeOf(ChannelStore.getChannel(channelId)?.guild_id);
        if (awake.has(place)) continue;
        if (place === "@me" && !settings.store.sleepDms) continue;
        if (now - (lastVisit.get(place) ?? 0) < afterMs) continue;

        const entry = cache instanceof Map ? cache.get(channelId) : cache[channelId];
        const count = entry?.length ?? entry?._array?.length ?? 0;
        if (!count) continue;

        try {
            MessageCache.clearCache(channelId);
            result.channels++;
            result.messages += count;
        } catch (e) {
            logger.error("Failed to clear", channelId, e);
        }
    }

    stats.channels += result.channels;
    stats.messages += result.messages;
    if (result.channels) logger.info(`Put ${channelsText(result.channels)} to sleep, freed ${result.messages} messages`);
    return result;
}

function tick() {
    const r = sleepInactive(settings.store.sleepAfter * MINUTE);
    if (r.channels && settings.store.notify) {
        showToast({ text: `ServerSleep: put ${channelsText(r.channels)} to sleep` });
    }
}

export default definePlugin({
    name: "ServerSleep",
    description: "Frees memory by unloading messages from servers you haven't opened in a while. They load again when you open them",
    authors: [Devs.DG],
    tags: ["Utility"],
    settings,

    flux: {
        CHANNEL_SELECT({ guildId }: { guildId?: string | null; }) {
            markVisited(guildId);
        }
    },

    toolboxActions: {
        "Sleep all other servers now": () => {
            const r = sleepInactive(0);
            showToast({ text: r.channels ? `Put ${channelsText(r.channels)} to sleep` : "Nothing to put to sleep right now" });
        }
    },

    start() {
        markVisited(SelectedGuildStore.getGuildId());
        timer = setInterval(tick, 2 * MINUTE);
    },

    stop() {
        if (timer) clearInterval(timer);
        timer = null;
    }
});
