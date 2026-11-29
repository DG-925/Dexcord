/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { MediaEngineStore, NavigationRouter, showToast } from "@webpack/common";

const Native = VencordNative.pluginHelpers.PanicButton as PluginNative<typeof import("./native")>;
const AudioActions = findByPropsLazy("toggleSelfMute", "toggleSelfDeaf");

// What the panic changed, so pressing the shortcut again can undo exactly that
let saved: { path: string; muted: boolean; deafened: boolean; } | null = null;

async function registerShortcut(accelerator: string, quiet = false) {
    const ok = await Native.register(accelerator);
    if (!ok && !quiet) showToast({ text: `Couldn't use "${accelerator}" for PanicButton. Another app may already use it, so try a different one`, variant: "critical" });
    return ok;
}

const settings = definePluginSettings({
    hotkey: {
        type: OptionType.STRING,
        description: "Shortcut that works everywhere, even in games. Press it again to bring everything back. Example: Ctrl+Alt+P",
        default: "Ctrl+Alt+P",
        onChange: (v: string) => registerShortcut(v)
    },
    hide: {
        type: OptionType.SELECT,
        description: "What happens to Discord and the app popups (WhatsApp, Instagram...)",
        options: [
            { label: "Hide them (Discord keeps running in the tray)", value: "hide", default: true },
            { label: "Minimize them", value: "minimize" },
            { label: "Leave them open", value: "none" }
        ],
        onChange: (v: "hide" | "minimize" | "none") => Native.setHideMode(v)
    },
    mute: {
        type: OptionType.BOOLEAN,
        description: "Mute your mic",
        default: true
    },
    deafen: {
        type: OptionType.BOOLEAN,
        description: "Deafen (you hear nobody)",
        default: false
    },
    switchChannel: {
        type: OptionType.BOOLEAN,
        description: "Switch to your Friends page, so a harmless screen shows when Discord is opened",
        default: true
    },
    restore: {
        type: OptionType.BOOLEAN,
        description: "When you press the shortcut again, unmute and go back to the channel you were in",
        default: true
    }
});

export default definePlugin({
    name: "PanicButton",
    description: "One shortcut (Ctrl+Alt+P) instantly hides Discord and its popups, mutes you and switches to a harmless page. Press it again to bring everything back",
    authors: [Devs.DG],
    tags: ["Privacy", "Utility"],
    settings,

    toolboxActions: {
        "Panic now": () => Native.toggle()
    },

    // Called from the main process when the shortcut is pressed
    onPanic(on: boolean) {
        const s = settings.store;
        const engine = MediaEngineStore as any;

        if (on) {
            if (saved) return;
            saved = { path: location.pathname, muted: false, deafened: false };
            if (s.deafen && !engine.isSelfDeaf()) {
                AudioActions.toggleSelfDeaf();
                saved.deafened = true;
            }
            if (s.mute && !engine.isSelfMute()) {
                AudioActions.toggleSelfMute();
                saved.muted = true;
            }
            if (s.switchChannel) NavigationRouter.transitionTo("/channels/@me");
            return;
        }

        const prev = saved;
        saved = null;
        if (!prev || !s.restore) return;
        if (prev.deafened && engine.isSelfDeaf()) AudioActions.toggleSelfDeaf();
        if (prev.muted && engine.isSelfMute()) AudioActions.toggleSelfMute();
        if (s.switchChannel && prev.path !== location.pathname) NavigationRouter.transitionTo(prev.path);
    },

    async start() {
        await Native.setHideMode(settings.store.hide as "hide" | "minimize" | "none");
        await registerShortcut(settings.store.hotkey);
    },

    stop() {
        Native.unregister();
        saved = null;
    }
});
