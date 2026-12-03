/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./titleBarButtons.css";

import { titleBarSettings } from "@api/TitleBarButtons";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";

export default definePlugin({
    name: "TitleBarButtonsAPI",
    description: "API to add buttons to the title bar in a fixed order",
    authors: [Devs.DG],
    required: true,
    settings: titleBarSettings,

    patches: [
        {
            // The title bar area with Discord's Inbox and Help buttons. Inserting into the children array
            // keeps it working alongside VencordToolbox.
            find: '?"BACK_FORWARD_NAVIGATION":',
            replacement: {
                match: /(trailing:.{0,120}?\{children:\[)/,
                replace: "$1Vencord.Api.TitleBarButtons.renderTitleBarButtons(),"
            }
        }
    ]
});
