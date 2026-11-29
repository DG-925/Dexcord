/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { Native } from "./store";

export const settings = definePluginSettings({
    showInPanel: {
        type: OptionType.BOOLEAN,
        description: "Show your mic meter and the mixer button in the voice panel while you're in a call",
        default: true
    },
    voicemeeter: {
        type: OptionType.BOOLEAN,
        description: "Also connect to Voicemeeter (only if you have it installed). Adds a Voicemeeter tab to the mixer",
        default: false,
        onChange: on => on ? Native?.start() : Native?.stop()
    },
    panelInputs: {
        type: OptionType.STRING,
        description: "Voicemeeter inputs to show in the voice panel, comma-separated (1 = first input, e.g. \"1, 4\")",
        default: "1"
    },
    panelOutputs: {
        type: OptionType.STRING,
        description: "Voicemeeter outputs to show in the voice panel, comma-separated (e.g. \"A1, B1\")",
        default: "A1"
    }
});
