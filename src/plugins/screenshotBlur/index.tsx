/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { showToast } from "@webpack/common";

// Discord's class names are partly random, so match their readable start (e.g. "username_") and,
// where possible, things that don't change: image addresses, message ids and list item ids
const SELECTORS = {
    avatars: [
        'img[src*="/avatars/"]',
        'img[src*="/embed/avatars/"]',
        'img[src*="/avatar-decoration-presets/"]',
        // Some lists (voice channels, call tiles) draw avatars as background images
        '[style*="/avatars/"]',
        '[class*="avatarDecoration"]',
        '[class*="voiceUser_"] [class*="avatar"]',
        '[class*="userAvatar"]'
    ],
    names: [
        // Any element Discord calls a username, display name or nickname
        '[class*="username_"]',
        '[class*="displayName_"]',
        '[class*="globalName_"]',
        '[class*="nickname_"]',
        '[class*="discriminator_"]',
        '[class*="userTag"]',
        '[class*="nameTag"]',
        '[class*="panelTitle"]',
        '[class*="panelSubtext"]',
        '[class*="avatarWrapper_"] [class*="title"]',
        '[class*="avatarWrapper_"] [class*="subtext"]',
        // Server tags next to names (EX, KWT, METL...)
        '[class*="clanTag"]',
        '[class*="chipletContainer"]',
        '[class*="guildTag"]',
        '[id^="message-username-"]',
        '[class*="member_"] [class*="name_"]',
        '[data-list-item-id^="private-channels"] [class*="name_"]',
        // Friends list: names and status lines
        '[class*="peopleListItem_"] [class*="userInfo_"]',
        '[class*="peopleListItem_"] [class*="subtext_"]',
        // Active Now column: who's doing what
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] h3',
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] h4',
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] [class*="title"]',
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] [class*="header"]',
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] [class*="subtitle"]',
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] [class*="details"]',
        // Name labels on video and screen share tiles in calls
        '[class*="overlayTitle"]',
        '[class*="tileName"]',
        '[class*="participantName"]',
        '[class*="voiceCallWrapper_"] [class*="title"]',
        '[class*="typing_"] strong',
        '[class*="titleWrapper_"] h1',
        ".mention"
    ],
    servers: [
        '[data-list-item-id^="guildsnav___"] img',
        '[data-list-item-id^="guildsnav___"] [class*="acronym_"]',
        'img[src*="/icons/"]',
        '[style*="/icons/"]',
        'img[src*="/banners/"]',
        '[class*="guildName_"]',
        '[class*="guildIconImage_"]',
        '[class*="sidebar_"] header [class*="name_"]',
        // "squad-alpha / HAVOC" under Voice Connected
        '[class*="panels_"] a[href*="/channels/"]',
        '[class*="rtcConnectionStatus"] ~ * a',
        '[class*="nowPlayingColumn_"] [class*="itemCard_"] [class*="guild"]'
    ],
    messages: [
        '[id^="message-content-"]',
        '[id^="message-accessories-"]'
    ],
    images: [
        '[class*="imageWrapper_"]',
        '[class*="mosaicItem_"]',
        '[class*="embedImage_"]',
        '[class*="embedThumbnail_"]',
        "video"
    ]
} as const;

type Part = keyof typeof SELECTORS;

let styleEl: HTMLStyleElement | null = null;
let active = false;

const settings = definePluginSettings({
    hotkey: {
        type: OptionType.STRING,
        description: "Keyboard shortcut to turn the blur on and off while Discord is focused",
        default: "Ctrl+Shift+B"
    },
    avatars: { type: OptionType.BOOLEAN, description: "Blur profile pictures", default: true, onChange: refresh },
    names: { type: OptionType.BOOLEAN, description: "Blur usernames, nicknames and mentions", default: true, onChange: refresh },
    servers: { type: OptionType.BOOLEAN, description: "Blur server icons and names", default: true, onChange: refresh },
    messages: { type: OptionType.BOOLEAN, description: "Also blur message text", default: false, onChange: refresh },
    images: { type: OptionType.BOOLEAN, description: "Also blur images and videos in chat", default: false, onChange: refresh },
    strength: {
        type: OptionType.SLIDER,
        description: "Blur strength",
        markers: [4, 6, 8, 12, 16],
        default: 8,
        stickToMarkers: false,
        onChange: refresh
    },
    revealOnHover: {
        type: OptionType.BOOLEAN,
        description: "Show blurred things while your mouse is over them (they stay blurred in screenshots unless you hover)",
        default: false,
        onChange: refresh
    }
});

function buildCss() {
    const s = settings.store;
    const parts = (Object.keys(SELECTORS) as Part[]).filter(p => s[p]);
    const selectors = parts.flatMap(p => SELECTORS[p] as readonly string[]);
    if (!selectors.length) return "";

    const list = selectors.join(",\n");
    let css = `${list} {\n    filter: blur(${s.strength}px) !important;\n    transition: filter 0.15s;\n}\n`;
    if (s.revealOnHover) {
        css += `${selectors.map(sel => `${sel}:hover`).join(",\n")} {\n    filter: none !important;\n}\n`;
    }
    return css;
}

function refresh() {
    if (!active) return;
    styleEl ??= document.head.appendChild(Object.assign(document.createElement("style"), { id: "vc-screenshot-blur" }));
    styleEl.textContent = buildCss();
}

function setActive(on: boolean, quiet = false) {
    active = on;
    if (on) refresh();
    else {
        styleEl?.remove();
        styleEl = null;
    }
    if (!quiet) showToast({ text: on ? "Screenshot Blur on" : "Screenshot Blur off" });
}

function matchesHotkey(e: KeyboardEvent) {
    const keys = settings.store.hotkey.toLowerCase().split("+").map(k => k.trim()).filter(Boolean);
    const key = keys.find(k => !["ctrl", "control", "shift", "alt", "cmd", "meta"].includes(k));
    if (!key) return false;
    return e.key.toLowerCase() === key
        && e.ctrlKey === keys.some(k => k === "ctrl" || k === "control")
        && e.shiftKey === keys.includes("shift")
        && e.altKey === keys.includes("alt")
        && e.metaKey === keys.some(k => k === "cmd" || k === "meta");
}

function onKeyDown(e: KeyboardEvent) {
    if (!matchesHotkey(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setActive(!active);
}

export default definePlugin({
    name: "ScreenshotBlur",
    description: "Blur names, profile pictures and servers with one shortcut (Ctrl+Shift+B) so you can share screenshots safely",
    authors: [Devs.DG],
    tags: ["Privacy", "Utility"],
    settings,

    toolboxActions: {
        "Toggle Screenshot Blur": () => setActive(!active)
    },

    start() {
        document.addEventListener("keydown", onKeyDown, true);
    },

    stop() {
        document.removeEventListener("keydown", onKeyDown, true);
        setActive(false, true);
    }
});
