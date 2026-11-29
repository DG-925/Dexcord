/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { BrowserWindow, globalShortcut, IpcMainInvokeEvent, WebContents } from "electron";

let registered: string | null = null;
let discord: WebContents | null = null;
let hiddenWindows: BrowserWindow[] = [];
let hideMode: "hide" | "minimize" | "none" = "hide";
let panicking = false;

// Runs the renderer half (mute, switch channel). The renderer can't receive calls any other way.
function tellRenderer(on: boolean) {
    if (discord && !discord.isDestroyed()) {
        discord.executeJavaScript(`Vencord.Plugins.plugins.PanicButton?.onPanic(${on})`).catch(() => { });
    }
}

// If you brought Discord back yourself (e.g. from the tray), the next press panics again instead of restoring
const stillHidden = () => hiddenWindows.some(w => !w.isDestroyed() && (hideMode === "minimize" ? w.isMinimized() : !w.isVisible()));

function panic() {
    panicking = true;
    tellRenderer(true);
    if (hideMode === "none") {
        hiddenWindows = [];
        return;
    }
    // Every visible window: Discord itself plus WhatsApp, Instagram, TikTok, X and other popups
    hiddenWindows = BrowserWindow.getAllWindows().filter(w => w.isVisible() && !w.isMinimized());
    for (const w of hiddenWindows) hideMode === "minimize" ? w.minimize() : w.hide();
}

function restore() {
    for (const w of hiddenWindows) {
        if (w.isDestroyed()) continue;
        if (hideMode === "minimize") w.restore();
        else w.show();
    }
    const main = discord && !discord.isDestroyed() ? BrowserWindow.fromWebContents(discord) : null;
    main?.focus();
    hiddenWindows = [];
    panicking = false;
    tellRenderer(false);
}

export function toggle() {
    if (panicking && (hideMode === "none" || stillHidden())) restore();
    else panic();
}

export function setHideMode(_: IpcMainInvokeEvent, mode: typeof hideMode) {
    hideMode = mode;
}

/** Returns false if the shortcut is invalid or another app already uses it */
export function register(e: IpcMainInvokeEvent, accelerator: string) {
    unregister();
    discord = e.sender;
    if (!accelerator.trim()) return false;
    try {
        if (!globalShortcut.register(accelerator, toggle)) return false;
    } catch {
        return false;
    }
    registered = accelerator;
    return true;
}

export function unregister() {
    if (registered) globalShortcut.unregister(registered);
    registered = null;
}
