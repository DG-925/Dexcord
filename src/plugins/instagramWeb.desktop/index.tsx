/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { logoutSetting, renderWebAppButton } from "@pro/webApps/ui";
import { Devs } from "@utils/constants";
import definePlugin, { PluginNative } from "@utils/types";

const Native = VencordNative.pluginHelpers.Instagram as PluginNative<typeof import("./native")>;

const settings = definePluginSettings({
    logout: logoutSetting("Instagram", Native)
});

function Icon() {
    return (
        <svg viewBox="0 0 24 24" width={20} height={20}>
            <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth={2} />
            <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth={2} />
            <circle cx="17.5" cy="6.5" r="1.3" fill="currentColor" />
        </svg>
    );
}

export default definePlugin({
    name: "Instagram",
    description: "Adds an Instagram button to the title bar that opens Instagram in a popup window. Your login is saved",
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
        return renderWebAppButton("Instagram", Native, Icon);
    },

    stop() {
        Native.dispose();
    }
});
