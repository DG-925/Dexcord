/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { BrowserWindow, session, shell } from "electron";

const URL = "https://web.whatsapp.com/";
// A persistent partition keeps the WhatsApp login (cookies, IndexedDB) across Discord restarts
const PARTITION = "persist:procord-whatsapp";

let popup: BrowserWindow | null = null;
let sessionReady = false;
// Clicking the title bar button focuses Discord first, so remember when WhatsApp was last in front
let lastBlur = 0;

function getSession() {
    const ses = session.fromPartition(PARTITION);
    if (sessionReady) return ses;
    sessionReady = true;

    // WhatsApp refuses browsers it doesn't recognise, so look like plain Chrome
    ses.setUserAgent(ses.getUserAgent().replace(/\s(Electron|discord)\/\S+/gi, ""));

    const allowed = new Set(["notifications", "media", "clipboard-sanitized-write", "fullscreen"]);
    ses.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.has(permission)));
    ses.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));

    return ses;
}

function openLinksExternally(contents: Electron.WebContents) {
    contents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//.test(url)) shell.openExternal(url);
        return { action: "deny" };
    });
    contents.on("will-navigate", (e, url) => {
        if (!url.startsWith(URL)) {
            e.preventDefault();
            if (/^https?:\/\//.test(url)) shell.openExternal(url);
        }
    });
}

export function toggle() {
    if (popup && !popup.isDestroyed()) {
        const wasInFront = popup.isFocused() || Date.now() - lastBlur < 500;
        if (popup.isVisible() && !popup.isMinimized() && wasInFront) {
            popup.close();
            return false;
        }
        if (popup.isMinimized()) popup.restore();
        popup.show();
        popup.focus();
        return true;
    }

    popup = new BrowserWindow({
        title: "WhatsApp",
        width: 1000,
        height: 760,
        minWidth: 400,
        minHeight: 500,
        autoHideMenuBar: true,
        backgroundColor: "#111b21",
        webPreferences: { session: getSession(), contextIsolation: true, sandbox: true }
    });
    popup.on("blur", () => { lastBlur = Date.now(); });
    popup.on("closed", () => { popup = null; });
    openLinksExternally(popup.webContents);
    popup.loadURL(URL);
    return true;
}

export function isOpen() {
    return !!popup && !popup.isDestroyed() && popup.isVisible();
}

export function dispose() {
    if (popup && !popup.isDestroyed()) popup.close();
    popup = null;
}

export async function logout() {
    dispose();
    await getSession().clearStorageData();
}
