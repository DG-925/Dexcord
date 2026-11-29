/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Arabic UI for the Vencord Pro settings. Translations are from BRQCord (GPL-3.0-or-later), keyed by the English text.

import { Settings, useSettings } from "@api/Settings";

import plugins from "./translations/plugins";
import settings1 from "./translations/settings1";
import settings2 from "./translations/settings2";
import settings3 from "./translations/settings3";
import settings4 from "./translations/settings4";
import ui from "./translations/ui";

const ar: Record<string, string> = { ...settings1, ...settings2, ...settings3, ...settings4, ...plugins, ...ui };

export const isArabic = () => Settings.proLanguage === "ar";

/** Translate a piece of English UI text, or return it unchanged when English is selected or no translation exists */
export function t(text: string) {
    return isArabic() ? ar[text] ?? text : text;
}

/** Re-render when the language changes. Returns true when Arabic is selected */
export function useProLanguage() {
    useSettings(["proLanguage"]);
    return isArabic();
}
