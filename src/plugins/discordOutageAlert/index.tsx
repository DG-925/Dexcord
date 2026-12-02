/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal } from "@webpack/common";

const logger = new Logger("DiscordOutageAlert");
const STATUS_URL = "https://discordstatus.com/api/v2/summary.json";
const PAGE_URL = "https://discordstatus.com";
const CHECK_EVERY = 5 * 60_000;

interface Incident { id: string; name: string; status: string; shortlink?: string; incident_updates?: { body: string; }[]; }
interface Summary { status: { indicator: "none" | "minor" | "major" | "critical"; description: string; }; incidents: Incident[]; }

let summary: Summary | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let controller: AbortController | undefined;
// Incidents already announced, so each one only notifies once
const announced = new Set<string>();

const openPage = () => VencordNative.native.openExternal(PAGE_URL);

async function check() {
    controller = new AbortController();
    try {
        const res = await fetch(STATUS_URL, { signal: controller.signal });
        if (!res.ok) throw new Error(`discordstatus.com returned ${res.status}`);
        const next: Summary = await res.json();
        const wasDown = summary && summary.status.indicator !== "none";
        summary = next;

        for (const incident of next.incidents) {
            if (announced.has(incident.id)) continue;
            announced.add(incident.id);
            showNotification({
                title: "Discord is having problems",
                body: `${incident.name}. ${incident.incident_updates?.[0]?.body ?? "Discord is looking into it."}`,
                onClick: openPage
            });
        }

        if (wasDown && next.status.indicator === "none") {
            announced.clear();
            showNotification({ title: "Discord is back to normal", body: "Discord's status page says everything is working again.", onClick: openPage });
        }
    } catch (e) {
        if (!controller.signal.aborted) logger.warn("Couldn't check Discord's status", e);
    }
}

function StatusDetails() {
    if (!summary) return <Paragraph>Checking Discord's status...</Paragraph>;
    return (
        <>
            <Paragraph>{summary.status.indicator === "none" ? "✅ " : "⚠️ "}{summary.status.description}</Paragraph>
            {summary.incidents.map(i => (
                <Paragraph key={i.id}>
                    <b>{i.name}</b> ({i.status}): {i.incident_updates?.[0]?.body ?? ""}
                </Paragraph>
            ))}
        </>
    );
}

function openStatus() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="sm"
            title="Discord status"
            actions={[
                { text: "Open status page", variant: "secondary", onClick: openPage },
                { text: "Close", variant: "secondary", onClick: props.onClose }
            ]}
        >
            <StatusDetails />
        </Modal>
    ));
}

export default definePlugin({
    name: "DiscordOutageAlert",
    description: "Tells you when Discord itself is having problems, so you know it's not your internet. Checks Discord's status page every 5 minutes.",
    authors: [Devs.DG],
    tags: ["Notifications", "Utility"],

    toolboxActions: {
        "Discord status": () => {
            check();
            openStatus();
        }
    },

    start() {
        check();
        timer = setInterval(check, CHECK_EVERY);
    },

    stop() {
        clearInterval(timer);
        timer = undefined;
        controller?.abort();
        summary = null;
        announced.clear();
    }
});
