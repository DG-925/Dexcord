/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { definePluginSettings } from "@api/Settings";
import { getUserSettingLazy } from "@api/UserSettings";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { MediaEngineStore, SelectedChannelStore, UserStore, VoiceStateStore } from "@webpack/common";

const logger = new Logger("DataSaver");
const KEY = "DataSaver_v1";

// Discord's own "Turn off video" action for a person (only affects what you receive)
const VideoActions = findByPropsLazy("setDisableLocalVideo");

const setting = (group: string, name: string) => getUserSettingLazy<any>(group, name)!;

type SettingChange = [ReturnType<typeof setting>, unknown];

// Discord settings this plugin changes, with the value it uses while saving data
const TWEAKS: Record<"streamPreviews" | "gifs" | "animations" | "images", SettingChange[]> = {
    streamPreviews: [[setting("voiceAndVideo", "disableStreamPreviews"), true]],
    gifs: [[setting("textAndImages", "gifAutoPlay"), false]],
    animations: [[setting("textAndImages", "animateEmoji"), false], [setting("textAndImages", "animateStickers"), 2]],
    images: [[setting("textAndImages", "inlineAttachmentMedia"), false], [setting("textAndImages", "inlineEmbedMedia"), false]]
};

type Tweak = keyof typeof TWEAKS;

interface Saved {
    originals: Partial<Record<Tweak, unknown[]>>;
    // People whose camera this plugin turned off, so it can turn them back on later
    camerasOff: string[];
}

let saved: Saved = { originals: {}, camerasOff: [] };
const allowed = new Set<string>();
let pending: ReturnType<typeof setTimeout> | null = null;
let running = false;

const persist = () => DataStore.set(KEY, saved);

function applyTweak(tweak: Tweak, on: boolean) {
    const items = TWEAKS[tweak];
    try {
        if (on && !saved.originals[tweak]) {
            saved.originals[tweak] = items.map(([s]) => s.getSetting());
            items.forEach(([s, value]) => s.updateSetting(value));
        } else if (!on && saved.originals[tweak]) {
            const originals = saved.originals[tweak]!;
            items.forEach(([s], i) => s.updateSetting(originals[i]));
            delete saved.originals[tweak];
        }
    } catch (e) {
        logger.error(`Failed to change ${tweak}`, e);
    }
    persist();
}

const settings = definePluginSettings({
    cameras: {
        type: OptionType.BOOLEAN,
        description: "Turn off other people's cameras in calls (only for you). Right-click someone and choose Turn on video to see theirs",
        default: true,
        onChange: (on: boolean) => on ? checkCameras() : restoreCameras()
    },
    streamPreviews: {
        type: OptionType.BOOLEAN,
        description: "Hide live stream preview images",
        default: true,
        onChange: (on: boolean) => running && applyTweak("streamPreviews", on)
    },
    gifs: {
        type: OptionType.BOOLEAN,
        description: "Don't play GIFs until you hover them",
        default: true,
        onChange: (on: boolean) => running && applyTweak("gifs", on)
    },
    animations: {
        type: OptionType.BOOLEAN,
        description: "Don't animate emojis and stickers",
        default: true,
        onChange: (on: boolean) => running && applyTweak("animations", on)
    },
    images: {
        type: OptionType.BOOLEAN,
        description: "Show images and link previews as links instead of loading them (saves the most data)",
        default: false,
        onChange: (on: boolean) => running && applyTweak("images", on)
    }
});

function checkCameras() {
    if (!running || !settings.store.cameras) return;
    const channelId = SelectedChannelStore.getVoiceChannelId();
    if (!channelId) return;
    const me = UserStore.getCurrentUser()?.id;
    const engine = MediaEngineStore as any;
    let changed = false;

    for (const vs of Object.values(VoiceStateStore.getVoiceStatesForChannel(channelId) ?? {}) as any[]) {
        const id: string = vs.userId;
        if (id === me) continue;
        const off = !!engine.isLocalVideoDisabled?.(id);
        const ours = saved.camerasOff.includes(id);

        // You turned their video back on yourself, so leave them alone this session
        if (ours && !off) {
            saved.camerasOff = saved.camerasOff.filter(u => u !== id);
            allowed.add(id);
            changed = true;
            continue;
        }
        if (vs.selfVideo && !off && !ours && !allowed.has(id)) {
            try {
                VideoActions.setDisableLocalVideo(id, "DISABLED", "default");
                saved.camerasOff.push(id);
                changed = true;
            } catch (e) {
                logger.error("Failed to turn off video for", id, e);
            }
        }
    }
    if (changed) persist();
}

function restoreCameras() {
    const engine = MediaEngineStore as any;
    for (const id of saved.camerasOff) {
        try {
            if (engine.isLocalVideoDisabled?.(id)) VideoActions.setDisableLocalVideo(id, "ENABLED", "default");
        } catch (e) {
            logger.error("Failed to turn video back on for", id, e);
        }
    }
    saved.camerasOff = [];
    persist();
}

function onVoiceChange() {
    if (pending) return;
    pending = setTimeout(() => {
        pending = null;
        checkCameras();
    }, 1000);
}

export default definePlugin({
    name: "DataSaver",
    description: "Uses less internet: turns off other people's cameras for you, hides stream previews and stops GIFs and animations. Everything goes back when you turn it off",
    authors: [Devs.DG],
    tags: ["Utility", "Voice"],
    dependencies: ["UserSettingsAPI"],
    settings,

    async start() {
        saved = { originals: {}, camerasOff: [], ...(await DataStore.get<Saved>(KEY)) };
        running = true;
        (Object.keys(TWEAKS) as Tweak[]).forEach(t => applyTweak(t, !!settings.store[t]));
        VoiceStateStore.addChangeListener(onVoiceChange);
        checkCameras();
    },

    stop() {
        running = false;
        VoiceStateStore.removeChangeListener(onVoiceChange);
        if (pending) clearTimeout(pending);
        pending = null;
        (Object.keys(TWEAKS) as Tweak[]).forEach(t => applyTweak(t, false));
        restoreCameras();
        allowed.clear();
    }
});
