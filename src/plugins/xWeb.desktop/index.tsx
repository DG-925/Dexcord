/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { logoutSetting, renderWebAppButton } from "@pro/webApps/ui";
import { Devs } from "@utils/constants";
import definePlugin, { PluginNative } from "@utils/types";

const Native = VencordNative.pluginHelpers.X as PluginNative<typeof import("./native")>;

const settings = definePluginSettings({
    logout: logoutSetting("X", Native)
});

function Icon() {
    return (
        <svg viewBox="0 0 24 24" width={20} height={20}>
            <path fill="currentColor" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
        </svg>
    );
}

export default definePlugin({
    name: "X",
    description: "Adds an X (Twitter) button to the title bar that opens X in a popup window. Your login is saved",
    authors: [Devs.DG],
    tags: ["Utility", "Chat"],
    settings,

    patches: [
        {
            // Same title bar area as the Inbox / Help buttons, like AntiLag
            find: '?"BACK_FORWARD_NAVIGATION":',
            replacement: {
                match: /(trailing:.{0,120}?\{children:\[)/,
                replace: "$1$self.renderButton(),"
            }
        }
    ],

    renderButton() {
        return renderWebAppButton("X", Native, Icon);
    },

    stop() {
        Native.dispose();
    }
});
