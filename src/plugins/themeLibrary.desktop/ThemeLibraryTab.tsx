/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Settings, useSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Margins } from "@components/margins";
import { Paragraph } from "@components/Paragraph";
import { SettingsTab, wrapTab } from "@components/settings/tabs/BaseTab";
import { classNameFactory } from "@utils/css";
import { Logger } from "@utils/Logger";
import type { PluginNative } from "@utils/types";
import { Select, showToast, TextInput, useEffect, useMemo, useState } from "@webpack/common";

import { LibraryTheme, themeFileName,ThemeSource } from "./types";

const Native = VencordNative.pluginHelpers.ThemeLibrary as PluginNative<typeof import("./native")>;
const logger = new Logger("ThemeLibrary");
const cl = classNameFactory("vc-themelib-");

const SOURCES: Record<ThemeSource, string> = {
    vencord: "Vencord",
    betterdiscord: "BetterDiscord"
};

const PAGE_SIZE = 60;

type SourceFilter = ThemeSource | "all" | "installed";
type Sort = "popular" | "name";

function ThemeTile({ theme, installed }: { theme: LibraryTheme; installed: boolean; }) {
    const [busy, setBusy] = useState(false);
    const fileName = themeFileName(theme);

    async function toggle() {
        setBusy(true);
        try {
            if (installed) {
                Settings.enabledThemes = Settings.enabledThemes.filter(f => f !== fileName);
                await Native.uninstallTheme(fileName);
                showToast({ text: `Removed ${theme.name}` });
            } else {
                await Native.installTheme(theme.source, theme.id, fileName);
                Settings.enabledThemes = [...Settings.enabledThemes, fileName];
                showToast({ text: `${theme.name} is on` });
            }
        } catch (e) {
            logger.error("Failed to change theme", theme, e);
            showToast({ text: `Couldn't ${installed ? "remove" : "install"} ${theme.name}. Try again later`, variant: "critical" });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className={cl("tile")}>
            <div className={cl("thumb")}>
                {theme.thumbnail
                    ? <img src={theme.thumbnail} alt="" loading="lazy" onError={e => (e.currentTarget.style.display = "none")} />
                    : <span>{theme.name.slice(0, 1)}</span>}
                <span className={cl("source")}>{SOURCES[theme.source]}</span>
            </div>
            <div className={cl("body")}>
                <Heading tag="h5" className={cl("name")}>{theme.name}</Heading>
                {theme.author && <Paragraph size="sm" className={cl("author")}>by {theme.author}</Paragraph>}
                <Paragraph size="sm" className={cl("desc")}>{theme.description}</Paragraph>
                <Button
                    size="small"
                    variant={installed ? "secondary" : "primary"}
                    disabled={busy}
                    onClick={toggle}
                >
                    {busy ? "Working..." : installed ? "Remove" : "Install"}
                </Button>
            </div>
        </div>
    );
}

function ThemeLibraryTab() {
    const { enabledThemes } = useSettings(["enabledThemes"]);
    const [themes, setThemes] = useState<LibraryTheme[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [source, setSource] = useState<SourceFilter>("all");
    const [sort, setSort] = useState<Sort>("popular");
    const [shown, setShown] = useState(PAGE_SIZE);

    useEffect(() => {
        (async () => {
            const sources = Object.keys(SOURCES) as ThemeSource[];
            const results = await Promise.allSettled(sources.map(s => Native.fetchThemes(s)));
            const loaded: LibraryTheme[] = [];
            const failed: string[] = [];
            results.forEach((r, i) => {
                if (r.status === "fulfilled") loaded.push(...r.value);
                else {
                    logger.error(`Failed to load ${sources[i]} themes`, r.reason);
                    failed.push(SOURCES[sources[i]]);
                }
            });
            setThemes(loaded);
            setErrors(failed);
            setLoading(false);
        })();
    }, []);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return themes
            .filter(t => {
                if (source === "installed") return enabledThemes.includes(themeFileName(t));
                return source === "all" || t.source === source;
            })
            .filter(t => !q
                || t.name.toLowerCase().includes(q)
                || t.author.toLowerCase().includes(q)
                || t.description.toLowerCase().includes(q)
                || t.tags.some(tag => tag.toLowerCase() === q))
            .sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : b.popularity - a.popularity);
    }, [themes, search, source, sort, enabledThemes]);

    useEffect(() => setShown(PAGE_SIZE), [search, source, sort]);

    return (
        <SettingsTab>
            <Paragraph className={Margins.bottom16}>
                Themes from the Vencord and BetterDiscord theme stores. Press Install and the theme turns on right away.
                Installed themes also show up under Themes → Local Themes, where you can turn them off without removing them.
            </Paragraph>

            {errors.length > 0 && (
                <Card variant="warning" className={Margins.bottom16}>
                    <Paragraph>Couldn't load the {errors.join(" and ")} theme store. Check your connection and reopen this page.</Paragraph>
                </Card>
            )}

            <div className={cl("filters")}>
                <TextInput placeholder="Search themes, authors or tags..." value={search} onChange={setSearch} />
                <Select
                    options={[
                        { label: "All stores", value: "all", default: true },
                        { label: "Vencord", value: "vencord" },
                        { label: "BetterDiscord", value: "betterdiscord" },
                        { label: "Installed", value: "installed" }
                    ]}
                    serialize={String}
                    select={setSource}
                    isSelected={v => v === source}
                    closeOnSelect
                />
                <Select
                    options={[
                        { label: "Most popular", value: "popular", default: true },
                        { label: "Name", value: "name" }
                    ]}
                    serialize={String}
                    select={setSort}
                    isSelected={v => v === sort}
                    closeOnSelect
                />
            </div>

            {loading
                ? <Paragraph>Loading themes...</Paragraph>
                : (
                    <>
                        <Paragraph size="sm" className={cl("count")}>
                            {filtered.length} themes
                        </Paragraph>
                        {filtered.length === 0 && <Paragraph>No themes match your search.</Paragraph>}
                        <div className={cl("grid")}>
                            {filtered.slice(0, shown).map(t => (
                                <ThemeTile
                                    key={`${t.source}-${t.id}`}
                                    theme={t}
                                    installed={enabledThemes.includes(themeFileName(t))}
                                />
                            ))}
                        </div>
                        {shown < filtered.length && (
                            <Button variant="secondary" className={Margins.top16} onClick={() => setShown(s => s + PAGE_SIZE)}>
                                Show more
                            </Button>
                        )}
                    </>
                )}
        </SettingsTab>
    );
}

export default wrapTab(ThemeLibraryTab, "Theme Library");
