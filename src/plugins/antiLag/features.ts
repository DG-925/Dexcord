/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { disableStyle, enableStyle } from "@api/Styles";
import { getUserSettingLazy } from "@api/UserSettings";
import { Logger } from "@utils/Logger";
import { PluginNative } from "@utils/types";
import { findStoreLazy } from "@webpack";
import { Alerts, FluxDispatcher, GuildMemberCountStore, showToast } from "@webpack/common";

import hideClutterStyle from "./hideClutter.css?managed";
import hideFlairStyle from "./hideFlair.css?managed";
import liteModeStyle from "./liteMode.css?managed";
import { settings } from "./settings";

export const LITE_STYLE = liteModeStyle;
export const FLAIR_STYLE = hideFlairStyle;
export const CLUTTER_STYLE = hideClutterStyle;

export const logger = new Logger("AntiLag");
export const Native = VencordNative.pluginHelpers.AntiLag as PluginNative<typeof import("./native")> | undefined;

export const toast = (text: string, variant: "success" | "critical" | "info" = "info") =>
    showToast({ text, variant: variant === "info" ? undefined : variant } as any);

export const fmtMB = (mb: number) => mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${Math.round(mb)} MB`;

// ---------- CSS toggles ----------

export function toggleStyle(style: string, on: boolean) {
    on ? enableStyle(style) : disableStyle(style);
}

// ---------- Discord account settings (saved + restored) ----------

const userSetting = (group: string, name: string) => getUserSettingLazy<any>(group, name)!;

// [setting, value that reduces lag, Discord's default]
const DISCORD_TOGGLES: Record<"freezeMedia" | "noEmbeds" | "noStreamPreviews", [ReturnType<typeof userSetting>, unknown, unknown][]> = {
    freezeMedia: [
        [userSetting("textAndImages", "gifAutoPlay"), false, true],
        [userSetting("textAndImages", "animateEmoji"), false, true],
        [userSetting("textAndImages", "animateStickers"), 2, 0] // 2 = never animate, 0 = always
    ],
    noEmbeds: [
        [userSetting("textAndImages", "renderEmbeds"), false, true]
    ],
    noStreamPreviews: [
        [userSetting("voiceAndVideo", "disableStreamPreviews"), true, false]
    ]
};

export type DiscordToggle = keyof typeof DISCORD_TOGGLES;
export const DISCORD_TOGGLE_KEYS = Object.keys(DISCORD_TOGGLES) as DiscordToggle[];

// Settings store values are proxies, and nested proxies can't be sent over IPC when Vencord saves.
// Always write plain copies back.
const plainSaved = (): Record<string, unknown[]> => JSON.parse(JSON.stringify(settings.store.savedDiscord ?? {}));

export async function applyDiscordToggle(key: DiscordToggle, on: boolean) {
    const entries = DISCORD_TOGGLES[key];
    const saved = plainSaved();

    try {
        if (on) {
            // If a value is already the laggy-safe one we can't know the original, so remember Discord's default
            saved[key] = entries.map(([s, lagValue, def]) => {
                const current = s.getSetting();
                return current === lagValue ? def : current;
            });
            settings.store.savedDiscord = saved;
            for (const [s, value] of entries) await s.updateSetting(value);
        } else {
            const old = saved[key] ?? entries.map(([, , def]) => def);
            for (let i = 0; i < entries.length; i++) await entries[i][0].updateSetting(old[i]);

            delete saved[key];
            settings.store.savedDiscord = saved;
        }
    } catch (e) {
        logger.error(`Failed to change Discord settings for ${key}`, e);
        toast("AntiLag: couldn't change Discord settings", "critical");
    }
}

// ---------- Background throttling ----------

export function applyThrottle(on: boolean) {
    Native?.setBackgroundThrottling(on).catch(e => logger.error("Failed to set background throttling", e));
}

// ---------- Game detection ----------

export function applyGameDetection(block: boolean) {
    if (block) {
        try {
            // Hand Discord's native process watcher an empty game list so it stops matching / reporting.
            // The patch in index.tsx stops Discord from giving it a new list later.
            DiscordNative?.nativeModules?.requireModule?.("discord_utils")?.setObservedGamesCallback2?.([], () => { });
        } catch (e) {
            logger.error("Failed to stop game detection", e);
        }
        toast("Game detection stopped", "success");
    } else {
        Alerts.show({
            title: "Reload Discord?",
            body: "Game detection turns back on after Discord reloads.",
            confirmText: "Reload now",
            cancelText: "Later",
            onConfirm: () => location.reload()
        });
    }
}

// ---------- Member list in big servers ----------

const ChannelSectionStore = findStoreLazy("ChannelSectionStore");

let autoClosedMembers = false;
let lastGuildId: string | null | undefined;

const isMembersOpen = (): boolean => !!ChannelSectionStore.getState?.()?.isMembersOpen;
const toggleMembers = () => FluxDispatcher.dispatch({ type: "CHANNEL_TOGGLE_MEMBERS_SECTION" });

// Called on every channel switch, and when the setting changes.
export function applyMemberListRule(guildId?: string | null) {
    try {
        if (!settings.store.autoHideMembers) {
            if (autoClosedMembers && !isMembersOpen()) toggleMembers();
            autoClosedMembers = false;
            return;
        }

        // Only act when you move to a different server, so you can still reopen it by hand.
        if (guildId === undefined || guildId === lastGuildId) return;
        lastGuildId = guildId;
        if (guildId == null) return; // DMs: leave it alone

        const count = GuildMemberCountStore.getMemberCount(guildId) ?? 0;
        const big = count > settings.store.bigServerSize;
        const open = isMembersOpen();

        if (big && open) {
            toggleMembers();
            autoClosedMembers = true;
        } else if (!big && autoClosedMembers && !open) {
            toggleMembers();
            autoClosedMembers = false;
        }
    } catch (e) {
        logger.error("Member list rule failed", e);
    }
}

// ---------- Potato mode ----------

export const POTATO_KEYS = [
    "liteMode", "freezeMedia", "noEmbeds", "noStreamPreviews", "hideFlair",
    "hideClutter", "autoHideMembers", "throttleBackground", "blockGameDetection"
] as const;

export function applyPotatoMode(on: boolean) {
    const s = settings.store;
    if (on) {
        const saved: Record<string, boolean> = {};
        for (const k of POTATO_KEYS) saved[k] = s[k];
        s.savedPotato = saved;
        for (const k of POTATO_KEYS) s[k] = true;
        toast("Potato Mode on 🥔", "success");
    } else {
        const saved = s.savedPotato ?? {};
        for (const k of POTATO_KEYS) s[k] = saved[k] ?? false;
        s.savedPotato = {};
        toast("Potato Mode off");
    }
}

// ---------- Hardware acceleration ----------

export function getHardwareAcceleration(): boolean | null {
    try {
        const v = DiscordNative?.gpuSettings?.getEnableHardwareAcceleration?.();
        return typeof v === "boolean" ? v : null;
    } catch {
        return null;
    }
}

export function toggleHardwareAcceleration() {
    const current = getHardwareAcceleration();
    if (current == null) return toast("Hardware acceleration setting not available", "critical");

    Alerts.show({
        title: `Turn hardware acceleration ${current ? "off" : "on"}?`,
        body: "Discord will restart. Turning it off can fix stutter or black flickering on some GPUs, "
            + "but can make Discord slower on others. You can switch it back here anytime.",
        confirmText: "Restart Discord",
        cancelText: "Cancel",
        onConfirm() {
            DiscordNative.gpuSettings.setEnableHardwareAcceleration(!current);
            setTimeout(() => DiscordNative?.app?.relaunch?.(), 500);
        }
    });
}

// ---------- Cache ----------

export async function doClearCache(deep: boolean, silent = false) {
    if (!Native) {
        if (!silent) toast("AntiLag: only works in the desktop app", "critical");
        return;
    }
    try {
        const freed = await Native.clearCache(deep);
        if (!silent) toast(`${deep ? "Deep clean" : "Cache cleared"}: freed ${fmtMB(freed)}`, "success");
        else logger.info(`Cleared cache, freed ${fmtMB(freed)}`);
    } catch (e) {
        logger.error("Failed to clear cache", e);
        if (!silent) toast("AntiLag: failed to clear cache", "critical");
    }
}

// ---------- Free RAM ----------

let freeing = false;

export async function doFreeRam() {
    if (!Native) return toast("AntiLag: only works in the desktop app", "critical");
    if (freeing) return;
    freeing = true;
    toast("Freeing RAM…");
    try {
        const { beforeMB, afterMB } = await Native.freeRam();
        const freed = beforeMB - afterMB;
        toast(
            freed > 1
                ? `Freed ${fmtMB(freed)} · now ${fmtMB(afterMB)}`
                : `Nothing to free right now · ${fmtMB(afterMB)}`,
            "success"
        );
    } catch (e) {
        logger.error("Failed to free RAM", e);
        toast("AntiLag: failed to free RAM", "critical");
    } finally {
        freeing = false;
    }
}
