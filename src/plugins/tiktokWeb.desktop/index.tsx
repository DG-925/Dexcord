/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { logoutSetting, renderWebAppButton } from "@pro/webApps/ui";
import { Devs } from "@utils/constants";
import definePlugin, { PluginNative } from "@utils/types";

const Native = VencordNative.pluginHelpers.TikTok as PluginNative<typeof import("./native")>;

const settings = definePluginSettings({
    logout: logoutSetting("TikTok", Native)
});

function Icon() {
    return (
        <svg viewBox="0 0 24 24" width={20} height={20}>
            <path fill="currentColor" d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1-2.59-2.6 2.6 2.6 0 0 1 3.4-2.47V9.67a5.73 5.73 0 0 0-.81-.06 5.7 5.7 0 0 0-5.7 5.7A5.7 5.7 0 0 0 9.86 21a5.7 5.7 0 0 0 5.7-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.26-1.48Z" />
        </svg>
    );
}

export default definePlugin({
    name: "TikTok",
    description: "Adds a TikTok button to the title bar that opens TikTok in a popup window. Your login is saved",
    authors: [Devs.DG],
    tags: ["Utility", "Media"],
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
        return renderWebAppButton("TikTok", Native, Icon);
    },

    stop() {
        Native.dispose();
    }
});
