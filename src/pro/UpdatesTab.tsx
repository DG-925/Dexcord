/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./updates.css";

import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { SettingsTab, wrapTab } from "@components/settings/tabs/BaseTab";
import { classNameFactory } from "@utils/css";
import { moment } from "@webpack/common";

import gitHash from "~git-hash";
import changelog from "~procord-changelog";

const cl = classNameFactory("vc-procord-updates-");

function UpdatesTab() {
    const days = new Map<string, typeof changelog>();
    for (const entry of changelog) {
        const day = moment(entry.at).format("dddd, D MMMM YYYY");
        days.set(day, [...days.get(day) ?? [], entry]);
    }

    return (
        <SettingsTab>
            <Paragraph className={cl("intro")}>
                Every change made to Dexcord, newest first. {changelog.length} updates so far.
            </Paragraph>

            {changelog.length === 0 && <Paragraph>The update list wasn't included in this build.</Paragraph>}

            {[...days].map(([day, entries]) => (
                <section key={day} className={cl("day")}>
                    <Heading tag="h5" className={cl("date")}>{day}</Heading>
                    {entries.map(e => (
                        <Card key={e.hash} className={cl("entry")}>
                            <div className={cl("head")}>
                                <span className={cl("time")}>{moment(e.at).format("HH:mm")}</span>
                                <span className={cl("title")}>{e.title}</span>
                                {e.hash === gitHash && <span className={cl("badge")}>Your version</span>}
                            </div>
                            {e.details && <div className={cl("details")}>{e.details}</div>}
                            <span className={cl("hash")}>{e.hash.slice(0, 7)}</span>
                        </Card>
                    ))}
                </section>
            ))}
        </SettingsTab>
    );
}

export default wrapTab(UpdatesTab, "Dexcord Updates");
