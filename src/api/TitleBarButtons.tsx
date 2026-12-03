/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { Logger } from "@utils/Logger";
import { useEffect, useState } from "@webpack/common";
import type { ComponentType } from "react";

const logger = new Logger("TitleBarButtonsAPI");

interface TitleBarButton {
    Component: ComponentType;
    order: number;
}

const buttons = new Map<string, TitleBarButton>();
const listeners = new Set<() => void>();

/** Positions used by ProCord's own buttons, left to right. Lower numbers sit further left */
export const TitleBarOrder = {
    Weather: 10,
    WhatsApp: 20,
    Instagram: 21,
    TikTok: 22,
    X: 23,
    DiscordStatus: 24,
    RecentProfiles: 25,
    AntiLag: 30
} as const;

/**
 * Adds a button to the title bar, next to Discord's Inbox and Help buttons.
 * Buttons are shown in `order`, so they keep the same place no matter which plugin loads first.
 */
export function addTitleBarButton(id: string, Component: ComponentType, order = 50) {
    buttons.set(id, { Component, order });
    listeners.forEach(l => l());
}

export function removeTitleBarButton(id: string) {
    buttons.delete(id);
    listeners.forEach(l => l());
}

function TitleBarButtons() {
    const [, setN] = useState(0);

    useEffect(() => {
        const listener = () => setN(n => n + 1);
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    }, []);

    return [...buttons]
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([id, { Component }]) => (
            <ErrorBoundary noop key={id} onError={e => logger.error(`Failed to render title bar button: ${id}`, e.error)}>
                <Component />
            </ErrorBoundary>
        ));
}

/** @internal Injected by the TitleBarButtonsAPI patch */
export function renderTitleBarButtons() {
    return <TitleBarButtons key="vc-titlebar-buttons" />;
}
