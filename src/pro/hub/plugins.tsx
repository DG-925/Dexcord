/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { isPluginEnabled, isPluginRequired, pluginRequiresRestart, startDependenciesRecursive, startPlugin, stopPlugin } from "@api/PluginManager";
import { Settings } from "@api/Settings";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { PluginCard } from "@components/settings/tabs/plugins/PluginCard";
import { openPluginModal } from "@components/settings/tabs/plugins/PluginModal";
import { brokenPatches } from "@pro/patchHealth";
import { Margins } from "@utils/margins";
import { showToast, TextInput, useEffect, useState } from "@webpack/common";

import Plugins from "~plugins";

import { cl, RestartCard } from "./shared";

// Dexcord's own plugins and the ones it brought in, shown together on My Dexcord Plugins
export const PROCORD_PLUGINS = [
    "AntiLag", "VoiceMeeter", "ThemeLibrary", "WhatsApp", "Instagram", "TikTok", "X",
    "LastSeen", "ServerSleep", "ScreenshotBlur", "PanicButton", "FakeDeafen", "FriendsSorter",
    "BusyWhenStreaming", "WeatherWidget", "BioSwitcher", "NameHistory", "DataSaver",
    "RecentProfiles", "WhoDidIt", "ScrollVolume", "DiscordStatus", "DexcordHomeIcon",
    "PasscodeLock", "SmoothType", "ArabicUI", "BetterNotesBox", "FollowUser"
];

function useRestart() {
    const [needed, setNeeded] = useState(false);
    return { needed, onRestartNeeded: () => setNeeded(true) };
}

export function MyPluginsTab() {
    const { needed, onRestartNeeded } = useRestart();
    const list = PROCORD_PLUGINS.map(name => Plugins[name]).filter(p => p && !p.hidden);

    return (
        <>
            <Paragraph className={Margins.bottom16}>
                Dexcord's own plugins in one place. {list.filter(p => isPluginEnabled(p.name)).length} of {list.length} are on.
            </Paragraph>
            <RestartCard needed={needed} />
            <div className={cl("grid")}>
                {list.map(p => <PluginCard key={p.name} plugin={p} onRestartNeeded={onRestartNeeded} />)}
            </div>
        </>
    );
}

// Plugins a profile can switch: everything you'd normally toggle yourself
const switchable = () => Object.values(Plugins).filter(p =>
    !p.hidden && !isPluginRequired(p.name) && !(p.name.endsWith("API") && !p.settings)
);

const PROFILES_KEY = "ProCordHub_profiles";

export function ProfilesTab() {
    const [profiles, setProfiles] = useState<Record<string, string[]>>({});
    const [name, setName] = useState("");
    const [restart, setRestart] = useState(false);

    useEffect(() => { DataStore.get<Record<string, string[]>>(PROFILES_KEY).then(p => setProfiles(p ?? {})); }, []);

    async function save(next: Record<string, string[]>) {
        setProfiles(next);
        await DataStore.set(PROFILES_KEY, next);
    }

    function saveCurrent() {
        const n = name.trim();
        if (!n) return;
        save({ ...profiles, [n]: switchable().filter(p => isPluginEnabled(p.name)).map(p => p.name) });
        setName("");
        showToast({ text: `Saved "${n}"` });
    }

    function apply(n: string) {
        const wanted = new Set(profiles[n]);
        let needsRestart = false;
        for (const p of switchable()) {
            const want = wanted.has(p.name);
            if (isPluginEnabled(p.name) === want) continue;
            if (want && startDependenciesRecursive(p).restartNeeded || pluginRequiresRestart(p)) needsRestart = true;
            else if (want) startPlugin(p);
            else if (p.started) stopPlugin(p);
            Settings.plugins[p.name].enabled = want;
        }
        setRestart(needsRestart);
        showToast({ text: needsRestart ? `Switched to "${n}". Restart to finish.` : `Switched to "${n}"` });
    }

    const names = Object.keys(profiles).sort();

    return (
        <>
            <Paragraph className={Margins.bottom16}>
                Save the plugins you have on as a profile, like Gaming or Study, and switch between them in one click.
            </Paragraph>
            <RestartCard needed={restart} />
            {names.length === 0 && <Paragraph className={Margins.bottom16}>No profiles yet.</Paragraph>}
            {names.map(n => (
                <Card key={n} className={cl("row")}>
                    <div className={cl("row-text")}>
                        <div className={cl("row-title")}>{n}</div>
                        <div className={cl("muted")}>{profiles[n].length} plugins on</div>
                    </div>
                    <Button size="small" onClick={() => apply(n)}>Switch</Button>
                    <Button size="small" variant="secondary" onClick={() => save(Object.fromEntries(Object.entries(profiles).filter(([k]) => k !== n)))}>Delete</Button>
                </Card>
            ))}
            <div className={cl("inline")}>
                <TextInput placeholder="Profile name" value={name} onChange={setName} />
                <Button onClick={saveCurrent} disabled={!name.trim()}>Save current plugins</Button>
            </div>
        </>
    );
}

const SHORTCUTS = [
    { plugin: "PanicButton", key: "hotkey", what: "Hide Discord, mute and switch to Friends" },
    { plugin: "ScreenshotBlur", key: "hotkey", what: "Blur names and pictures" },
    { plugin: "FakeDeafen", key: "keybind", what: "Turn Fake Deafen on and off" },
    { plugin: "ScrollVolume", key: "modifier", what: "Key to hold while scrolling over someone in voice" }
];

export function ShortcutsTab() {
    return (
        <>
            <Paragraph className={Margins.bottom16}>Every Dexcord keyboard shortcut. Press Change to set a different one.</Paragraph>
            {SHORTCUTS.filter(s => Plugins[s.plugin] && !Plugins[s.plugin].hidden).map(s => {
                const value = String(Settings.plugins[s.plugin]?.[s.key] ?? (Plugins[s.plugin].settings?.def[s.key] as { default?: unknown; } | undefined)?.default ?? "");
                const on = isPluginEnabled(s.plugin);
                return (
                    <Card key={s.plugin} className={cl("row")}>
                        <kbd className={cl("kbd")}>{value.toUpperCase() || "None"}</kbd>
                        <div className={cl("row-text")}>
                            <div className={cl("row-title")}>{s.what}</div>
                            <div className={cl("muted")}>{s.plugin}{on ? "" : " (turned off)"}</div>
                        </div>
                        <Button size="small" variant="secondary" onClick={() => openPluginModal(Plugins[s.plugin])}>Change</Button>
                    </Card>
                );
            })}
        </>
    );
}

export function HealthTab() {
    const [restart, setRestart] = useState(false);
    const failedToStart = Object.values(Plugins).filter(p => isPluginEnabled(p.name) && !p.started && !p.hidden);
    const broken = [...brokenPatches].filter(([name]) => Plugins[name] && !Plugins[name].hidden);

    function turnOff(name: string) {
        Settings.plugins[name].enabled = false;
        setRestart(true);
    }

    return (
        <>
            <Paragraph className={Margins.bottom16}>
                Plugins that may have stopped working, usually after a Discord update. Turn them off if Discord misbehaves.
            </Paragraph>
            <RestartCard needed={restart} />
            {failedToStart.length === 0 && broken.length === 0 && <Card className={cl("row")}><Paragraph>✅ Everything you have on started normally.</Paragraph></Card>}

            {failedToStart.length > 0 && <Heading tag="h5" className={Margins.top16}>Didn't start</Heading>}
            {failedToStart.map(p => (
                <Card key={p.name} className={cl("row")}>
                    <div className={cl("row-text")}>
                        <div className={cl("row-title")}>{p.name}</div>
                        <div className={cl("muted")}>It's on but didn't start. It may need a restart, or it may be broken.</div>
                    </div>
                    <Button size="small" variant="dangerPrimary" onClick={() => turnOff(p.name)}>Turn off</Button>
                </Card>
            ))}

            {broken.length > 0 && <Heading tag="h5" className={Margins.top16}>Parts that didn't apply</Heading>}
            {broken.map(([name, matches]) => (
                <Card key={name} className={cl("row")}>
                    <div className={cl("row-text")}>
                        <div className={cl("row-title")}>{name}</div>
                        <div className={cl("muted")}>
                            {matches.size} of its changes to Discord didn't apply this time. Some of its features may not work.
                        </div>
                    </div>
                    {isPluginEnabled(name) && !isPluginRequired(name) && <Button size="small" variant="secondary" onClick={() => turnOff(name)}>Turn off</Button>}
                </Card>
            ))}
        </>
    );
}
