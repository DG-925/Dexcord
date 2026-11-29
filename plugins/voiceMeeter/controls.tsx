/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { useEffect, useRef } from "@webpack/common";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { dbToFrac, Kind, subscribeLevels, toDb } from "./store";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

// Calls onMove with pointer position (0..1 within the element) while dragging
function useDrag(onMove: (fx: number, fy: number, e: PointerEvent) => void) {
    return (e: ReactPointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        const el = e.currentTarget;
        const rect = el.getBoundingClientRect();
        const move = (ev: PointerEvent) => onMove(
            clamp((ev.clientX - rect.left) / rect.width, 0, 1),
            clamp((ev.clientY - rect.top) / rect.height, 0, 1),
            ev
        );
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        move(e.nativeEvent);
        e.preventDefault();
    };
}

// ---------- Level meters (update the DOM directly, no React re-render) ----------

// Calls cb with left/right levels as 0..1 fractions of the meter
export type LevelSource = (cb: (left: number, right: number) => void) => () => void;

export function LevelMeter({ source, horizontal, marker, variant = "vm" }: {
    source: LevelSource; horizontal?: boolean; marker?: number | null; variant?: "vm" | "mic";
}) {
    const left = useRef<HTMLDivElement>(null);
    const right = useRef<HTMLDivElement>(null);

    useEffect(() => source((l, r) => {
        [[left.current, l], [right.current, r]].forEach(([el, frac]) => {
            // The cover hides the part of the gradient above the current level
            if (el) (el as HTMLDivElement).style.transform = horizontal ? `scaleX(${1 - (frac as number)})` : `scaleY(${1 - (frac as number)})`;
        });
    }), [source, horizontal]);

    return (
        <div className={`vc-vm-meter vc-vm-meter-${variant} ${horizontal ? "vc-vm-meter-h" : "vc-vm-meter-v"}`} aria-hidden>
            <div className="vc-vm-meter-ch"><div ref={left} className="vc-vm-meter-cover" /></div>
            <div className="vc-vm-meter-ch"><div ref={right} className="vc-vm-meter-cover" /></div>
            {marker != null && (
                <div className="vc-vm-meter-marker" style={horizontal ? { left: `${marker * 100}%` } : { bottom: `${marker * 100}%` }} />
            )}
        </div>
    );
}

const vmSources = new Map<string, LevelSource>();

// Voicemeeter strip / bus meter
export function Meter({ kind, index, horizontal }: { kind: Kind; index: number; horizontal?: boolean; }) {
    const key = `${kind}${index}`;
    if (!vmSources.has(key)) {
        vmSources.set(key, cb => subscribeLevels(levels => {
            const pair = levels?.[kind === "strip" ? "strips" : "buses"][index];
            cb(dbToFrac(toDb(pair?.[0] ?? null)), dbToFrac(toDb(pair?.[1] ?? null)));
        }));
    }
    return <LevelMeter source={vmSources.get(key)!} horizontal={horizontal} />;
}

// ---------- Vertical fader ----------

const fmtDb = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
const THUMB = 16; // px, keep in sync with .vc-vm-fader-thumb height

// Value readout on top, optional meter next to the track, label underneath. The thumb never leaves the track.
export function Fader({ value, min = -60, max = 12, def = 0, step = 0.1, wheelStep = 0.5, format = fmtDb, onChange, label = "Gain", meter, title }: {
    value: number; min?: number; max?: number; def?: number; step?: number; wheelStep?: number;
    format?(v: number): string; onChange(v: number): void; label?: string; meter?: ReactNode; title?: string;
}) {
    const snap = (v: number) => clamp(Math.round(v / step) * step, min, max);
    const toFrac = (v: number) => (clamp(v, min, max) - min) / (max - min);
    const frac = toFrac(value);

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const travel = rect.height - THUMB;
        const move = (ev: PointerEvent) => {
            const f = clamp((rect.bottom - THUMB / 2 - ev.clientY) / travel, 0, 1);
            onChange(snap(min + f * (max - min)));
        };
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        move(e.nativeEvent);
        e.preventDefault();
    };

    return (
        <div className="vc-vm-fader">
            <div className="vc-vm-fader-value">{format(value)}</div>
            <div className="vc-vm-fader-body">
                {meter}
                <div
                    className="vc-vm-fader-track"
                    role="slider"
                    tabIndex={0}
                    aria-label={label}
                    aria-valuemin={min}
                    aria-valuemax={max}
                    aria-valuenow={value}
                    aria-valuetext={format(value)}
                    onPointerDown={onPointerDown}
                    onDoubleClick={() => onChange(def)}
                    onWheel={e => onChange(snap(value - Math.sign(e.deltaY) * wheelStep))}
                    onKeyDown={e => {
                        if (e.key === "ArrowUp") onChange(snap(value + wheelStep));
                        else if (e.key === "ArrowDown") onChange(snap(value - wheelStep));
                        else return;
                        e.preventDefault();
                    }}
                    title={title ?? `Drag or scroll · double-click resets to ${format(def)}`}
                >
                    <div className="vc-vm-fader-groove">
                        <div className="vc-vm-fader-fill" style={{ height: `${frac * 100}%` }} />
                    </div>
                    <div className="vc-vm-fader-unity" style={{ bottom: `calc(${toFrac(def)} * (100% - ${THUMB}px) + ${THUMB / 2}px)` }} />
                    <div className="vc-vm-fader-thumb" style={{ bottom: `calc(${frac} * (100% - ${THUMB}px))` }} />
                </div>
            </div>
            <div className="vc-vm-fader-label">{label}</div>
        </div>
    );
}

// ---------- Rotary knob ----------

const R = 17, C = 22;
const polar = (deg: number) => [C + R * Math.sin(deg * Math.PI / 180), C - R * Math.cos(deg * Math.PI / 180)];

function arcPath(from: number, to: number) {
    if (Math.abs(to - from) < 0.5) return null;
    const [a, b] = from < to ? [from, to] : [to, from];
    const [sx, sy] = polar(a);
    const [ex, ey] = polar(b);
    return `M${sx},${sy} A${R},${R} 0 ${b - a > 180 ? 1 : 0} 1 ${ex},${ey}`;
}

export function Knob({ label, value, min, max, def = 0, onChange, digits = 1, format }: {
    label: string; value: number; min: number; max: number; def?: number; onChange(v: number): void; digits?: number;
    format?(v: number): string;
}) {
    const round = (v: number) => Math.round(clamp(v, min, max) * 10 ** digits) / 10 ** digits;
    const frac = (clamp(value, min, max) - min) / (max - min);
    const angle = -135 + frac * 270;
    // Bipolar knobs (e.g. pan, EQ) fill from the middle; others fill from the start
    const origin = min < 0 && max > 0 ? -135 + ((0 - min) / (max - min)) * 270 : -135;
    const [px, py] = polar(angle);

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        const startY = e.clientY;
        const startV = value;
        const move = (ev: PointerEvent) => onChange(round(startV + (startY - ev.clientY) * (max - min) / 150));
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        e.preventDefault();
    };

    const valuePath = arcPath(origin, angle);

    return (
        <div className="vc-vm-knob">
            <div
                className="vc-vm-knob-dial"
                role="slider"
                tabIndex={0}
                aria-label={label}
                aria-valuemin={min}
                aria-valuemax={max}
                aria-valuenow={value}
                onPointerDown={onPointerDown}
                onDoubleClick={() => onChange(def)}
                onWheel={e => onChange(round(value - Math.sign(e.deltaY) * (max - min) / 50))}
                onKeyDown={e => {
                    if (e.key === "ArrowUp" || e.key === "ArrowRight") onChange(round(value + (max - min) / 50));
                    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") onChange(round(value - (max - min) / 50));
                    else return;
                    e.preventDefault();
                }}
                title={`${label}: drag up/down · double-click resets`}
            >
                <svg width={44} height={44} aria-hidden>
                    <path d={arcPath(-135, 135)!} className="vc-vm-knob-track" />
                    {valuePath && <path d={valuePath} className="vc-vm-knob-arc" />}
                    <circle cx={C} cy={C} r={11} className="vc-vm-knob-cap" />
                    <line x1={C} y1={C} x2={C + (px - C) * 0.6} y2={C + (py - C) * 0.6} className="vc-vm-knob-pointer" />
                </svg>
            </div>
            <span className="vc-vm-knob-value">{format ? format(value) : value.toFixed(digits)}</span>
            <span className="vc-vm-knob-label">{label}</span>
        </div>
    );
}

// ---------- 2D pad (Intellipan) ----------

export function Pad({ title, subtitle, x, y, xRange, yRange, def, onChange, children }: {
    title: string; subtitle?: ReactNode;
    x: number; y: number; xRange: [number, number]; yRange: [number, number]; def: [number, number];
    onChange(x: number, y: number): void;
    children?: ReactNode;
}) {
    const fx = (clamp(x, ...xRange) - xRange[0]) / (xRange[1] - xRange[0]);
    const fy = (clamp(y, ...yRange) - yRange[0]) / (yRange[1] - yRange[0]);
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const onPointerDown = useDrag((px, py) => onChange(
        round(xRange[0] + px * (xRange[1] - xRange[0])),
        round(yRange[1] - py * (yRange[1] - yRange[0]))
    ));
    return (
        <div className="vc-vm-pad" onPointerDown={onPointerDown} onDoubleClick={() => onChange(def[0], def[1])} title="Drag the dot, double-click to reset">
            <div className="vc-vm-pad-title"><span>{title}</span>{subtitle && <span>{subtitle}</span>}</div>
            {children}
            <div className="vc-vm-pad-dot" style={{ left: `${fx * 100}%`, top: `${(1 - fy) * 100}%` }} />
        </div>
    );
}

// ---------- Toggle button ----------

export function Toggle({ label, on, onClick, tone = "route", title }: {
    label: string; on: boolean; onClick(): void; tone?: "route" | "mute" | "solo" | "plain"; title?: string;
}) {
    return (
        <button
            className={`vc-vm-toggle vc-vm-tone-${tone}${on ? " vc-vm-on" : ""}`}
            aria-pressed={on}
            onClick={onClick}
            title={title}
        >
            {label}
        </button>
    );
}
