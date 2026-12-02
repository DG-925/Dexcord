/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { isPluginEnabled, stopPlugin } from "@api/PluginManager";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { doClearCache, doFreeRam, fmtMB, Native as AntiLagNative } from "@plugins/antiLag/features";
import { sleepInactive, stats as sleepStats } from "@plugins/serverSleep";
import { Margins } from "@utils/margins";
import { showToast, useEffect, useState } from "@webpack/common";

import Plugins from "~plugins";

import { cl, RestartCard } from "./shared";

export function PerformanceTab() {
    const [ram, setRam] = useState<number | null>(null);
    const [, setN] = useState(0);
    const refresh = () => setN(n => n + 1);

    useEffect(() => {
        const read = () => AntiLagNative?.getStats().then(s => setRam(s.ramMB));
        read();
        const id = setInterval(read, 3000);
        return () => clearInterval(id);
    }, []);

    const enabled = Object.values(Plugins).filter(p => isPluginEnabled(p.name)).length;

    return (
        <>
            <div className={cl("stats")}>
                <Card className={cl("stat")}>
                    <div className={cl("stat-value")}>{ram == null ? "…" : fmtMB(ram)}</div>
                    <div className={cl("muted")}>Discord's memory use</div>
                </Card>
                <Card className={cl("stat")}>
                    <div className={cl("stat-value")}>{enabled}</div>
                    <div className={cl("muted")}>Plugins on</div>
                </Card>
                <Card className={cl("stat")}>
                    <div className={cl("stat-value")}>{sleepStats.messages.toLocaleString()}</div>
                    <div className={cl("muted")}>Messages ServerSleep freed this session</div>
                </Card>
            </div>

            <Heading tag="h5" className={Margins.top16}>Speed it up</Heading>
            <Card className={cl("row")}>
                <div className={cl("row-text")}>
                    <div className={cl("row-title")}>Free RAM</div>
                    <div className={cl("muted")}>Asks Windows to give back memory Discord isn't using. From AntiLag.</div>
                </div>
                <Button size="small" disabled={!AntiLagNative} onClick={() => doFreeRam()}>Free RAM</Button>
            </Card>
            <Card className={cl("row")}>
                <div className={cl("row-text")}>
                    <div className={cl("row-title")}>Clear cache</div>
                    <div className={cl("muted")}>Deletes Discord's saved images and files. They download again when needed. From AntiLag.</div>
                </div>
                <Button size="small" disabled={!AntiLagNative} onClick={() => doClearCache(false)}>Clear cache</Button>
            </Card>
            <Card className={cl("row")}>
                <div className={cl("row-text")}>
                    <div className={cl("row-title")}>Put other servers to sleep</div>
                    <div className={cl("muted")}>Unloads messages from every server except the one you're in. From ServerSleep.</div>
                </div>
                <Button size="small" onClick={() => {
                    const r = sleepInactive(0);
                    showToast({ text: r.channels ? `Freed ${r.messages.toLocaleString()} messages from ${r.channels} channels` : "Nothing to put to sleep right now" });
                    refresh();
                }}>
                    Sleep now
                </Button>
            </Card>
        </>
    );
}

// What ProCord's own plugins save on this computer
const STORED = [
    { plugin: "LastSeen", key: "LastSeen_v1", what: "When your friends were last online" },
    { plugin: "NameHistory", key: "NameHistory_v1", what: "Your friends' old names" },
    { plugin: "RecentProfiles", key: "RecentProfiles_v1", what: "Profiles you opened" },
    { plugin: "WhoDidIt", key: "WhoDidIt_v1", what: "Who muted, moved or disconnected you" },
    { plugin: "BioSwitcher", key: "BioSwitcher_v1", what: "Your saved bios" },
    { plugin: "VoiceMeeter", key: "VoiceMeeter_presets", what: "Your mixer presets" }
];

const APPS = ["WhatsApp", "Instagram", "TikTok", "X"];

const countOf = (v: unknown) => Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0;

export function PrivacyTab() {
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [restart, setRestart] = useState(false);

    const load = () => Promise.all(STORED.map(async s => [s.key, countOf(await DataStore.get(s.key))] as const))
        .then(entries => setCounts(Object.fromEntries(entries)));
    useEffect(() => { load(); }, []);

    async function remove(plugin: string, key: string) {
        // Stop the plugin first so it can't save its copy again, then restart to start fresh
        const p = Plugins[plugin];
        if (p?.started) stopPlugin(p);
        await DataStore.del(key);
        setRestart(true);
        load();
        showToast({ text: "Deleted" });
    }

    async function logout(app: string) {
        await (VencordNative.pluginHelpers[app] as { logout(): Promise<void>; } | undefined)?.logout();
        showToast({ text: `Logged out of ${app}` });
    }

    return (
        <>
            <Paragraph className={Margins.bottom16}>
                Everything ProCord keeps on this computer. Nothing here is uploaded anywhere.
            </Paragraph>
            <RestartCard needed={restart} />
            {STORED.map(s => (
                <Card key={s.key} className={cl("row")}>
                    <div className={cl("row-text")}>
                        <div className={cl("row-title")}>{s.what}</div>
                        <div className={cl("muted")}>{s.plugin} · {counts[s.key] ?? 0} saved</div>
                    </div>
                    <Button size="small" variant="dangerSecondary" disabled={!counts[s.key]} onClick={() => remove(s.plugin, s.key)}>Delete</Button>
                </Card>
            ))}

            {IS_DISCORD_DESKTOP && <Heading tag="h5" className={Margins.top16}>App logins</Heading>}
            {IS_DISCORD_DESKTOP && APPS.map(app => (
                <Card key={app} className={cl("row")}>
                    <div className={cl("row-text")}>
                        <div className={cl("row-title")}>{app}</div>
                        <div className={cl("muted")}>Your saved {app} login</div>
                    </div>
                    <Button size="small" variant="dangerSecondary" onClick={() => logout(app)}>Log out</Button>
                </Card>
            ))}
        </>
    );
}
