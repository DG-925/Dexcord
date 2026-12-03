/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { isPluginEnabled } from "@api/PluginManager";
import ErrorBoundary from "@components/ErrorBoundary";
import { DexcordLogo } from "@pro/logo";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";
import type { ReactNode } from "react";

export default definePlugin({
    name: "DexcordHomeIcon",
    description: "Shows the Dexcord logo instead of the Discord logo on the home button above your servers.",
    authors: [Devs.DG],
    tags: ["Appearance"],
    enabledByDefault: true,
    patchWhenOff: true,

    patches: [
        {
            find: "#{intl::DISCODO_DISABLED}",
            // HomeTyping changes the same icon, so leave it alone while that's on
            predicate: () => !isPluginEnabled("HomeTyping"),
            replacement: {
                match: /(?<=BUTTON_HOME.{0,10}children:)\(0,\i\.jsxs?\)\(\i,\{\}\)/,
                replace: "$self.renderIcon($&)"
            }
        }
    ],

    renderIcon(original: ReactNode) {
        if (!this.started) return original;
        return <ErrorBoundary fallback={() => original}><DexcordLogo width={38} height={38} /></ErrorBoundary>;
    }
});
