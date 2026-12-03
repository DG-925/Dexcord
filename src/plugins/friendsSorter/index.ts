/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { User } from "@vencord/discord-types";
import { ChannelStore, PresenceStore, RelationshipStore } from "@webpack/common";

const FRIEND = 1;
const STATUS_RANK: Record<string, number> = { online: 0, streaming: 0, idle: 1, dnd: 2 };

type Sort = "default" | "name" | "status" | "recent" | "newest";

const settings = definePluginSettings({
    sortBy: {
        type: OptionType.SELECT,
        description: "How to sort your friends list",
        options: [
            { label: "Discord's default", value: "default", default: true },
            { label: "Name (A to Z, Arabic and English)", value: "name" },
            { label: "Status (online, idle, do not disturb, offline)", value: "status" },
            { label: "Talked to recently", value: "recent" },
            { label: "Newest friends first", value: "newest" }
        ],
        // The friends list re-sorts when the relationship store changes
        onChange: () => (RelationshipStore as any).emitChange?.()
    }
});

const nameOf = (user: User) => ((user as any).globalName || user.username || "").toLocaleLowerCase();

// Discord IDs contain the time they were created, so the last DM message ID tells when you last talked
function lastTalked(userId: string) {
    const channelId = ChannelStore.getDMFromUserId(userId);
    const lastId = channelId ? (ChannelStore.getChannel(channelId) as any)?.lastMessageId : null;
    return lastId ? Number(BigInt(lastId) >> 22n) : 0;
}

export default definePlugin({
    name: "FriendsSorter",
    description: "Sort your friends list by name, status, who you talked to recently, or newest friends",
    authors: [Devs.DG],
    tags: ["Friends", "Organisation"],
    settings,

    patchWhenOff: true,
    patches: [{
        // Same sort step SortFriendRequests uses; this wraps whatever comparator is already there
        find: "getRelationshipCounts(){",
        replacement: {
            match: /\}\)\.sortBy\((.+?)\)\.value\(\)/,
            replace: "}).sortBy(row => $self.sortKey(($1), row)).value()"
        }
    }],

    sortKey(original: (row: any) => unknown, row: any) {
        const sort = settings.store.sortBy as Sort;
        if (!this.started || sort === "default" || row?.type !== FRIEND || !row.user) return original(row);

        const { user } = row;
        switch (sort) {
            case "name":
                return nameOf(user);
            case "status":
                return `${STATUS_RANK[PresenceStore.getStatus(user.id) ?? "offline"] ?? 3}|${nameOf(user)}`;
            case "recent":
                return -lastTalked(user.id);
            case "newest":
                return -new Date(RelationshipStore.getSince(user.id) ?? 0).getTime();
            default:
                return original(row);
        }
    }
});
