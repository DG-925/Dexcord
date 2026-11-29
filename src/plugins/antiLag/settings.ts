/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import {
    applyDiscordToggle, applyGameDetection, applyMemberListRule, applyPotatoMode,
    applyThrottle, CLUTTER_STYLE, FLAIR_STYLE, LITE_STYLE, toggleStyle
} from "./features";
import { restartScheduledClean, startLagMeter, stopLagMeter } from "./monitor";

export const settings = definePluginSettings({
    // ---- one-click preset ----
    potatoMode: {
        type: OptionType.BOOLEAN,
        description: "Potato Mode: turn on every lag-reducing option below at once",
        default: false,
        onChange: v => applyPotatoMode(v)
    },

    // ---- toggles (also in the button menu) ----
    liteMode: {
        type: OptionType.BOOLEAN,
        description: "Lite mode: turn off animations, transitions and blur effects",
        default: false,
        onChange: v => toggleStyle(LITE_STYLE, v)
    },
    freezeMedia: {
        type: OptionType.BOOLEAN,
        description: "Stop GIFs, animated emoji and stickers auto-playing (changes your Discord settings, restored when turned off)",
        default: false,
        onChange: v => applyDiscordToggle("freezeMedia", v)
    },
    noEmbeds: {
        type: OptionType.BOOLEAN,
        description: "Don't load link previews / embeds (changes your Discord settings, restored when turned off)",
        default: false,
        onChange: v => applyDiscordToggle("noEmbeds", v)
    },
    noStreamPreviews: {
        type: OptionType.BOOLEAN,
        description: "Turn off live stream preview thumbnails in voice channels",
        default: false,
        onChange: v => applyDiscordToggle("noStreamPreviews", v)
    },
    hideFlair: {
        type: OptionType.BOOLEAN,
        description: "Hide animated avatar decorations and profile effects",
        default: false,
        onChange: v => toggleStyle(FLAIR_STYLE, v)
    },
    hideClutter: {
        type: OptionType.BOOLEAN,
        description: "Hide Active Now, Quests, Shop / Nitro links and the gift button",
        default: false,
        onChange: v => toggleStyle(CLUTTER_STYLE, v)
    },
    autoHideMembers: {
        type: OptionType.BOOLEAN,
        description: "Close the member list automatically in big servers",
        default: false,
        onChange: () => applyMemberListRule()
    },
    bigServerSize: {
        type: OptionType.NUMBER,
        description: "A server counts as \"big\" above this many members",
        default: 1000
    },
    throttleBackground: {
        type: OptionType.BOOLEAN,
        description: "Slow Discord down while it's minimized / hidden (less CPU; notifications may be slightly delayed)",
        default: false,
        onChange: v => applyThrottle(v)
    },
    blockGameDetection: {
        type: OptionType.BOOLEAN,
        description: "Stop Discord scanning your running programs for games (turning it back on needs a reload)",
        default: false,
        onChange: v => applyGameDetection(v)
    },

    // ---- automatic stuff ----
    autoReload: {
        type: OptionType.BOOLEAN,
        description: "Reload Discord automatically when it uses too much RAM while you're away (never during a call)",
        default: false
    },
    autoReloadMB: {
        type: OptionType.NUMBER,
        description: "Auto-reload when RAM goes over this (MB)",
        default: 2000
    },
    autoReloadIdleMinutes: {
        type: OptionType.NUMBER,
        description: "Only auto-reload after you've been away this many minutes",
        default: 10
    },
    clearCacheOnStartup: {
        type: OptionType.BOOLEAN,
        description: "Clear Discord's cache every time Discord starts",
        default: false
    },
    autoCleanHours: {
        type: OptionType.NUMBER,
        description: "Clear the cache every X hours while Discord is open. 0 = off",
        default: 0,
        onChange: () => restartScheduledClean()
    },
    ramWarningMB: {
        type: OptionType.NUMBER,
        description: "Turn the button red when Discord uses more RAM than this (MB). 0 = off",
        default: 1500
    },
    lagMeter: {
        type: OptionType.BOOLEAN,
        description: "Lag meter: count freezes of 100 ms or more (shown in the menu)",
        default: true,
        onChange: v => v ? startLagMeter() : stopLagMeter()
    },

    // ---- internal state ----
    savedDiscord: {
        type: OptionType.CUSTOM,
        description: "Discord settings AntiLag changed, so it can put them back",
        default: {} as Record<string, unknown[]>
    },
    savedPotato: {
        type: OptionType.CUSTOM,
        description: "Settings Potato Mode changed, so it can put them back",
        default: {} as Record<string, boolean>
    }
});
