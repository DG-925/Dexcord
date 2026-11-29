/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { PaintbrushIcon } from "@components/Icons";
import SettingsPlugin from "@plugins/_core/settings";
import { Devs } from "@utils/constants";
import { removeFromArray } from "@utils/misc";
import definePlugin from "@utils/types";

import ThemeLibraryTab from "./ThemeLibraryTab";

const KEY = "vencord_pro_theme_library";

export default definePlugin({
    name: "ThemeLibrary",
    description: "Browse themes from the Vencord and BetterDiscord theme stores and install them with one click",
    authors: [Devs.DG],
    tags: ["Appearance", "Customisation"],
    enabledByDefault: true,

    start() {
        SettingsPlugin.customEntries.push({
            key: KEY,
            title: "Theme Library",
            Component: ThemeLibraryTab,
            Icon: PaintbrushIcon
        });
    },

    stop() {
        removeFromArray(SettingsPlugin.customEntries, e => e.key === KEY);
    }
});
