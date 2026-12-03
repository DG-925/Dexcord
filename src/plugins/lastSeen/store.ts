/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { moment, PresenceStore, RelationshipStore } from "@webpack/common";

const KEY = "LastSeen_v1";
const MINUTE = 60_000;

const seen: Record<string, number> = {};
let dirty = false;
let lastCheck = 0;
let pending: ReturnType<typeof setTimeout> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

const isOnline = (id: string) => (PresenceStore.getStatus(id) ?? "offline") !== "offline";

// Anyone online right now is "seen now". When they go offline, the last time we saw them online stays.
function check() {
    lastCheck = Date.now();
    for (const id of RelationshipStore.getFriendIDs()) {
        if (isOnline(id)) {
            seen[id] = lastCheck;
            dirty = true;
        }
    }
}

// PresenceStore changes very often, so check at most every few seconds
function onPresenceChange() {
    if (pending) return;
    pending = setTimeout(() => {
        pending = null;
        check();
    }, Math.max(0, 3000 - (Date.now() - lastCheck)));
}

async function save() {
    if (!dirty) return;
    dirty = false;
    await DataStore.set(KEY, seen);
}

export async function startTracking() {
    const saved = (await DataStore.get<Record<string, number>>(KEY)) ?? {};
    for (const [id, at] of Object.entries(saved)) seen[id] = Math.max(seen[id] ?? 0, at);
    check();
    PresenceStore.addChangeListener(onPresenceChange);
    timer = setInterval(() => { check(); save(); }, MINUTE);
}

export async function stopTracking() {
    PresenceStore.removeChangeListener(onPresenceChange);
    if (timer) clearInterval(timer);
    if (pending) clearTimeout(pending);
    timer = pending = null;
    check();
    await save();
}

export type LastSeen =
    | { kind: "online"; }
    | { kind: "seen"; at: number; }
    | { kind: "unknown"; reason: "not-friend" | "not-yet"; };

export function getLastSeen(id: string): LastSeen {
    if (!RelationshipStore.isFriend(id)) return { kind: "unknown", reason: "not-friend" };
    if (isOnline(id)) return { kind: "online" };
    const at = seen[id];
    return at ? { kind: "seen", at } : { kind: "unknown", reason: "not-yet" };
}

export function describe(state: LastSeen) {
    switch (state.kind) {
        case "online":
            return "Online now";
        case "seen": {
            const t = moment(state.at);
            if (Date.now() - state.at < MINUTE) return "Last seen just now";
            if (Date.now() - state.at < 24 * 60 * MINUTE) return `Last seen ${t.fromNow()}`;
            return `Last seen ${t.fromNow()} (${t.format("D MMM, HH:mm")})`;
        }
        case "unknown":
            return state.reason === "not-friend"
                ? "Last seen only works for friends"
                : "Not seen yet. Dexcord records this while your Discord is open";
    }
}
