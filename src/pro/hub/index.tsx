/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { isPluginEnabled, isPluginRequired } from "@api/PluginManager";
import { Settings, useSettings } from "@api/Settings";
import { downloadSettingsBackup, uploadSettingsBackup } from "@api/SettingsSync/offline";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { SettingsTab, wrapTab } from "@components/settings/tabs/BaseTab";
import { PluginCard } from "@components/settings/tabs/plugins/PluginCard";
import { DexcordLogo } from "@pro/logo";
import { copyWithToast } from "@utils/discord";
import { Margins } from "@utils/margins";
import { checkForUpdates, isOutdated } from "@utils/updater";
import { moment, SettingsRouter, TabBar, useState } from "@webpack/common";

import gitHash from "~git-hash";
import Plugins from "~plugins";
import changelog from "~procord-changelog";

import { PerformanceTab, PrivacyTab } from "./data";
import { HealthTab, MyPluginsTab, PROCORD_PLUGINS, ProfilesTab, ShortcutsTab } from "./plugins";
import { cl, RestartCard } from "./shared";

const TABS = ["Home", "My Plugins", "Profiles", "Shortcuts", "Performance", "Privacy", "Language", "Backup", "Health", "Report a Problem"] as const;
type Tab = typeof TABS[number];

const openSettings = (key: string) => SettingsRouter.openUserSettings(`${key}_panel`);

function HomeTab({ go }: { go(tab: Tab): void; }) {
    const [checking, setChecking] = useState(false);
    const [outdated, setOutdated] = useState(isOutdated);
    const thisBuild = changelog.find(e => e.hash === gitHash);
    const pluginsOn = Object.values(Plugins).filter(p => isPluginEnabled(p.name) && !isPluginRequired(p.name)).length;
    const proOn = PROCORD_PLUGINS.filter(n => Plugins[n] && !Plugins[n].hidden && isPluginEnabled(n)).length;
    const themesOn = Settings.enabledThemes.length + Settings.themeLinks.length;

    return (
        <>
            <div className={cl("hero")}>
                <DexcordLogo width={126} height={72} />
                <div>
                    <Heading tag="h2">Dexcord</Heading>
                    <Paragraph className={cl("muted")}>
                        Version {gitHash.slice(0, 7)}{thisBuild ? ` · ${moment(thisBuild.at).format("D MMMM YYYY, HH:mm")}` : ""}
                    </Paragraph>
                </div>
            </div>

            <Card variant={outdated ? "warning" : undefined} className={cl("row")}>
                <div className={cl("row-text")}>
                    <div className={cl("row-title")}>{outdated ? "A new version of Dexcord is ready" : "Dexcord is up to date"}</div>
                    <div className={cl("muted")}>{thisBuild ? `Latest change: ${thisBuild.title}` : "Updates install from the Updater page."}</div>
                </div>
                <Button size="small" variant="secondary" disabled={checking} onClick={async () => {
                    setChecking(true);
                    try { setOutdated(await checkForUpdates()); } finally { setChecking(false); }
                }}>
                    {checking ? "Checking..." : "Check now"}
                </Button>
                <Button size="small" onClick={() => openSettings("equicord_updater")}>Open Updater</Button>
            </Card>

            <div className={cl("stats")}>
                <Card className={cl("stat")}><div className={cl("stat-value")}>{pluginsOn}</div><div className={cl("muted")}>Plugins on</div></Card>
                <Card className={cl("stat")}><div className={cl("stat-value")}>{proOn}</div><div className={cl("muted")}>Dexcord plugins on</div></Card>
                <Card className={cl("stat")}><div className={cl("stat-value")}>{themesOn}</div><div className={cl("muted")}>Themes on</div></Card>
                <Card className={cl("stat")}><div className={cl("stat-value")}>{changelog.length}</div><div className={cl("muted")}>Dexcord updates</div></Card>
            </div>

            <Heading tag="h5" className={Margins.top16}>Shortcuts</Heading>
            <div className={cl("buttons")}>
                <Button variant="secondary" onClick={() => go("My Plugins")}>My Dexcord plugins</Button>
                <Button variant="secondary" onClick={() => openSettings("equicord_plugins")}>All plugins</Button>
                <Button variant="secondary" onClick={() => openSettings("equicord_themes")}>Themes</Button>
                <Button variant="secondary" onClick={() => openSettings("procord_updates")}>What's new</Button>
                <Button variant="secondary" onClick={() => go("Performance")}>Speed up Discord</Button>
                <Button variant="secondary" onClick={() => go("Report a Problem")}>Report a problem</Button>
            </div>
        </>
    );
}

function LanguageTab() {
    const { proLanguage } = useSettings(["proLanguage"]);
    const [restart, setRestart] = useState(false);
    const arabicUi = Plugins.ArabicUI;

    return (
        <>
            <Heading tag="h5">Plugin settings language</Heading>
            <Paragraph className={Margins.bottom8}>Plugin names, descriptions and settings in Dexcord's settings pages.</Paragraph>
            <div className={cl("buttons")}>
                <Button variant={proLanguage === "ar" ? "primary" : "secondary"} onClick={() => Settings.proLanguage = "ar"}>عربي</Button>
                <Button variant={proLanguage === "ar" ? "secondary" : "primary"} onClick={() => Settings.proLanguage = "en"}>English</Button>
            </div>

            {arabicUi && (
                <>
                    <Heading tag="h5" className={Margins.top20}>Discord in Arabic</Heading>
                    <Paragraph className={Margins.bottom8}>ArabicUI translates Discord's own menus and buttons. It needs a restart after you turn it on.</Paragraph>
                    <RestartCard needed={restart} />
                    <div className={cl("grid")}>
                        <PluginCard plugin={arabicUi} onRestartNeeded={() => setRestart(true)} />
                    </div>
                </>
            )}
        </>
    );
}

function BackupTab() {
    return (
        <>
            <Paragraph className={Margins.bottom16}>
                Save all your Dexcord settings, enabled plugins, themes and plugin data to one file, and load it on another computer.
            </Paragraph>
            <Card className={cl("row")}>
                <div className={cl("row-text")}>
                    <div className={cl("row-title")}>Save everything to a file</div>
                    <div className={cl("muted")}>Settings, plugins, Quick CSS and saved plugin data.</div>
                </div>
                <Button size="small" onClick={() => downloadSettingsBackup("all")}>Save backup</Button>
            </Card>
            <Card className={cl("row")}>
                <div className={cl("row-text")}>
                    <div className={cl("row-title")}>Load a backup file</div>
                    <div className={cl("muted")}>Replaces your current settings with the ones in the file.</div>
                </div>
                <Button size="small" variant="secondary" onClick={() => uploadSettingsBackup("all")}>Load backup</Button>
            </Card>
            <Button variant="link" className={Margins.top8} onClick={() => openSettings("equicord_backup_restore")}>More backup options</Button>
        </>
    );
}

function debugInfo() {
    const plugins = Object.values(Plugins)
        .filter(p => isPluginEnabled(p.name) && !isPluginRequired(p.name) && !p.hidden)
        .map(p => p.name)
        .sort();
    return [
        `Dexcord: ${gitHash.slice(0, 7)}`,
        `Discord: ${window.GLOBAL_ENV?.RELEASE_CHANNEL ?? "unknown"} build ${window.GLOBAL_ENV?.BUILD_NUMBER ?? "unknown"}`,
        `Platform: ${navigator.platform}`,
        `Plugins on (${plugins.length}): ${plugins.join(", ")}`
    ].join("\n");
}

function ReportTab() {
    const [what, setWhat] = useState("");
    const info = debugInfo();

    function report() {
        const body = `**What happened**\n${what || "(describe the problem)"}\n\n**Info**\n\`\`\`\n${info}\n\`\`\``.slice(0, 6000);
        VencordNative.native.openExternal(`https://github.com/DG-925/Dexcord/issues/new?title=${encodeURIComponent("Problem: " + (what.split("\n")[0].slice(0, 80) || "describe it here"))}&body=${encodeURIComponent(body)}`);
    }

    return (
        <>
            <Paragraph className={Margins.bottom8}>Something broken? Describe it, and Dexcord adds your version and plugin list for you.</Paragraph>
            <textarea className={cl("textarea")} rows={4} placeholder="What happened, and what were you doing?" value={what} onChange={e => setWhat(e.currentTarget.value)} />
            <div className={cl("buttons")}>
                <Button onClick={report}>Report on GitHub</Button>
                <Button variant="secondary" onClick={() => copyWithToast(info, "Copied your Dexcord info")}>Copy my info</Button>
            </div>
            <Heading tag="h5" className={Margins.top20}>What gets sent</Heading>
            <pre className={cl("pre")}>{info}</pre>
        </>
    );
}

function DexcordHome() {
    const [tab, setTab] = useState<Tab>("Home");

    return (
        <SettingsTab>
            <TabBar type="top" look="brand" className="vc-settings-tab-bar" selectedItem={tab} onItemSelect={setTab}>
                {TABS.map(t => <TabBar.Item key={t} id={t} className="vc-settings-tab-bar-item">{t}</TabBar.Item>)}
            </TabBar>
            <div className={cl("body")}>
                {tab === "Home" && <HomeTab go={setTab} />}
                {tab === "My Plugins" && <MyPluginsTab />}
                {tab === "Profiles" && <ProfilesTab />}
                {tab === "Shortcuts" && <ShortcutsTab />}
                {tab === "Performance" && <PerformanceTab />}
                {tab === "Privacy" && <PrivacyTab />}
                {tab === "Language" && <LanguageTab />}
                {tab === "Backup" && <BackupTab />}
                {tab === "Health" && <HealthTab />}
                {tab === "Report a Problem" && <ReportTab />}
            </div>
        </SettingsTab>
    );
}

export default wrapTab(DexcordHome, "Dexcord Home");
