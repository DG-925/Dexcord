/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { THEMES_DIR } from "@main/utils/constants";
import { ensureSafePath } from "@main/utils/ensureSafePath";
import { IpcMainInvokeEvent } from "electron";
import { rm, writeFile } from "fs/promises";

import type { LibraryTheme, ThemeSource } from "./types";

// Catalogs are fetched here instead of in the renderer so Discord's CSP doesn't need to allow them
const VENCORD_API = "https://themes.equicord.org/api";
// Same endpoints the BetterDiscord client uses (src/betterdiscord/data/web.ts in BetterDiscord/BetterDiscord)
const BD_API = "https://api.betterdiscord.app/v3/store";
const BD_SITE = "https://betterdiscord.app";

async function get(url: string) {
    const res = await fetch(url, { headers: { "User-Agent": "VencordPro-ThemeLibrary" } });
    if (!res.ok) throw new Error(`${url} returned ${res.status}`);
    return res;
}

const str = (v: unknown) => typeof v === "string" ? v : "";

function authorName(author: any): string {
    if (Array.isArray(author)) return author.map(authorName).filter(Boolean).join(", ");
    if (!author || typeof author !== "object") return str(author);
    return str(author.display_name) || str(author.discord_name) || str(author.github_name);
}

function absolute(url: string, base: string) {
    if (!url) return undefined;
    return url.startsWith("http") ? url : base + (url.startsWith("/") ? "" : "/") + url;
}

async function fetchVencordThemes(): Promise<LibraryTheme[]> {
    const data = await (await get(`${VENCORD_API}/themes`)).json();
    return Object.values<any>(data)
        .filter(t => t?.id != null && t.name)
        .map(t => ({
            source: "vencord",
            id: String(t.id),
            name: str(t.name),
            description: str(t.description),
            author: authorName(t.author),
            thumbnail: absolute(str(t.thumbnail_url), VENCORD_API),
            tags: Array.isArray(t.tags) ? t.tags.map(String) : [],
            popularity: Number(t.likes) || 0
        }));
}

async function fetchBetterDiscordThemes(): Promise<LibraryTheme[]> {
    const data = await (await get(`${BD_API}/themes`)).json();
    const addons: any[] = Array.isArray(data) ? data : data?.addons ?? data?.themes ?? [];
    return addons
        .filter(t => t?.id != null && t.name && (!t.type || t.type === "theme"))
        .map(t => ({
            source: "betterdiscord",
            id: String(t.id),
            name: str(t.name),
            description: str(t.description),
            author: authorName(t.author),
            thumbnail: absolute(str(t.thumbnail_url), BD_SITE),
            tags: Array.isArray(t.tags) ? t.tags.map((tag: any) => str(tag?.name ?? tag)).filter(Boolean) : [],
            popularity: Number(t.downloads) || Number(t.likes) || 0
        }));
}

export function fetchThemes(_: IpcMainInvokeEvent, source: ThemeSource) {
    return source === "vencord" ? fetchVencordThemes() : fetchBetterDiscordThemes();
}

function themePath(fileName: string) {
    if (!/^(vencord|betterdiscord)-[\w-]+\.theme\.css$/.test(fileName)) throw new Error("Invalid theme file name");
    const path = ensureSafePath(THEMES_DIR, fileName);
    if (!path) throw new Error("Invalid theme file name");
    return path;
}

export async function installTheme(_: IpcMainInvokeEvent, source: ThemeSource, id: string, fileName: string) {
    const path = themePath(fileName);
    const url = source === "vencord"
        ? `${VENCORD_API}/download/${encodeURIComponent(id)}`
        : `${BD_SITE}/gh-redirect?id=${encodeURIComponent(id)}`;

    const css = await (await get(url)).text();
    if (/^\s*<(!doctype|html)/i.test(css)) throw new Error("The theme store sent a web page instead of a theme");

    await writeFile(path, css);
}

export async function uninstallTheme(_: IpcMainInvokeEvent, fileName: string) {
    await rm(themePath(fileName), { force: true });
}
