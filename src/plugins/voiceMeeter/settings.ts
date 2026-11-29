/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { Native } from "./store";

export const settings = definePluginSettings({
    voicemeeter: {
        type: OptionType.BOOLEAN,
        description: "Also connect to Voicemeeter (only if you have it installed). Adds a Voicemeeter tab to the mixer",
        default: false,
        onChange: on => on ? Native?.start() : Native?.stop()
    }
});
