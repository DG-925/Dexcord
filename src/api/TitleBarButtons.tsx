/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import ErrorBoundary from "@components/ErrorBoundary";
import { ProCordLogo } from "@pro/logo";
import { Logger } from "@utils/Logger";
import { OptionType } from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { Menu, Popout, useEffect, useRef, useState } from "@webpack/common";
import type { ComponentType, ReactNode } from "react";

const logger = new Logger("TitleBarButtonsAPI");
const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

export const titleBarSettings = definePluginSettings({
    groupButtons: {
        type: OptionType.BOOLEAN,
        description: "Put ProCord's title bar buttons into one ProCord menu instead of showing each one.",
        default: true
    }
});

/** How a button shows up in the ProCord menu when buttons are grouped */
export interface TitleBarMenuItem {
    label: string;
    group: "Apps" | "Tools";
    icon?: ComponentType;
    action?(): void;
    /** Submenu items. A plain function, since Discord's Menu only accepts its own item elements */
    children?(): ReactNode;
    /** Rendered on the ProCord button, for example a dot when something needs attention */
    Badge?: ComponentType;
}

interface TitleBarButton {
    Component: ComponentType | null;
    order: number;
    menu?: TitleBarMenuItem;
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
    WhoDidIt: 26,
    AntiLag: 30
} as const;

/**
 * Adds a button to the title bar, next to Discord's Inbox and Help buttons.
 * Buttons are shown in `order`, so they keep the same place no matter which plugin loads first.
 * With `menu`, the button moves into the ProCord menu while buttons are grouped.
 * Pass `null` as the component for an entry that only lives in the menu.
 */
export function addTitleBarButton(id: string, Component: ComponentType | null, order = 50, menu?: TitleBarMenuItem) {
    buttons.set(id, { Component, order, menu });
    listeners.forEach(l => l());
}

export function removeTitleBarButton(id: string) {
    buttons.delete(id);
    listeners.forEach(l => l());
}

function ProCordMenu({ items, onClose }: { items: TitleBarMenuItem[]; onClose(): void; }) {
    const { groupButtons } = titleBarSettings.use(["groupButtons"]);
    const groups = (["Apps", "Tools"] as const).map(g => [g, items.filter(i => i.group === g)] as const).filter(([, list]) => list.length);

    return (
        <Menu.Menu navId="vc-procord-menu" onClose={onClose}>
            {groups.map(([group, list]) => (
                <Menu.MenuGroup key={group} label={group}>
                    {list.map(item => (
                        <Menu.MenuItem key={item.label} id={item.label} label={item.label} icon={item.icon} action={item.action}>
                            {item.children?.()}
                        </Menu.MenuItem>
                    ))}
                </Menu.MenuGroup>
            ))}
            <Menu.MenuSeparator />
            <Menu.MenuCheckboxItem
                id="group"
                label="Group into this menu"
                checked={groupButtons}
                action={() => titleBarSettings.store.groupButtons = !groupButtons}
            />
        </Menu.Menu>
    );
}

function ProCordButton({ items }: { items: TitleBarMenuItem[]; }) {
    const ref = useRef(null);
    const [show, setShow] = useState(false);

    return (
        <Popout
            position="bottom"
            align="right"
            animation={Popout.Animation.NONE}
            shouldShow={show}
            onRequestClose={() => setShow(false)}
            targetElementRef={ref}
            renderPopout={() => <ProCordMenu items={items} onClose={() => setShow(false)} />}
        >
            {(_, { isShown }) => (
                <HeaderBarIcon
                    ref={ref}
                    className="vc-procord-menu-btn"
                    onClick={() => setShow(v => !v)}
                    tooltip={isShown ? null : "ProCord"}
                    selected={isShown}
                    icon={() => (
                        <span className="vc-procord-menu-icon">
                            <ProCordLogo width={20} height={20} />
                            {items.map(({ label, Badge }) => Badge && <ErrorBoundary noop key={label}><Badge /></ErrorBoundary>)}
                        </span>
                    )}
                />
            )}
        </Popout>
    );
}

function TitleBarButtons() {
    const [, setN] = useState(0);
    const { groupButtons } = titleBarSettings.use(["groupButtons"]);

    useEffect(() => {
        const listener = () => setN(n => n + 1);
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    }, []);

    const sorted = [...buttons].sort(([, a], [, b]) => a.order - b.order);
    const grouped = groupButtons ? sorted.filter(([, b]) => b.menu) : [];
    const shown = sorted.filter(([, b]) => b.Component && !(groupButtons && b.menu));

    return (
        <>
            {shown.map(([id, { Component }]) => Component && (
                <ErrorBoundary noop key={id} onError={e => logger.error(`Failed to render title bar button: ${id}`, e.error)}>
                    <Component />
                </ErrorBoundary>
            ))}
            {grouped.length > 0 && (
                <ErrorBoundary noop key="vc-procord-menu">
                    <ProCordButton items={grouped.map(([, b]) => b.menu).filter(m => m != null)} />
                </ErrorBoundary>
            )}
        </>
    );
}

/** @internal Injected by the TitleBarButtonsAPI patch */
export function renderTitleBarButtons() {
    return <TitleBarButtons key="vc-titlebar-buttons" />;
}
