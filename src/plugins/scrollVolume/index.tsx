/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { User } from "@vencord/discord-types";
import { findByPropsLazy } from "@webpack";
import { MediaEngineStore, showToast, UserStore } from "@webpack/common";
import type { WheelEvent } from "react";

const AudioActions = findByPropsLazy("setLocalVolume", "setLocalPan", "toggleLocalMute");

const settings = definePluginSettings({
    modifier: {
        type: OptionType.SELECT,
        description: "Key to hold while scrolling. Without one, the channel list scrolls too.",
        options: [
            { label: "Shift", value: "shift", default: true },
            { label: "Alt", value: "alt" },
            { label: "Ctrl", value: "ctrl" },
            { label: "No key", value: "none" }
        ]
    },
    step: {
        type: OptionType.SLIDER,
        description: "How much each scroll step changes the volume, in percent.",
        markers: [1, 5, 10, 20],
        default: 5,
        stickToMarkers: true
    }
});

function modifierHeld(e: WheelEvent) {
    switch (settings.store.modifier) {
        case "shift": return e.shiftKey;
        case "alt": return e.altKey;
        case "ctrl": return e.ctrlKey;
        default: return true;
    }
}

export default definePlugin({
    name: "ScrollVolume",
    description: "Hold Shift and scroll over someone in a voice channel to change their volume for you.",
    authors: [Devs.DG],
    tags: ["Voice", "Utility"],
    settings,

    patchWhenOff: true,
    patches: [
        {
            // Voice user rows in the channel list, the same rows Dragify uses
            find: ".VOICE_USER],shouldShow:",
            replacement: {
                match: /(?<=GuildChannelUserContextMenu.{0,300}"data-dnd-name":\i)/,
                replace: ",onWheel:e=>$self.onWheel(e,arguments[0].user)"
            }
        }
    ],

    onWheel(e: WheelEvent, user?: User) {
        if (!this.started || !user || user.id === UserStore.getCurrentUser()?.id || !modifierHeld(e)) return;
        // Shift turns the wheel sideways on most mice, so read whichever axis moved
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (!delta) return;

        const current = (MediaEngineStore as { getLocalVolume(id: string): number; }).getLocalVolume(user.id) ?? 100;
        const next = Math.max(0, Math.min(200, Math.round(current + (delta < 0 ? 1 : -1) * settings.store.step)));
        if (next === current) return;

        AudioActions.setLocalVolume(user.id, next);
        showToast({ text: `${(user as { globalName?: string; }).globalName || user.username}: ${next}%` });
    }
});
