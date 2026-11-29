/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChildProcess, execFile, spawn } from "child_process";
import { createHash } from "crypto";
import { app, IpcMainInvokeEvent } from "electron";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { join } from "path";

import { HELPER_CSHARP } from "./helper";

export interface VMStatus { ok: boolean; type?: number; error?: string; }
export type StereoLevel = [number | null, number | null];
export interface VMLevels { strips: StereoLevel[]; buses: StereoLevel[]; }
export type VMValues = Record<string, number | string | null>;
export interface VMParams { hwStrips: number; busNames: string[]; strips: VMValues[]; buses: VMValues[]; }

export interface VMState {
    status: VMStatus;
    params: VMParams | null;
    paramsVersion: number;
    levels: VMLevels | null;
}

const DLL_CANDIDATES = [
    "C:\\Program Files (x86)\\VB\\Voicemeeter\\VoicemeeterRemote64.dll",
    "C:\\Program Files\\VB\\Voicemeeter\\VoicemeeterRemote64.dll"
];
const CSC = join(process.env.WINDIR ?? "C:\\Windows", "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe");

// Only these parameters can be written from the renderer
const SETTABLE = /^(Strip\[\d\]\.(Gain|Mute|Solo|Mono|Comp|Gate|Pan_x|Pan_y|Color_x|Color_y|fx_x|fx_y|EQGain[1-3]|A[1-5]|B[1-3])|Bus\[\d\]\.(Gain|Mute|Mono|EQ\.on))$/;

let child: ChildProcess | null = null;
let starting: Promise<void> | null = null;
let state: VMState = { status: { ok: false, error: "Starting…" }, params: null, paramsVersion: 0, levels: null };

function compileBridge(): Promise<string> {
    const hash = createHash("sha1").update(HELPER_CSHARP).digest("hex").slice(0, 10);
    const dir = join(app.getPath("userData"), "vencord-voicemeeter");
    const exe = join(dir, `bridge-${hash}.exe`);
    if (existsSync(exe)) return Promise.resolve(exe);

    mkdirSync(dir, { recursive: true });
    const src = join(dir, `bridge-${hash}.cs`);
    writeFileSync(src, HELPER_CSHARP);

    return new Promise((resolve, reject) => {
        execFile(CSC, ["-nologo", "-optimize", "-target:exe", `-out:${exe}`, src], { windowsHide: true, timeout: 60_000 }, (err, stdout) => {
            if (err || !existsSync(exe)) reject(new Error(`Couldn't compile the Voicemeeter bridge: ${stdout || err?.message}`));
            else resolve(exe);
        });
    });
}

function handleLine(line: string) {
    let msg: any;
    try { msg = JSON.parse(line); } catch { return; }

    if (msg.t === "status") {
        state.status = { ok: msg.ok, type: msg.type, error: msg.error };
        if (!msg.ok) state.levels = null;
    } else if (msg.t === "params") {
        state.params = { hwStrips: msg.hwStrips, busNames: msg.busNames, strips: msg.strips, buses: msg.buses };
        state.paramsVersion++;
    } else if (msg.t === "levels") {
        state.levels = { strips: msg.strips, buses: msg.buses };
    }
}

async function startBridge() {
    if (process.platform !== "win32") {
        state.status = { ok: false, error: "Voicemeeter only exists on Windows" };
        return;
    }
    const dll = DLL_CANDIDATES.find(p => existsSync(p));
    if (!dll) {
        state.status = { ok: false, error: "Voicemeeter isn't installed" };
        return;
    }

    try {
        const exe = await compileBridge();
        const proc = spawn(exe, [dll], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
        child = proc;

        let buf = "";
        proc.stdout!.setEncoding("utf8");
        proc.stdout!.on("data", (chunk: string) => {
            buf += chunk;
            let nl: number;
            while ((nl = buf.indexOf("\n")) >= 0) {
                handleLine(buf.slice(0, nl).trim());
                buf = buf.slice(nl + 1);
            }
        });
        proc.on("exit", () => {
            if (child === proc) child = null;
            state.status = { ok: false, error: "Voicemeeter bridge stopped" };
        });
        proc.stdin!.on("error", () => { });
    } catch (e: any) {
        state.status = { ok: false, error: e?.message ?? String(e) };
    }
}

function send(cmd: string) {
    if (child?.stdin?.writable) child.stdin.write(cmd + "\n");
}

export function start(_: IpcMainInvokeEvent) {
    if (child || starting) return;
    starting = startBridge().finally(() => { starting = null; });
}

export function stop(_: IpcMainInvokeEvent) {
    child?.kill();
    child = null;
    state = { status: { ok: false, error: "Stopped" }, params: null, paramsVersion: 0, levels: null };
}

// Returns the latest known state and asks the bridge for fresh levels (picked up by the next call)
export function getState(_: IpcMainInvokeEvent, wantLevels: boolean, knownParamsVersion: number) {
    if (wantLevels && state.status.ok) send("L");
    return {
        status: state.status,
        paramsVersion: state.paramsVersion,
        params: knownParamsVersion === state.paramsVersion ? null : state.params,
        levels: wantLevels ? state.levels : null
    };
}

export function setParam(_: IpcMainInvokeEvent, name: string, value: number) {
    if (typeof name !== "string" || !SETTABLE.test(name)) return;
    if (typeof value !== "number" || !Number.isFinite(value)) return;
    send(`S ${name} ${value}`);
}
