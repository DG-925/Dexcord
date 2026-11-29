/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { SelectedChannelStore } from "@webpack/common";

import { doClearCache, fmtMB, logger, Native } from "./features";
import { settings } from "./settings";

// ---------- Lag meter: main-thread freezes (long tasks) ----------

const FREEZE_MS = 100;
const SUMMARY_MS = 5 * 60_000;
export const HISTORY_MS = 30 * 60_000;
// Freezes in the first minute after Discord loads are just Discord starting up
const STARTUP_MS = 60_000;

export interface Freeze { at: number; ms: number; startup: boolean; }

let freezes: Freeze[] = [];
let observer: PerformanceObserver | null = null;

export function startLagMeter() {
    if (observer) return;
    try {
        observer = new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
                if (entry.duration < FREEZE_MS) continue;
                freezes.push({
                    at: performance.timeOrigin + entry.startTime,
                    ms: entry.duration,
                    startup: entry.startTime < STARTUP_MS
                });
            }
            const cutoff = Date.now() - HISTORY_MS;
            freezes = freezes.filter(f => f.at >= cutoff);
        });
        observer.observe({ type: "longtask", buffered: true });
    } catch (e) {
        logger.error("Lag meter not supported", e);
        observer = null;
    }
}

export function stopLagMeter() {
    observer?.disconnect();
    observer = null;
    freezes = [];
}

export const getFreezes = () => freezes;

export function getLagSummary() {
    const cutoff = Date.now() - SUMMARY_MS;
    const recent = freezes.filter(f => f.at >= cutoff);
    return {
        count: recent.length,
        startupCount: recent.filter(f => f.startup).length,
        worstMs: recent.reduce((max, f) => Math.max(max, f.ms), 0)
    };
}

// ---------- RAM / CPU history for the dashboard ----------

export interface Sample { at: number; ramMB: number; cpuPercent: number; }

let samples: Sample[] = [];
let sampleTimer: ReturnType<typeof setInterval> | null = null;

async function takeSample() {
    if (!Native) return;
    const { ramMB, cpuPercent } = await Native.getStats();
    const now = Date.now();
    samples.push({ at: now, ramMB, cpuPercent });
    samples = samples.filter(s => s.at >= now - HISTORY_MS);
}

export const getSamples = () => samples;
export const getLatestSample = () => samples.at(-1) ?? null;

export function startSampler() {
    if (sampleTimer) return;
    takeSample().catch(() => { });
    sampleTimer = setInterval(() => takeSample().catch(() => { }), 5000);
}

export function stopSampler() {
    if (sampleTimer) clearInterval(sampleTimer);
    sampleTimer = null;
    samples = [];
}

// ---------- Activity tracking + auto reload ----------

let lastActivity = Date.now();
const markActive = () => { lastActivity = Date.now(); };
const ACTIVITY_EVENTS = ["keydown", "mousedown", "mousemove", "wheel", "focus"] as const;

let autoReloadTimer: ReturnType<typeof setInterval> | null = null;

async function checkAutoReload() {
    const s = settings.store;
    if (!s.autoReload || !Native) return;

    if (Date.now() - lastActivity < s.autoReloadIdleMinutes * 60_000) return;
    if (SelectedChannelStore.getVoiceChannelId()) return; // never drop a call

    const { ramMB } = await Native.getStats();
    if (ramMB < s.autoReloadMB) return;

    logger.info(`Auto-reloading: RAM ${fmtMB(ramMB)} > ${s.autoReloadMB} MB and idle`);
    location.reload();
}

export function startAutoReload() {
    for (const ev of ACTIVITY_EVENTS) window.addEventListener(ev, markActive, { passive: true, capture: true });
    autoReloadTimer = setInterval(() => checkAutoReload().catch(e => logger.error("Auto reload check failed", e)), 60_000);
}

export function stopAutoReload() {
    for (const ev of ACTIVITY_EVENTS) window.removeEventListener(ev, markActive, { capture: true });
    if (autoReloadTimer) clearInterval(autoReloadTimer);
    autoReloadTimer = null;
}

// ---------- Scheduled cache clean ----------

let cleanTimer: ReturnType<typeof setInterval> | null = null;

export function stopScheduledClean() {
    if (cleanTimer) clearInterval(cleanTimer);
    cleanTimer = null;
}

export function restartScheduledClean() {
    stopScheduledClean();
    const hours = settings.store.autoCleanHours;
    if (!hours || hours <= 0) return;
    cleanTimer = setInterval(() => doClearCache(false, true), hours * 3_600_000);
}
