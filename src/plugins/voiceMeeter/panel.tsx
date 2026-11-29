/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { LevelMeter, Meter } from "./controls";
import { getMic, mic, micLevelSource, thresholdMarker, useAudioStores } from "./discordAudio";
import { openMixer } from "./mixer";
import { settings } from "./settings";
import { busName, getNum, Kind, stripName, toggle, useVMParams } from "./store";

function GearIcon() {
    return (
        <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden>
            <path
                fill="currentColor"
                d="M19.14 12.94a7.07 7.07 0 0 0 .05-.94 7 7 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.49.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.72 8.48a.5.5 0 0 0 .12.64l2.03 1.58a7 7 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.25.42.49.42h3.8c.24 0 .44-.18.49-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"
            />
        </svg>
    );
}

function MuteButton({ muted, name, onClick }: { muted: boolean; name: string; onClick(): void; }) {
    return (
        <button
            className={`vc-vm-panel-mute${muted ? " vc-vm-on" : ""}`}
            aria-pressed={muted}
            aria-label={`${muted ? "Unmute" : "Mute"} ${name}`}
            title={muted ? `Unmute ${name}` : `Mute ${name}`}
            onClick={onClick}
        >
            M
        </button>
    );
}

function MicRow() {
    useAudioStores();
    const m = getMic();
    const showMarker = m.mode === "VOICE_ACTIVITY" && !m.autoThreshold;
    return (
        <div className="vc-vm-panel-row">
            <span className="vc-vm-panel-name">Mic</span>
            <LevelMeter source={micLevelSource} variant="mic" horizontal marker={showMarker ? thresholdMarker(m.threshold) : null} />
            <MuteButton muted={m.selfMute} name="your mic" onClick={mic.toggleMute} />
        </div>
    );
}

function VMRow({ kind, index, name }: { kind: Kind; index: number; name: string; }) {
    return (
        <div className="vc-vm-panel-row">
            <span className="vc-vm-panel-name" title={name}>{name}</span>
            <Meter kind={kind} index={index} horizontal />
            <MuteButton muted={!!getNum(kind, index, "Mute")} name={`${name} in Voicemeeter`} onClick={() => toggle(kind, index, "Mute")} />
        </div>
    );
}

const parseList = (raw: string) => raw.split(",").map(s => s.trim()).filter(Boolean);

function VoicemeeterRows() {
    const { panelInputs, panelOutputs } = settings.use(["panelInputs", "panelOutputs"]);
    const { status, params } = useVMParams();
    if (!status.ok || !params) return <span className="vc-vm-muted">{status.error ?? "Connecting to Voicemeeter…"}</span>;

    const stripIdx = parseList(panelInputs)
        .map(n => Number(n) - 1)
        .filter(i => Number.isInteger(i) && i >= 0 && i < params.strips.length);
    const busIdx = parseList(panelOutputs)
        .map(name => params.busNames.findIndex(b => b.toLowerCase() === name.toLowerCase()))
        .filter(i => i >= 0);

    return (
        <>
            {stripIdx.map(i => <VMRow key={`s${i}`} kind="strip" index={i} name={stripName(i)} />)}
            {busIdx.map(i => <VMRow key={`b${i}`} kind="bus" index={i} name={`Out ${busName(i)}`} />)}
        </>
    );
}

export function VoicePanel() {
    const { voicemeeter } = settings.use(["voicemeeter"]);
    return (
        <div className="vc-vm-panel">
            <div className="vc-vm-panel-head">
                <span>Voice Mixer</span>
                <button className="vc-vm-panel-gear" onClick={openMixer} aria-label="Open voice mixer" title="Voice mixer">
                    <GearIcon />
                </button>
            </div>
            <MicRow />
            {voicemeeter && <VoicemeeterRows />}
        </div>
    );
}
