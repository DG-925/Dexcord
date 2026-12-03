/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { disableStyle, enableStyle } from "@api/Styles";
import { addTitleBarButton, removeTitleBarButton, TitleBarOrder } from "@api/TitleBarButtons";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";

import {
    applyMemberListRule, applyThrottle, CLUTTER_STYLE, DISCORD_TOGGLE_KEYS,
    doClearCache, FLAIR_STYLE, LITE_STYLE
} from "./features";
import { AntiLagBadge, AntiLagButton, antiLagMenuItems } from "./menu";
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

    dependencies: ["TitleBarButtonsAPI"],
    settings,

    patchWhenOff: true,
    patches: [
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

    isGameDetectionBlocked() {
        return running && settings.store.blockGameDetection;
    },

    start() {
        addTitleBarButton("vc-antilag", AntiLagButton, TitleBarOrder.AntiLag, { label: "AntiLag", group: "Tools", icon: () => <svg viewBox="0 0 24 24" width={18} height={18}><path fill="currentColor" d="M13.5 2 4 13.5h6.5L9 22l10-12h-6.6L13.5 2Z" /></svg>, children: antiLagMenuItems, Badge: AntiLagBadge });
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
        removeTitleBarButton("vc-antilag");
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
