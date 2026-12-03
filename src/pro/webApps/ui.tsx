/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Shared title bar button and logout setting for the WhatsApp, Instagram, TikTok and X popup plugins

import type { TitleBarMenuItem } from "@api/TitleBarButtons";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { OptionType } from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { showToast, useEffect, useState } from "@webpack/common";
import type { ComponentType } from "react";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

export interface WebAppNative {
    toggle(): Promise<boolean>;
    isOpen(): Promise<boolean>;
    logout(): Promise<void>;
}

function WebAppButton({ name, native, Icon }: { name: string; native: WebAppNative; Icon: ComponentType; }) {
    const [open, setOpen] = useState(false);

    // Keeps the button in sync when the window is closed with its own X button
    useEffect(() => {
        const id = setInterval(async () => setOpen(await native.isOpen()), 1000);
        return () => clearInterval(id);
    }, []);

    return (
        <HeaderBarIcon
            className="vc-webapp-btn"
            onClick={async () => setOpen(await native.toggle())}
            tooltip={open ? `Close ${name}` : name}
            icon={Icon}
            selected={open}
        />
    );
}

export const webAppMenu = (name: string, native: WebAppNative, icon: ComponentType): TitleBarMenuItem => ({ label: name, group: "Apps", icon, action: () => native.toggle() });

export function renderWebAppButton(name: string, native: WebAppNative, Icon: ComponentType) {
    return (
        <ErrorBoundary key={`vc-webapp-${name}`} noop>
            <WebAppButton name={name} native={native} Icon={Icon} />
        </ErrorBoundary>
    );
}

export function logoutSetting(name: string, native: WebAppNative) {
    return {
        type: OptionType.COMPONENT as const,
        component: () => (
            <div>
                <Paragraph style={{ marginBottom: 8 }}>
                    Your {name} login is saved on this computer. Log out here to remove it.
                </Paragraph>
                <Button
                    variant="dangerPrimary"
                    size="small"
                    onClick={async () => {
                        await native.logout();
                        showToast({ text: `Logged out of ${name}` });
                    }}
                >
                    Log out of {name}
                </Button>
            </div>
        )
    };
}
