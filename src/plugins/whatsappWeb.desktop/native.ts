/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { app, BaseWindow, BrowserWindow, IpcMainInvokeEvent, session, shell, View, WebContentsView } from "electron";

const URL = "https://web.whatsapp.com/";
// A persistent partition keeps the WhatsApp login (cookies, IndexedDB) across Discord restarts
const PARTITION = "persist:procord-whatsapp";
// Leaves Discord's title bar uncovered so the WhatsApp button stays clickable
const TITLE_BAR_HEIGHT = 36;

let popup: BrowserWindow | null = null;
let panel: WebContentsView | null = null;
let panelHost: BaseWindow | null = null;
let panelWidth = 420;
let sessionReady = false;
let quitting = false;

app.on("before-quit", () => { quitting = true; });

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

function layoutPanel() {
    if (!panel || !panelHost || panelHost.isDestroyed()) return;
    const [width, height] = panelHost.getContentSize();
    const w = Math.min(panelWidth, Math.max(280, width - 200));
    panel.setBounds({ x: width - w, y: TITLE_BAR_HEIGHT, width: w, height: Math.max(0, height - TITLE_BAR_HEIGHT) });
}

function destroyPanel() {
    if (panelHost && !panelHost.isDestroyed()) {
        panelHost.off("resize", layoutPanel);
        if (panel) panelHost.contentView.removeChildView(panel);
    }
    if (panel && !panel.webContents.isDestroyed()) panel.webContents.close();
    panel = panelHost = null;
}

function togglePanel(host: BaseWindow) {
    if (panel && panelHost === host) {
        const visible = !panel.getVisible();
        panel.setVisible(visible);
        if (visible) {
            layoutPanel();
            panel.webContents.focus();
        }
        return visible;
    }

    destroyPanel();
    panel = new WebContentsView({ webPreferences: { session: getSession(), contextIsolation: true, sandbox: true } });
    panelHost = host;
    panel.setBackgroundColor("#111b21");
    openLinksExternally(panel.webContents);
    host.contentView.addChildView(panel);
    host.on("resize", layoutPanel);
    host.once("closed", () => { panel = panelHost = null; });
    layoutPanel();
    panel.webContents.loadURL(URL);
    return true;
}

function containsContents(view: View, contents: Electron.WebContents): boolean {
    if (view instanceof WebContentsView && view.webContents === contents) return true;
    return view.children.some(child => containsContents(child, contents));
}

// Discord's page can live directly in a BrowserWindow or in a WebContentsView inside a window, so try both
function findHost(sender: Electron.WebContents): BaseWindow | null {
    const usable = (w: BaseWindow | null | undefined) => w && !w.isDestroyed() && w !== popup ? w : null;
    return usable(BrowserWindow.fromWebContents(sender))
        ?? usable(BaseWindow.getAllWindows().find(w => w !== popup && !w.isDestroyed() && containsContents(w.contentView, sender)))
        ?? usable(BaseWindow.getFocusedWindow());
}

function togglePopup() {
    if (popup && !popup.isDestroyed()) {
        if (popup.isFocused()) {
            popup.hide();
            return false;
        }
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
    // Hide instead of close so chats stay loaded and notifications keep working
    popup.on("close", e => {
        if (!popup?.isDestroyed() && !quitting) {
            e.preventDefault();
            popup?.hide();
        }
    });
    popup.on("closed", () => { popup = null; });
    openLinksExternally(popup.webContents);
    popup.loadURL(URL);
    return true;
}

export function toggle(e: IpcMainInvokeEvent, mode: "panel" | "popup", width: number) {
    panelWidth = width;
    if (mode === "popup") {
        if (panel?.getVisible()) panel.setVisible(false);
        return togglePopup();
    }

    popup?.hide();
    const host = findHost(e.sender);
    if (!host) {
        console.warn("[WhatsApp] Couldn't find Discord's window, opening a popup instead");
        return togglePopup();
    }
    return togglePanel(host);
}

export function setPanelWidth(_: IpcMainInvokeEvent, width: number) {
    panelWidth = width;
    layoutPanel();
}

export function dispose() {
    destroyPanel();
    if (popup && !popup.isDestroyed()) {
        quitting = true;
        popup.close();
        quitting = false;
    }
    popup = null;
}

export async function logout() {
    dispose();
    await getSession().clearStorageData();
}
