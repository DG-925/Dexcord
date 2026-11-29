/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { disableStyle, enableStyle } from "@api/Styles";
import ErrorBoundary from "@components/ErrorBoundary";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";

import {
    applyMemberListRule, applyThrottle, CLUTTER_STYLE, DISCORD_TOGGLE_KEYS,
    doClearCache, FLAIR_STYLE, LITE_STYLE
} from "./features";
import { AntiLagButton } from "./menu";
import {
    restartScheduledClean, startAutoReload, startLagMeter, startSampler,
    stopAutoReload, stopLagMeter, stopSampler, stopScheduledClean
} from "./monitor";
import { settings } from "./settings";

let running = false;

export default definePlugin({
    name: "AntiLag",
    description: "Title bar button to clear Discord's cache, watch RAM / freezes, and turn on lag-reducing tweaks (Potato Mode)",
    authors: [Devs.DG],

    settings,

    patches: [
        {
            // Same title bar area the Inbox / Help buttons live in.
            // Inserts into the children array so it also works alongside VencordToolbox.
            find: '?"BACK_FORWARD_NAVIGATION":',
            replacement: {
                match: /(trailing:.{0,120}?\{children:\[)/,
                replace: "$1$self.renderButton(),"
            }
        },
        {
            // Discord's wrapper that hands the game list to the native process watcher
            find: "setObservedGamesCallback2",
            replacement: {
                match: /setObservedGamesCallback\(\i,\i,\i\)\{/,
                replace: "$&if($self.isGameDetectionBlocked())return;"
            }
        }
    ],

    flux: {
        CHANNEL_SELECT({ guildId }: { guildId?: string | null; }) {
            applyMemberListRule(guildId ?? null);
        }
    },

    renderButton() {
        return (
            <ErrorBoundary key="vc-antilag" noop>
                <AntiLagButton />
            </ErrorBoundary>
        );
    },

    isGameDetectionBlocked() {
        return running && settings.store.blockGameDetection;
    },

    start() {
        running = true;
        const s = settings.store;

        if (s.liteMode) enableStyle(LITE_STYLE);
        if (s.hideFlair) enableStyle(FLAIR_STYLE);
        if (s.hideClutter) enableStyle(CLUTTER_STYLE);
        if (s.throttleBackground) applyThrottle(true);
        if (s.lagMeter) startLagMeter();
        if (s.clearCacheOnStartup) doClearCache(false, true);

        startSampler();
        startAutoReload();
        restartScheduledClean();
    },

    stop() {
        running = false;

        disableStyle(LITE_STYLE);
        disableStyle(FLAIR_STYLE);
        disableStyle(CLUTTER_STYLE);
        applyThrottle(false);
        stopLagMeter();
        stopSampler();
        stopAutoReload();
        stopScheduledClean();

        // Give back the Discord settings we changed (GIFs, embeds, stream previews)
        for (const key of DISCORD_TOGGLE_KEYS) {
            if (settings.store[key]) settings.store[key] = false;
        }
    }
});
