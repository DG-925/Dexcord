/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { showToast, useState } from "@webpack/common";

const Native = VencordNative.pluginHelpers.WhatsApp as PluginNative<typeof import("./native")>;
const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

const settings = definePluginSettings({
    mode: {
        type: OptionType.SELECT,
        description: "How WhatsApp opens when you click the button",
        options: [
            { label: "Side panel on the right of Discord", value: "panel", default: true },
            { label: "Separate popup window", value: "popup" }
        ]
    },
    panelWidth: {
        type: OptionType.SLIDER,
        description: "Width of the side panel",
        markers: [320, 420, 520, 620, 720, 820],
        default: 420,
        stickToMarkers: false,
        onChange: (width: number) => Native.setPanelWidth(width)
    },
    logout: {
        type: OptionType.COMPONENT,
        component: () => (
            <div>
                <Paragraph style={{ marginBottom: 8 }}>
                    Your WhatsApp login is saved on this computer. Log out here to remove it.
                </Paragraph>
                <Button
                    variant="dangerPrimary"
                    size="small"
                    onClick={async () => {
                        await Native.logout();
                        showToast({ text: "Logged out of WhatsApp" });
                    }}
                >
                    Log out of WhatsApp
                </Button>
            </div>
        )
    }
});

function WhatsAppIcon() {
    return (
        <svg viewBox="0 0 24 24" width={20} height={20}>
            <path
                fill="currentColor"
                d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5.1 5.24-1.37A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.1.82.83-3.03-.2-.31a8.2 8.2 0 1 1 6.95 3.85Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.09-.39-.13-.56.12-.16.25-.64.8-.78.97-.15.16-.29.18-.54.06a6.7 6.7 0 0 1-1.97-1.22 7.4 7.4 0 0 1-1.37-1.7c-.14-.25 0-.38.11-.5l.37-.44c.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.42h-.48a.92.92 0 0 0-.66.31 2.8 2.8 0 0 0-.87 2.07c0 1.22.89 2.4 1.01 2.57.13.16 1.75 2.67 4.24 3.75.6.25 1.06.4 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.07.15-1.18-.06-.1-.23-.17-.48-.29Z"
            />
        </svg>
    );
}

function WhatsAppButton() {
    const [open, setOpen] = useState(false);
    return (
        <HeaderBarIcon
            className="vc-whatsapp-btn"
            onClick={async () => setOpen(await Native.toggle(settings.store.mode as "panel" | "popup", settings.store.panelWidth))}
            tooltip={open ? "Hide WhatsApp" : "WhatsApp"}
            icon={WhatsAppIcon}
            selected={open}
        />
    );
}

export default definePlugin({
    name: "WhatsApp",
    description: "Adds a WhatsApp button to the title bar that opens WhatsApp Web in a side panel or popup window. Your login is saved",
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
        return (
            <ErrorBoundary key="vc-whatsapp" noop>
                <WhatsAppButton />
            </ErrorBoundary>
        );
    },

    stop() {
        Native.dispose();
    }
});
