/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Shared main-process code for the WhatsApp, Instagram, TikTok and X popup plugins

import { BrowserWindow, BrowserWindowConstructorOptions, session, shell } from "electron";

export interface WebAppOptions {
    title: string;
    url: string;
    /** Saved login lives in this partition, so each site keeps its own cookies */
    partition: string;
    /** Sites the window may navigate to or open as login popups. Everything else opens in the default browser */
    hosts: string[];
    width: number;
    height: number;
    background: string;
}

export function createWebApp(opts: WebAppOptions) {
    let win: BrowserWindow | null = null;
    let sessionReady = false;
    // Clicking the title bar button focuses Discord first, so remember when the popup was last in front
    let lastBlur = 0;

    const allowed = (url: string) => {
        try {
            const { protocol, hostname } = new URL(url);
            return protocol === "https:" && opts.hosts.some(h => hostname === h || hostname.endsWith("." + h));
        } catch {
            return false;
        }
    };

    function getSession() {
        const ses = session.fromPartition(opts.partition);
        if (sessionReady) return ses;
        sessionReady = true;

        // These sites refuse browsers they don't recognise, so look like plain Chrome
        ses.setUserAgent(ses.getUserAgent().replace(/\s(Electron|discord)\/\S+/gi, ""));

        const permissions = new Set(["notifications", "media", "clipboard-sanitized-write", "fullscreen"]);
        ses.setPermissionRequestHandler((_wc, permission, callback) => callback(permissions.has(permission)));
        ses.setPermissionCheckHandler((_wc, permission) => permissions.has(permission));

        return ses;
    }

    function windowOptions(): BrowserWindowConstructorOptions {
        return {
            autoHideMenuBar: true,
            backgroundColor: opts.background,
            webPreferences: { session: getSession(), contextIsolation: true, sandbox: true }
        };
    }

    function handleLinks(contents: Electron.WebContents) {
        contents.setWindowOpenHandler(({ url }) => {
            // Login popups (Google, Apple, Facebook...) stay inside so they can finish signing in
            if (allowed(url)) return { action: "allow", overrideBrowserWindowOptions: { ...windowOptions(), width: 520, height: 720 } };
            if (/^https?:\/\//.test(url)) shell.openExternal(url);
            return { action: "deny" };
        });
        contents.on("will-navigate", (e, url) => {
            if (allowed(url)) return;
            e.preventDefault();
            if (/^https?:\/\//.test(url)) shell.openExternal(url);
        });
        contents.on("did-create-window", child => handleLinks(child.webContents));
    }

    return {
        toggle() {
            if (win && !win.isDestroyed()) {
                const wasInFront = win.isFocused() || Date.now() - lastBlur < 500;
                if (win.isVisible() && !win.isMinimized() && wasInFront) {
                    win.close();
                    return false;
                }
                if (win.isMinimized()) win.restore();
                win.show();
                win.focus();
                return true;
            }

            win = new BrowserWindow({
                ...windowOptions(),
                title: opts.title,
                width: opts.width,
                height: opts.height,
                minWidth: 400,
                minHeight: 500
            });
            win.on("blur", () => { lastBlur = Date.now(); });
            win.on("closed", () => { win = null; });
            handleLinks(win.webContents);
            win.loadURL(opts.url);
            return true;
        },

        isOpen() {
            return !!win && !win.isDestroyed() && win.isVisible();
        },

        dispose() {
            if (win && !win.isDestroyed()) win.close();
            win = null;
        },

        async logout() {
            this.dispose();
            await getSession().clearStorageData();
        }
    };
}
