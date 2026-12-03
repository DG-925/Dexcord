/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { showNotification } from "@api/Notifications";
import { definePluginSettings, migratePluginSettings } from "@api/Settings";
import { addTitleBarButton, removeTitleBarButton, TitleBarOrder } from "@api/TitleBarButtons";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import ErrorBoundary from "@components/ErrorBoundary";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { proxyLazy } from "@utils/lazy";
import { Logger } from "@utils/Logger";
import { Margins } from "@utils/margins";
import definePlugin, { OptionType } from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { findComponentByCodeLazy } from "@webpack";
import { Constants, Modal, moment, openModal, RestAPI, RTCConnectionStore, useEffect, UserStore, useState, zustandCreate } from "@webpack/common";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

const cl = classNameFactory("vc-discord-status-");
const logger = new Logger("DiscordStatus");
const STATUS_URL = "https://discordstatus.com/api/v2/summary.json";
const PAGE_URL = "https://discordstatus.com";
const DOWNDETECTOR_URL = "https://downdetector.com/status/discord/";
const CHECK_EVERY = 5 * 60_000;

type Indicator = "none" | "minor" | "major" | "critical" | "maintenance";
type ComponentStatus = "operational" | "degraded_performance" | "partial_outage" | "major_outage" | "under_maintenance";

interface Update { body: string; created_at: string; }
interface Incident { id: string; name: string; status: string; impact: string; shortlink?: string; created_at: string; incident_updates: Update[]; }
interface Maintenance extends Incident { scheduled_for: string; scheduled_until: string; }
interface StatusComponent { id: string; name: string; status: ComponentStatus; group: boolean; group_id: string | null; only_show_if_degraded: boolean; components?: string[]; }
interface Summary {
    status: { indicator: Indicator; description: string; };
    components: StatusComponent[];
    incidents: Incident[];
    scheduled_maintenances: Maintenance[];
}

interface State { summary: Summary | null; checkedAt: number; failed: boolean; }
const useStatus = proxyLazy(() => zustandCreate(() => ({ summary: null, checkedAt: 0, failed: false })) as {
    <T>(selector: (s: State) => T): T;
    getState(): State;
    setState(s: Partial<State>): void;
});

const LABELS: Record<ComponentStatus, string> = {
    operational: "Working",
    degraded_performance: "Slow",
    partial_outage: "Partly down",
    major_outage: "Down",
    under_maintenance: "Maintenance"
};

const COLORS: Record<Indicator | ComponentStatus | "unknown", string> = {
    none: "#23a55a",
    operational: "#23a55a",
    minor: "#f0b232",
    degraded_performance: "#f0b232",
    major: "#f57731",
    partial_outage: "#f57731",
    critical: "#f23f43",
    major_outage: "#f23f43",
    maintenance: "#5865f2",
    under_maintenance: "#5865f2",
    unknown: "#80848e"
};

const settings = definePluginSettings({
    notify: {
        type: OptionType.BOOLEAN,
        description: "Send a notification when Discord starts having problems and when it's fixed.",
        default: true
    },
    titleBarButton: {
        type: OptionType.BOOLEAN,
        description: "Show Discord status in the title bar, or in the Dexcord menu when buttons are grouped.",
        default: true,
        onChange: (show: boolean) => show ? addButton() : removeTitleBarButton("vc-discord-status")
    }
});

let timer: ReturnType<typeof setInterval> | undefined;
let controller: AbortController | undefined;
// Incidents already announced, so each one only notifies once
const announced = new Set<string>();

const open = (url: string) => VencordNative.native.openExternal(url);

async function check() {
    controller?.abort();
    controller = new AbortController();
    try {
        const res = await fetch(STATUS_URL, { signal: controller.signal });
        if (!res.ok) throw new Error(`discordstatus.com returned ${res.status}`);
        const next: Summary = await res.json();
        const prev = useStatus.getState().summary;
        useStatus.setState({ summary: next, checkedAt: Date.now(), failed: false });

        if (!settings.store.notify) return;
        for (const incident of next.incidents) {
            if (announced.has(incident.id)) continue;
            announced.add(incident.id);
            showNotification({
                title: "Discord is having problems",
                body: `${incident.name}. ${incident.incident_updates[0]?.body ?? "Discord is looking into it."}`,
                onClick: openStatus
            });
        }

        if (prev?.incidents.length && !next.incidents.length) {
            announced.clear();
            showNotification({ title: "Discord is back to normal", body: "Discord's status page says the problem is fixed.", onClick: openStatus });
        }
    } catch (e) {
        if (controller.signal.aborted) return;
        useStatus.setState({ failed: true, checkedAt: Date.now() });
        logger.warn("Couldn't check Discord's status", e);
    }
}

async function measurePing() {
    const start = performance.now();
    try {
        await RestAPI.get({ url: Constants.Endpoints.USER(UserStore.getCurrentUser().id) });
        return Math.round(performance.now() - start);
    } catch {
        return null;
    }
}

function Dot({ color, size = 10 }: { color: string; size?: number; }) {
    return <span className={cl("dot")} style={{ background: color, width: size, height: size }} />;
}

function Verdict({ summary, ping }: { summary: Summary | null; ping: number | null | undefined; }) {
    const discordDown = !!summary?.incidents.length || (summary && !["none", "maintenance"].includes(summary.status.indicator));
    const [emoji, text] =
        discordDown ? ["⚠️", "Discord itself is having problems right now. It's not your internet."]
            : ping === null ? ["🌐", "Discord's status page says everything works, but Dexcord couldn't reach Discord. The problem is probably your internet."]
                : ping !== undefined && ping > 1500 ? ["🐢", "Discord says everything works, but your connection to it is slow. It's probably your internet."]
                    : ping === undefined ? ["⏳", "Checking your connection..."]
                        : ["✅", "Discord is working and your connection is fine."];

    return (
        <Card className={cl("verdict")}>
            <span className={cl("verdict-emoji")}>{emoji}</span>
            <Paragraph>{text}</Paragraph>
        </Card>
    );
}

function ComponentList({ components }: { components: StatusComponent[]; }) {
    const byId = new Map(components.map(c => [c.id, c]));
    const visible = components.filter(c => !c.group_id && (!c.only_show_if_degraded || c.status !== "operational"));

    return (
        <div className={cl("components")}>
            {visible.map(c => {
                const children = (c.components ?? []).map(id => byId.get(id)).filter(x => x != null);
                const broken = children.filter(ch => ch.status !== "operational");
                return (
                    <div key={c.id} className={cl("component")}>
                        <Dot color={COLORS[c.status]} />
                        <div className={cl("component-text")}>
                            <div className={cl("component-name")}>{c.name}</div>
                            {broken.length > 0 && <div className={cl("muted")}>{broken.map(ch => `${ch.name}: ${LABELS[ch.status]}`).join(", ")}</div>}
                        </div>
                        <span className={cl("muted")} style={{ color: COLORS[c.status] }}>{LABELS[c.status]}</span>
                    </div>
                );
            })}
        </div>
    );
}

function IncidentCard({ incident, maintenance }: { incident: Incident | Maintenance; maintenance?: boolean; }) {
    const latest = incident.incident_updates[0];
    const link = incident.shortlink;
    return (
        <Card className={cl("incident")}>
            <div className={cl("component-name")}>{incident.name}</div>
            <div className={cl("muted")}>
                {maintenance && "scheduled_for" in incident
                    ? `${moment(incident.scheduled_for).format("D MMM, HH:mm")} to ${moment(incident.scheduled_until).format("HH:mm")}`
                    : `${incident.status.replace(/_/g, " ")} · started ${moment(incident.created_at).fromNow()}`}
            </div>
            {latest && <Paragraph className={Margins.top8}>{latest.body}</Paragraph>}
            {link && <Button size="small" variant="link" onClick={() => open(link)}>Details</Button>}
        </Card>
    );
}

function StatusWindow() {
    const summary = useStatus(s => s.summary);
    const checkedAt = useStatus(s => s.checkedAt);
    const failed = useStatus(s => s.failed);
    const [ping, setPing] = useState<number | null | undefined>(undefined);
    const [refreshing, setRefreshing] = useState(false);
    const voicePing = RTCConnectionStore.getLastPing();

    async function refresh() {
        setRefreshing(true);
        setPing(undefined);
        const [, p] = await Promise.all([check(), measurePing()]);
        setPing(p);
        setRefreshing(false);
    }

    useEffect(() => { refresh(); }, []);

    const color = summary ? COLORS[summary.status.indicator] : COLORS.unknown;

    return (
        <div className={cl("window")}>
            <div className={cl("header")}>
                <Dot color={color} size={14} />
                <div className={cl("component-text")}>
                    <Heading tag="h3">{summary?.status.description ?? (failed ? "Couldn't reach Discord's status page" : "Checking...")}</Heading>
                    {checkedAt > 0 && <div className={cl("muted")}>Checked {moment(checkedAt).fromNow()}</div>}
                </div>
                <Button size="small" variant="secondary" disabled={refreshing} onClick={refresh}>{refreshing ? "Checking..." : "Refresh"}</Button>
            </div>

            <Verdict summary={summary} ping={ping} />

            <div className={cl("stats")}>
                <Card className={cl("stat")}>
                    <div className={cl("stat-value")}>{ping == null ? (ping === null ? "Failed" : "…") : `${ping} ms`}</div>
                    <div className={cl("muted")}>Your ping to Discord's API</div>
                </Card>
                <Card className={cl("stat")}>
                    <div className={cl("stat-value")}>{voicePing != null ? `${voicePing} ms` : "-"}</div>
                    <div className={cl("muted")}>Voice ping{voicePing == null ? " (join a call)" : ""}</div>
                </Card>
                <Card className={cl("stat")}>
                    <div className={cl("stat-value")}>{summary?.incidents.length ?? "…"}</div>
                    <div className={cl("muted")}>Problems right now</div>
                </Card>
            </div>

            {summary && summary.incidents.length > 0 && <Heading tag="h5" className={Margins.top16}>Problems right now</Heading>}
            {summary?.incidents.map(i => <IncidentCard key={i.id} incident={i} />)}

            {summary && summary.scheduled_maintenances.length > 0 && <Heading tag="h5" className={Margins.top16}>Planned maintenance</Heading>}
            {summary?.scheduled_maintenances.map(m => <IncidentCard key={m.id} incident={m} maintenance />)}

            {summary && (
                <>
                    <Heading tag="h5" className={Margins.top16}>Every part of Discord</Heading>
                    <ComponentList components={summary.components} />
                </>
            )}
        </div>
    );
}

function openStatus() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="md"
            title="Discord status"
            actions={[
                { text: "Downdetector", variant: "secondary", onClick: () => open(DOWNDETECTOR_URL) },
                { text: "Discord status page", variant: "secondary", onClick: () => open(PAGE_URL) },
                { text: "Close", variant: "secondary", onClick: props.onClose }
            ]}
        >
            <ErrorBoundary>
                <StatusWindow />
            </ErrorBoundary>
        </Modal>
    ));
}

function StatusButton() {
    const summary = useStatus(s => s.summary);
    const failed = useStatus(s => s.failed);
    const color = summary ? COLORS[summary.status.indicator] : COLORS.unknown;

    const Icon = () => (
        <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="currentColor" d="M3 12h3.5l2-5 3.5 10 2.5-7 1.5 2H21v2h-4l-1-1.3L12 21 8.5 11 7.8 14H3z" />
            <circle cx="19" cy="5" r="4" fill={color} stroke="var(--background-base-lowest)" strokeWidth="1.5" />
        </svg>
    );

    return <HeaderBarIcon onClick={openStatus} tooltip={summary ? `Discord status: ${summary.status.description}` : failed ? "Discord status: couldn't check" : "Discord status"} icon={Icon} />;
}

function PulseIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="currentColor" d="M3 12h3.5l2-5 3.5 10 2.5-7 1.5 2H21v2h-4l-1-1.3L12 21 8.5 11 7.8 14H3z" />
        </svg>
    );
}

// The dot on the Dexcord menu button, only while Discord has problems
function StatusBadge() {
    const indicator = useStatus(s => s.summary?.status.indicator);
    return indicator && indicator !== "none" ? <span className="vc-procord-menu-badge" style={{ background: COLORS[indicator] }} /> : null;
}

function addButton() {
    addTitleBarButton("vc-discord-status", ErrorBoundary.wrap(StatusButton, { noop: true }), TitleBarOrder.DiscordStatus, {
        label: "Discord status",
        group: "Tools",
        icon: PulseIcon,
        action: openStatus,
        Badge: StatusBadge
    });
}

migratePluginSettings("DiscordStatus", "DiscordOutageAlert");
export default definePlugin({
    name: "DiscordStatus",
    description: "Shows if Discord is down, which parts are broken, your ping to Discord and planned maintenance, so you know if it's Discord or your internet. Open it from the Dexcord menu in the title bar.",
    authors: [Devs.DG],
    tags: ["Notifications", "Utility"],
    dependencies: ["TitleBarButtonsAPI"],
    settings,

    toolboxActions: {
        "Discord status": openStatus
    },

    start() {
        if (settings.store.titleBarButton) addButton();
        check();
        timer = setInterval(check, CHECK_EVERY);
    },

    stop() {
        removeTitleBarButton("vc-discord-status");
        clearInterval(timer);
        timer = undefined;
        controller?.abort();
        useStatus.setState({ summary: null, checkedAt: 0, failed: false });
        announced.clear();
    }
});
