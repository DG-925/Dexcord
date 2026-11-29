/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { PluginNative } from "@utils/types";
import { useEffect, useState } from "@webpack/common";

import type { VMLevels, VMParams, VMStatus } from "./native";

export const Native = VencordNative.pluginHelpers.VoiceMeeter as PluginNative<typeof import("./native")> | undefined;

export type Kind = "strip" | "bus";

export const store: { status: VMStatus; params: VMParams | null; levels: VMLevels | null; } = {
    status: { ok: false, error: Native ? "Starting…" : IS_WEB ? "Voicemeeter only works in the desktop app" : "Fully quit and reopen Discord to finish installing" },
    params: null,
    levels: null
};

let paramsVersion = -1;
const paramListeners = new Set<() => void>();
const levelListeners = new Set<(levels: VMLevels | null) => void>();
// Values the user just changed win over incoming data for a moment, so sliders don't jump back mid-drag
const overrides = new Map<string, { value: number; until: number; }>();

let timer: ReturnType<typeof setTimeout> | null = null;
let polling = false;

async function poll() {
    timer = null;
    if (!Native || polling) return;
    polling = true;
    try {
        const wantLevels = levelListeners.size > 0;
        const res = await Native.getState(wantLevels, paramsVersion);
        const statusChanged = res.status.ok !== store.status.ok || res.status.error !== store.status.error;
        store.status = res.status;

        if (res.params) {
            paramsVersion = res.paramsVersion;
            store.params = res.params;
            applyOverrides();
        }
        if (res.params || statusChanged) paramListeners.forEach(l => l());

        store.levels = res.status.ok ? res.levels : null;
        if (wantLevels) levelListeners.forEach(l => l(store.levels));
    } catch { } finally {
        polling = false;
        schedule();
    }
}

function schedule() {
    if (timer || (!paramListeners.size && !levelListeners.size)) return;
    timer = setTimeout(poll, levelListeners.size ? 50 : 500);
}

export function useVMParams() {
    const [, setN] = useState(0);
    useEffect(() => {
        const l = () => setN(n => n + 1);
        paramListeners.add(l);
        schedule();
        return () => { paramListeners.delete(l); };
    }, []);
    return store;
}

export function subscribeLevels(cb: (levels: VMLevels | null) => void) {
    levelListeners.add(cb);
    schedule();
    return () => { levelListeners.delete(cb); };
}

// ---------- reading / writing values ----------

const path = (kind: Kind, i: number, key: string) => `${kind === "strip" ? "Strip" : "Bus"}[${i}].${key}`;

function rawValues(kind: Kind, i: number) {
    return store.params?.[kind === "strip" ? "strips" : "buses"][i];
}

export function getNum(kind: Kind, i: number, key: string, fallback = 0) {
    const v = rawValues(kind, i)?.[key];
    return typeof v === "number" ? v : fallback;
}

export function getStr(kind: Kind, i: number, key: string) {
    const v = rawValues(kind, i)?.[key];
    return typeof v === "string" ? v : "";
}

export function has(kind: Kind, i: number, key: string) {
    return typeof rawValues(kind, i)?.[key] === "number";
}

function applyOverrides() {
    const now = Date.now();
    for (const [p, o] of overrides) {
        if (o.until < now) { overrides.delete(p); continue; }
        const m = /^(Strip|Bus)\[(\d)\]\.(.+)$/.exec(p);
        const vals = m && store.params?.[m[1] === "Strip" ? "strips" : "buses"][Number(m[2])];
        if (vals) vals[m![3]] = o.value;
    }
}

const pending = new Map<string, number>();
let flushQueued = false;

export function setValue(kind: Kind, i: number, key: string, value: number) {
    const p = path(kind, i, key);
    const vals = rawValues(kind, i);
    if (vals) vals[key] = value;
    overrides.set(p, { value, until: Date.now() + 800 });
    paramListeners.forEach(l => l());

    // Batch rapid drags into at most one write per frame per parameter
    pending.set(p, value);
    if (!flushQueued) {
        flushQueued = true;
        requestAnimationFrame(() => {
            flushQueued = false;
            for (const [name, v] of pending) Native?.setParam(name, v);
            pending.clear();
        });
    }
}

export const toggle = (kind: Kind, i: number, key: string) => setValue(kind, i, key, getNum(kind, i, key) ? 0 : 1);

// ---------- names ----------

const VIRTUAL_NAMES: Record<number, string[]> = {
    1: ["Voicemeeter VAIO"],
    2: ["Voicemeeter VAIO", "Voicemeeter AUX"],
    3: ["Voicemeeter VAIO", "Voicemeeter AUX", "Voicemeeter VAIO3"]
};

export function stripName(i: number) {
    const label = getStr("strip", i, "Label");
    if (label) return label;
    const hw = store.params?.hwStrips ?? 0;
    return i < hw ? `Stereo Input ${i + 1}` : (VIRTUAL_NAMES[store.status.type ?? 2]?.[i - hw] ?? `Virtual Input ${i - hw + 1}`);
}

export function busName(i: number) {
    return getStr("bus", i, "Label") || store.params?.busNames[i] || `Bus ${i + 1}`;
}

export const TYPE_NAMES: Record<number, string> = { 1: "Voicemeeter", 2: "Voicemeeter Banana", 3: "Voicemeeter Potato" };

// ---------- levels ----------

export const toDb = (v: number | null) => (v && v > 0 ? 20 * Math.log10(v) : -Infinity);
export const METER_MIN_DB = -60;
export const METER_MAX_DB = 12;
export const dbToFrac = (db: number) => Math.max(0, Math.min(1, (db - METER_MIN_DB) / (METER_MAX_DB - METER_MIN_DB)));
