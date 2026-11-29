/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./dashboard.css";

import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, useEffect, useRef, useState } from "@webpack/common";
import type { ReactNode } from "react";

import { doClearCache, doFreeRam, fmtMB, Native } from "./features";
import { usePoll, useTick } from "./hooks";
import { Freeze, getFreezes, getLagSummary, getSamples, HISTORY_MS, Sample } from "./monitor";
import type { ProcessInfo } from "./native";
import { settings } from "./settings";

// Single-series charts, one per measure (no shared y-axis). Dark-surface steps of the reference palette.
const COLOR_RAM = "#3987e5";
const COLOR_CPU = "#199e70";
const COLOR_FREEZE = "#d95926";
const COLOR_STARTUP = "#7c7f87";

const fmtTime = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fmtMs = (ms: number) => ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;

function niceMax(v: number) {
    if (v <= 0) return 1;
    const p = 10 ** Math.floor(Math.log10(v));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
    return 10 * p;
}

function nearest<T extends { at: number; }>(items: T[], t: number) {
    let best: T | null = null;
    for (const it of items) if (!best || Math.abs(it.at - t) < Math.abs(best.at - t)) best = it;
    return best;
}

interface Scales { sx(t: number): number; sy(v: number): number; plotBottom: number; }

interface TimeChartProps {
    title: string;
    note?: ReactNode;
    x0: number;
    x1: number;
    yMax: number;
    fmtY(v: number): string;
    hoverT: number | null;
    onHover(t: number | null): void;
    tooltip(t: number, s: Scales): ReactNode | null;
    children(s: Scales): ReactNode;
}

const H = 150, L = 56, R = 12, T = 10, B = 24;

function TimeChart({ title, note, x0, x1, yMax, fmtY, hoverT, onHover, tooltip, children }: TimeChartProps) {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(700);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const pw = Math.max(10, width - L - R);
    const ph = H - T - B;
    const scales: Scales = {
        sx: t => L + (t - x0) / (x1 - x0) * pw,
        sy: v => T + ph - Math.min(v, yMax) / yMax * ph,
        plotBottom: T + ph
    };

    const yTicks = [0, yMax / 2, yMax];
    const xTicks = [30, 20, 10, 0].map(m => ({ t: x1 - m * 60_000, label: m === 0 ? "now" : `-${m} min` }));

    const tip = hoverT != null ? tooltip(hoverT, scales) : null;
    const hx = hoverT != null ? scales.sx(hoverT) : 0;

    return (
        <section className="vc-antilag-chart">
            <header className="vc-antilag-chart-head">
                <h3>{title}</h3>
                {note && <span className="vc-antilag-muted">{note}</span>}
            </header>
            <div
                ref={ref}
                className="vc-antilag-chart-body"
                onMouseMove={e => {
                    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
                    if (x < L || x > L + pw) return onHover(null);
                    onHover(x0 + (x - L) / pw * (x1 - x0));
                }}
                onMouseLeave={() => onHover(null)}
            >
                <svg width={width} height={H} role="img" aria-label={title}>
                    {yTicks.map(v => (
                        <g key={v}>
                            <line className="vc-antilag-grid" x1={L} x2={L + pw} y1={scales.sy(v)} y2={scales.sy(v)} />
                            <text className="vc-antilag-axis" x={L - 8} y={scales.sy(v) + 4} textAnchor="end">{fmtY(v)}</text>
                        </g>
                    ))}
                    {xTicks.map(({ t, label }) => (
                        <text key={label} className="vc-antilag-axis" x={scales.sx(t)} y={H - 6} textAnchor={label === "now" ? "end" : "middle"}>
                            {label}
                        </text>
                    ))}
                    {children(scales)}
                    {hoverT != null && <line className="vc-antilag-crosshair" x1={hx} x2={hx} y1={T} y2={T + ph} />}
                </svg>
                {tip && (
                    <div className="vc-antilag-tip" style={{ left: Math.min(hx + 12, width - 190) }}>
                        {tip}
                    </div>
                )}
            </div>
        </section>
    );
}

function LineArea({ samples, value, color, s }: { samples: Sample[]; value(s: Sample): number; color: string; s: Scales; }) {
    if (samples.length < 2) return null;
    const pts = samples.map(p => `${s.sx(p.at).toFixed(1)},${s.sy(value(p)).toFixed(1)}`);
    const first = s.sx(samples[0].at).toFixed(1);
    const last = s.sx(samples[samples.length - 1].at).toFixed(1);
    return (
        <>
            <path d={`M${first},${s.plotBottom} L${pts.join(" L")} L${last},${s.plotBottom} Z`} fill={color} opacity={0.16} />
            <path d={`M${pts.join(" L")}`} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        </>
    );
}

function SampleTip({ sample, label }: { sample: Sample | null; label: (s: Sample) => string; }) {
    if (!sample) return null;
    return (
        <>
            <div className="vc-antilag-tip-value">{label(sample)}</div>
            <div className="vc-antilag-muted">{fmtTime(sample.at)}</div>
        </>
    );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string; }) {
    return (
        <div className="vc-antilag-tile">
            <div className="vc-antilag-muted">{label}</div>
            <div className="vc-antilag-tile-value">{value}</div>
            {sub && <div className="vc-antilag-muted vc-antilag-tile-sub">{sub}</div>}
        </div>
    );
}

const fetchBreakdown = Native ? () => Native!.getProcessBreakdown() : null;

function Dashboard() {
    useTick(2000);
    const [hoverT, setHoverT] = useState<number | null>(null);
    const breakdown = usePoll<ProcessInfo[]>(fetchBreakdown, 3000);
    const { ramWarningMB } = settings.use(["ramWarningMB"]);

    const x1 = Date.now();
    const x0 = x1 - HISTORY_MS;
    const samples = getSamples();
    const freezes = getFreezes().filter(f => f.at >= x0);
    const latest = samples.at(-1);
    const lag = getLagSummary();

    const peakRam = samples.reduce((m, p) => Math.max(m, p.ramMB), 0);
    const ramMax = niceMax(Math.max(peakRam, ramWarningMB || 0) * 1.1);
    const cpuMax = niceMax(Math.max(10, ...samples.map(p => p.cpuPercent)) * 1.1);
    const freezeMax = niceMax(Math.max(200, ...freezes.map(f => f.ms)));
    const realFreezes = freezes.filter(f => !f.startup).length;

    const breakdownMax = Math.max(1, ...(breakdown ?? []).map(p => p.ramMB));

    return (
        <div className="vc-antilag-dash">
            {!Native && <p className="vc-antilag-muted">RAM and CPU charts only work in the desktop app.</p>}

            <div className="vc-antilag-tiles">
                <Tile label="RAM now" value={latest ? fmtMB(latest.ramMB) : "…"} sub={`peak ${fmtMB(peakRam)} (30 min)`} />
                <Tile label="CPU now" value={latest ? `${Math.round(latest.cpuPercent)}%` : "…"} sub="all Discord processes" />
                <Tile
                    label="Freezes (5 min)"
                    value={String(lag.count)}
                    sub={lag.startupCount ? `${lag.startupCount} during startup` : "none from startup"}
                />
                <Tile label="Worst freeze (5 min)" value={lag.worstMs ? fmtMs(lag.worstMs) : "—"} />
            </div>

            <div className="vc-antilag-actions">
                <Button size="small" onClick={doFreeRam}>Free RAM</Button>
                <Button size="small" variant="secondary" onClick={() => doClearCache(false)}>Clear Cache</Button>
                <Button size="small" variant="secondary" onClick={() => doClearCache(true)}>Deep Clean</Button>
                <Button size="small" variant="dangerSecondary" onClick={() => location.reload()}>Reload Discord</Button>
            </div>

            <TimeChart
                title="RAM"
                note={ramWarningMB > 0 ? `dashed line = warning limit (${fmtMB(ramWarningMB)})` : undefined}
                x0={x0} x1={x1} yMax={ramMax} fmtY={fmtMB}
                hoverT={hoverT} onHover={setHoverT}
                tooltip={t => <SampleTip sample={nearest(samples, t)} label={p => fmtMB(p.ramMB)} />}
            >
                {s => (
                    <>
                        {ramWarningMB > 0 && ramWarningMB <= ramMax && (
                            <line className="vc-antilag-limit" x1={L} x2={s.sx(x1)} y1={s.sy(ramWarningMB)} y2={s.sy(ramWarningMB)} />
                        )}
                        <LineArea samples={samples} value={p => p.ramMB} color={COLOR_RAM} s={s} />
                    </>
                )}
            </TimeChart>

            <TimeChart
                title="CPU"
                note="can go over 100% on multi-core CPUs"
                x0={x0} x1={x1} yMax={cpuMax} fmtY={v => `${Math.round(v)}%`}
                hoverT={hoverT} onHover={setHoverT}
                tooltip={t => <SampleTip sample={nearest(samples, t)} label={p => `${Math.round(p.cpuPercent)}% CPU`} />}
            >
                {s => <LineArea samples={samples} value={p => p.cpuPercent} color={COLOR_CPU} s={s} />}
            </TimeChart>

            <TimeChart
                title="Freezes"
                note={
                    <span className="vc-antilag-legend">
                        <span><i style={{ background: COLOR_FREEZE }} />freeze ({realFreezes})</span>
                        <span><i style={{ background: COLOR_STARTUP }} />during startup ({freezes.length - realFreezes})</span>
                    </span>
                }
                x0={x0} x1={x1} yMax={freezeMax} fmtY={fmtMs}
                hoverT={hoverT} onHover={setHoverT}
                tooltip={(t, s) => {
                    const f = nearest(freezes, t);
                    // Only show when the pointer is close to a bar
                    if (!f || Math.abs(s.sx(f.at) - s.sx(t)) > 10) return null;
                    return (
                        <>
                            <div className="vc-antilag-tip-value">{fmtMs(f.ms)} freeze</div>
                            <div className="vc-antilag-muted">{fmtTime(f.at)}{f.startup ? " · during startup" : ""}</div>
                        </>
                    );
                }}
            >
                {s => freezes.map((f: Freeze, i) => {
                    const x = s.sx(f.at);
                    const y = s.sy(f.ms);
                    const h = Math.max(2, s.plotBottom - y);
                    return (
                        <rect
                            key={i}
                            x={x - 1.5} y={s.plotBottom - h} width={3} height={h} rx={1.5}
                            fill={f.startup ? COLOR_STARTUP : COLOR_FREEZE}
                        />
                    );
                })}
            </TimeChart>

            {Native && (
                <section className="vc-antilag-chart">
                    <header className="vc-antilag-chart-head"><h3>RAM by process</h3></header>
                    <div className="vc-antilag-procs">
                        {(breakdown ?? []).map((p, i) => (
                            <div key={i} className="vc-antilag-proc">
                                <span className="vc-antilag-proc-label">{p.label}</span>
                                <span className="vc-antilag-proc-track">
                                    <span className="vc-antilag-proc-bar" style={{ width: `${p.ramMB / breakdownMax * 100}%`, background: COLOR_RAM }} />
                                </span>
                                <span className="vc-antilag-proc-value">{fmtMB(p.ramMB)} · {Math.round(p.cpuPercent)}%</span>
                            </div>
                        ))}
                        {!breakdown && <span className="vc-antilag-muted">Loading…</span>}
                    </div>
                </section>
            )}
        </div>
    );
}

export function openDashboard() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="xl"
            title="AntiLag Dashboard"
            subtitle="Last 30 minutes · updates every few seconds"
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <ErrorBoundary>
                <Dashboard />
            </ErrorBoundary>
        </Modal>
    ));
}
