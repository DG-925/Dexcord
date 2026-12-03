/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugins } from "@api/PluginManager";
import { openPluginModal } from "@components/settings";
import { findComponentByCodeLazy } from "@webpack";
import { Menu, Popout, useEffect, useRef, useState } from "@webpack/common";

import { openDashboard } from "./dashboard";
import { doClearCache, doFreeRam, fmtMB, getHardwareAcceleration, Native, toggleHardwareAcceleration } from "./features";
import { usePoll, useTick } from "./hooks";
import { getLagSummary, getLatestSample } from "./monitor";
import type { LagStats, ProcessInfo } from "./native";
import { settings } from "./settings";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

const fetchStats = Native ? () => Native!.getStats() : null;
const fetchBreakdown = Native ? () => Native!.getProcessBreakdown() : null;

function Icon({ warn }: { warn: boolean; }) {
    return (
        <svg
            viewBox="0 0 24 24"
            width={20}
            height={20}
            className={`vc-antilag-icon${warn ? " vc-antilag-warn" : ""}`}
        >
            <path fill="currentColor" d="M13.5 2 4 13.5h6.5L9 22l10-12h-6.6L13.5 2Z" />
        </svg>
    );
}

type BoolSetting = { [K in keyof typeof settings.store]: typeof settings.store[K] extends boolean ? K : never }[keyof typeof settings.store];

// Plain function, not a component: Discord's Menu only accepts its own item elements as children
function check(id: string, label: string, setting: BoolSetting) {
    const value = settings.store[setting];
    return (
        <Menu.MenuCheckboxItem
            id={id}
            label={label}
            checked={value}
            action={() => settings.store[setting] = !value}
        />
    );
}

function AntiLagMenu({ onClose }: { onClose(): void; }) {
    const { potatoMode, lagMeter } = settings.use(); // re-render on any setting change
    // refresh fast while the menu is open
    const stats = usePoll<LagStats>(fetchStats, 2000);
    const breakdown = usePoll<ProcessInfo[]>(fetchBreakdown, 2000);
    const [lag, setLag] = useState(getLagSummary);
    const hwAccel = getHardwareAcceleration();

    useEffect(() => {
        const id = setInterval(() => setLag(getLagSummary()), 2000);
        return () => clearInterval(id);
    }, []);

    const statsLabel = !Native
        ? "Stats only available on desktop"
        : stats
            ? `RAM ${fmtMB(stats.ramMB)} · CPU ${Math.round(stats.cpuPercent)}% · Cache ${fmtMB(stats.cacheMB)}`
            : "Loading stats…";

    const startupNote = lag.startupCount ? ` (${lag.startupCount} at startup)` : "";
    const lagLabel = lag.count === 0
        ? "No freezes in the last 5 min 👍"
        : `${lag.count} freeze${lag.count === 1 ? "" : "s"}${startupNote} in 5 min · worst ${Math.round(lag.worstMs)} ms`;

    return (
        <Menu.Menu navId="vc-antilag" onClose={onClose}>
            <Menu.MenuItem id="stats" label={statsLabel} disabled />
            {lagMeter && <Menu.MenuItem id="lag" label={lagLabel} disabled />}
            {Native && (
                <Menu.MenuItem id="breakdown" label="RAM Breakdown">
                    {(breakdown ?? []).map((p, i) => (
                        <Menu.MenuItem
                            key={i}
                            id={`proc-${i}`}
                            label={`${p.label}: ${fmtMB(p.ramMB)} · ${Math.round(p.cpuPercent)}%`}
                            disabled
                        />
                    ))}
                    {!breakdown && <Menu.MenuItem id="proc-loading" label="Loading…" disabled />}
                </Menu.MenuItem>
            )}

            <Menu.MenuSeparator />

            <Menu.MenuItem id="dashboard" label="📊 Open Dashboard (charts)" action={openDashboard} />
            <Menu.MenuItem id="free-ram" label="Free RAM" action={doFreeRam} />
            <Menu.MenuItem id="clear-cache" label="Clear Cache" action={() => doClearCache(false)} />
            <Menu.MenuItem id="deep-clean" label="Deep Clean (cache + GPU shaders)" action={() => doClearCache(true)} />

            <Menu.MenuSeparator />

            <Menu.MenuCheckboxItem
                id="potato"
                label="🥔 Potato Mode (everything on)"
                checked={potatoMode}
                action={() => settings.store.potatoMode = !potatoMode}
            />
            <Menu.MenuItem id="tweaks" label="Tweaks">
                {check("lite-mode", "Lite Mode (no animations / blur)", "liteMode")}
                {check("freeze-media", "Freeze GIFs, Emoji & Stickers", "freezeMedia")}
                {check("no-embeds", "Don't Load Link Previews", "noEmbeds")}
                {check("no-stream-previews", "No Stream Previews", "noStreamPreviews")}
                {check("hide-flair", "Hide Avatar Decorations & Effects", "hideFlair")}
                {check("hide-clutter", "Hide Active Now, Quests & Shop", "hideClutter")}
                {check("auto-hide-members", "Close Member List in Big Servers", "autoHideMembers")}
                {check("throttle", "Slow Down When Minimized", "throttleBackground")}
                {check("block-games", "Stop Game Detection", "blockGameDetection")}
            </Menu.MenuItem>
            <Menu.MenuItem id="auto" label="Automatic">
                {check("auto-reload", "Auto-Reload When RAM Is High & You're Away", "autoReload")}
                {check("clean-startup", "Clear Cache on Startup", "clearCacheOnStartup")}
                {check("lag-meter", "Lag Meter", "lagMeter")}
            </Menu.MenuItem>
            {hwAccel != null && (
                <Menu.MenuCheckboxItem
                    id="hw-accel"
                    label="Hardware Acceleration (restarts)"
                    checked={hwAccel}
                    action={toggleHardwareAcceleration}
                />
            )}

            <Menu.MenuSeparator />

            <Menu.MenuItem id="settings" label="More Settings…" action={() => openPluginModal(plugins.AntiLag)} />
            <Menu.MenuItem
                id="reload"
                label="Reload Discord (frees RAM)"
                color="danger"
                action={() => location.reload()}
            />
        </Menu.Menu>
    );
}

// Submenu inside the ProCord menu. A plain function, since Discord's Menu only accepts its own item elements
export function antiLagMenuItems() {
    const stats = getLatestSample();
    return [
        <Menu.MenuItem key="stats" id="al-stats" label={stats ? `RAM ${fmtMB(stats.ramMB)} · CPU ${Math.round(stats.cpuPercent)}%` : "Loading stats…"} disabled />,
        <Menu.MenuItem key="dashboard" id="al-dashboard" label="📊 Open Dashboard (charts)" action={openDashboard} />,
        <Menu.MenuItem key="free-ram" id="al-free-ram" label="Free RAM" action={doFreeRam} />,
        <Menu.MenuItem key="clear-cache" id="al-clear-cache" label="Clear Cache" action={() => doClearCache(false)} />,
        <Menu.MenuItem key="deep-clean" id="al-deep-clean" label="Deep Clean (cache + GPU shaders)" action={() => doClearCache(true)} />,
        <Menu.MenuCheckboxItem key="potato" id="al-potato" label="🥔 Potato Mode (everything on)" checked={settings.store.potatoMode} action={() => settings.store.potatoMode = !settings.store.potatoMode} />,
        <Menu.MenuItem key="settings" id="al-settings" label="More Settings…" action={() => openPluginModal(plugins.AntiLag)} />
    ];
}

// The dot on the ProCord menu button, only while Discord uses more RAM than the warning limit
export function AntiLagBadge() {
    const { ramWarningMB } = settings.use(["ramWarningMB"]);
    useTick(5000);
    const stats = getLatestSample();
    return ramWarningMB > 0 && stats && stats.ramMB > ramWarningMB ? <span className="vc-procord-menu-badge" style={{ background: "#f0b232" }} /> : null;
}

export function AntiLagButton() {
    const buttonRef = useRef(null);
    const [show, setShow] = useState(false);
    const { ramWarningMB, potatoMode } = settings.use(["ramWarningMB", "potatoMode"]);
    useTick(5000);
    const stats = getLatestSample();

    const warn = ramWarningMB > 0 && !!stats && stats.ramMB > ramWarningMB;
    const tooltip = warn
        ? `AntiLag: Discord is using ${fmtMB(stats!.ramMB)} RAM`
        : potatoMode ? "AntiLag (Potato Mode on)" : "AntiLag";

    return (
        <Popout
            position="bottom"
            align="right"
            animation={Popout.Animation.NONE}
            shouldShow={show}
            onRequestClose={() => setShow(false)}
            targetElementRef={buttonRef}
            renderPopout={() => <AntiLagMenu onClose={() => setShow(false)} />}
        >
            {(_, { isShown }) => (
                <HeaderBarIcon
                    ref={buttonRef}
                    className="vc-antilag-btn"
                    onClick={() => setShow(v => !v)}
                    tooltip={isShown ? null : tooltip}
                    icon={() => <Icon warn={warn} />}
                    selected={isShown}
                />
            )}
        </Popout>
    );
}
