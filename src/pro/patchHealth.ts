/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Patches that didn't apply this session, so ProCord Home can show which plugins may be broken
export const brokenPatches = new Map<string, Set<string>>();

export function recordBrokenPatch(plugin: string, match: string) {
    let set = brokenPatches.get(plugin);
    if (!set) brokenPatches.set(plugin, set = new Set());
    set.add(match);
}
