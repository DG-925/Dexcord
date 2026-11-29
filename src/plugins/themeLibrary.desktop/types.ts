/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export type ThemeSource = "vencord" | "betterdiscord";

export interface LibraryTheme {
    source: ThemeSource;
    id: string;
    name: string;
    description: string;
    author: string;
    thumbnail?: string;
    tags: string[];
    popularity: number;
}

export const themeFileName = (theme: LibraryTheme) =>
    `${theme.source}-${theme.id.replace(/[^\w-]/g, "_")}.theme.css`;
