/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Runs in Discord's main (Electron) process, so it can touch the real caches and window.
import { execFile } from "child_process";
import { app, IpcMainInvokeEvent } from "electron";

export interface LagStats {
    ramMB: number;
    cpuPercent: number;
    cacheMB: number;
}

export interface ProcessInfo {
    label: string;
    ramMB: number;
    cpuPercent: number;
}

export async function getStats(e: IpcMainInvokeEvent): Promise<LagStats> {
    const metrics = app.getAppMetrics();
    // workingSetSize is in KB
    const ramKB = metrics.reduce((sum, m) => sum + (m.memory?.workingSetSize ?? 0), 0);
    const cpu = metrics.reduce((sum, m) => sum + (m.cpu?.percentCPUUsage ?? 0), 0);

    let cacheBytes = 0;
    try {
        cacheBytes = await e.sender.session.getCacheSize();
    } catch { }

    return {
        ramMB: ramKB / 1024,
        cpuPercent: cpu,
        cacheMB: cacheBytes / 1024 / 1024
    };
}

const SERVICE_NAMES: Record<string, string> = {
    "network.mojom.NetworkService": "Network",
    "audio.mojom.AudioService": "Audio",
    "video_capture.mojom.VideoCaptureService": "Camera / screen capture",
    "storage.mojom.StorageService": "Storage",
    "data_decoder.mojom.DataDecoderService": "Data decoder",
};

// RAM / CPU per Discord process, biggest first.
export function getProcessBreakdown(e: IpcMainInvokeEvent): ProcessInfo[] {
    const myPid = e.sender.getOSProcessId();

    return app.getAppMetrics()
        .map(m => {
            let label: string;
            if (m.pid === myPid) label = "Main window (chat, UI, voice)";
            else if (m.type === "Browser") label = "Discord core";
            else if (m.type === "GPU") label = "GPU";
            else if (m.type === "Utility") label = SERVICE_NAMES[m.serviceName ?? ""] ?? m.name ?? m.serviceName ?? "Utility";
            else if (m.type === "Tab") label = "Other window (popout / overlay)";
            else label = m.name ?? m.type;

            return {
                label,
                ramMB: (m.memory?.workingSetSize ?? 0) / 1024,
                cpuPercent: m.cpu?.percentCPUUsage ?? 0
            };
        })
        .sort((a, b) => b.ramMB - a.ramMB);
}

// Clears Discord's disk caches. Never touches localStorage / IndexedDB / cookies,
// so you stay logged in. "deep" also wipes the GPU shader cache, CacheStorage and service workers.
export async function clearCache(e: IpcMainInvokeEvent, deep: boolean): Promise<number> {
    const ses = e.sender.session;

    let before = 0;
    try { before = await ses.getCacheSize(); } catch { }

    await ses.clearCache();
    try { await ses.clearCodeCaches({}); } catch { }
    try { await ses.clearHostResolverCache(); } catch { }

    if (deep) {
        await ses.clearStorageData({
            storages: ["shadercache", "cachestorage", "serviceworkers"]
        });
    }

    let after = 0;
    try { after = await ses.getCacheSize(); } catch { }

    return Math.max(0, before - after) / 1024 / 1024;
}

const totalRamMB = () => app.getAppMetrics().reduce((sum, m) => sum + (m.memory?.workingSetSize ?? 0), 0) / 1024;

// Asks Windows to page out memory Discord isn't actively using (what "RAM cleaner" tools do).
// Process ids come from Electron, so they're always plain numbers.
function trimWorkingSets(pids: number[]) {
    if (process.platform !== "win32" || !pids.length) return Promise.resolve();
    const script = [
        "$t = Add-Type -Name W -Namespace AntiLag -PassThru -MemberDefinition '[DllImport(\"psapi.dll\")] public static extern bool EmptyWorkingSet(IntPtr h);'",
        `foreach ($id in @(${pids.map(Number).join(",")})) { try { [void]$t::EmptyWorkingSet((Get-Process -Id $id -ErrorAction Stop).Handle) } catch {} }`
    ].join("; ");

    return new Promise<void>(resolve => {
        execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, timeout: 20_000 }, () => resolve());
    });
}

export interface FreeRamResult {
    beforeMB: number;
    afterMB: number;
}

// Forces a full JavaScript garbage collection in the Discord window (via the DevTools protocol),
// purges V8's caches, then trims every Discord process's working set.
export async function freeRam(e: IpcMainInvokeEvent): Promise<FreeRamResult> {
    const beforeMB = totalRamMB();
    const dbg = e.sender.debugger;
    let attachedHere = false;

    try {
        if (!dbg.isAttached()) {
            dbg.attach("1.3");
            attachedHere = true;
        }
        await dbg.sendCommand("HeapProfiler.collectGarbage");
        try { await dbg.sendCommand("Memory.forciblyPurgeJavaScriptMemory"); } catch { }
    } catch { } finally {
        if (attachedHere) try { dbg.detach(); } catch { }
    }

    await trimWorkingSets(app.getAppMetrics().map(m => m.pid));
    await new Promise(r => setTimeout(r, 750));

    return { beforeMB, afterMB: totalRamMB() };
}

let originalThrottling: boolean | null = null;

// Discord turns off Chromium's background throttling, so it keeps running at full
// speed while minimized. Turning it back on lets Chromium slow down timers and
// rendering while the window is hidden.
export function setBackgroundThrottling(e: IpcMainInvokeEvent, enabled: boolean) {
    const wc = e.sender;
    if (originalThrottling === null) {
        try { originalThrottling = wc.getBackgroundThrottling(); } catch { originalThrottling = false; }
    }
    wc.setBackgroundThrottling(enabled ? true : originalThrottling);
}
