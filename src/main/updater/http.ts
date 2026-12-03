/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { fetchBuffer, fetchJson } from "@main/utils/http";
import { VENCORD_USER_AGENT } from "@shared/vencordUserAgent";
import { writeFile } from "fs/promises";
import { join } from "path";

import gitHash from "~git-hash";
import gitRemote from "~git-remote";

import { Updater } from ".";
import { VENCORD_FILES } from "./common";

const API_BASE = `https://api.github.com/repos/${gitRemote}`;
let PendingUpdates = [] as [string, string][];

async function githubGet<T = any>(endpoint: string) {
    return fetchJson<T>(API_BASE + endpoint, {
        headers: {
            Accept: "application/vnd.github+json",
            // "All API requests MUST include a valid User-Agent header.
            // Requests with no User-Agent header will be rejected."
            "User-Agent": VENCORD_USER_AGENT
        }
    });
}

// GitHub allows 60 requests an hour without logging in, so the release is read once and reused for a few minutes
let releaseCache: { at: number; data: any; } | null = null;

async function getRelease() {
    if (!releaseCache || Date.now() - releaseCache.at > 5 * 60_000)
        releaseCache = { at: Date.now(), data: await githubGet("/releases/tags/devbuild") };
    return releaseCache.data;
}

const latestHash = (release: any): string => release.name.slice(release.name.lastIndexOf(" ") + 1);

async function listUpdates() {
    const release = await getRelease();
    const hash = latestHash(release);
    if (hash === gitHash) return [];

    // The commit list is only for showing what changed. If GitHub refuses it, still report the update
    try {
        const data = await githubGet(`/compare/${gitHash}...${hash}`);
        if (data.commits?.length) {
            return data.commits.map((c: any) => ({
                hash: c.sha,
                author: c.author?.login ?? c.commit?.author?.name ?? "Unknown Author",
                message: c.commit.message.split("\n")[0]
            }));
        }
    } catch (e) {
        console.warn("[Dexcord] Couldn't load the list of changes for this update", e);
    }

    return [{ hash, author: "Dexcord", message: "A new Dexcord build is available" }];
}

async function fetchUpdate() {
    const release = await getRelease();
    if (latestHash(release) === gitHash) return false;

    PendingUpdates = release.assets
        .filter(({ name }) => VENCORD_FILES.some(s => name.startsWith(s)))
        .map(({ name, browser_download_url }) => [name, browser_download_url] as [string, string]);

    return true;
}

// Dexcord installs separate files (patcher.js, preload.js, renderer.js, renderer.css) next to each other
async function applyUpdate() {
    const fileContents = await Promise.all(PendingUpdates.map(async ([name, url]) => {
        const contents = await fetchBuffer(url);
        return [join(__dirname, name), contents] as const;
    }));

    await Promise.all(fileContents.map(([filename, contents]) => writeFile(filename, contents)));

    PendingUpdates = [];
    return true;
}

const HttpUpdater: Updater = {
    getRepo: async () => `https://github.com/${gitRemote}`,
    listUpdates,
    fetchUpdate,
    applyUpdate
};

export default HttpUpdater;
