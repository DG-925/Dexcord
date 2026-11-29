/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Fader, Knob, LevelMeter, Toggle } from "./controls";
import {
    CallMember, getCallMembers, getMic, getOutput, memberLevelSource, members, mic, MIC_MIN_DB, micLevelSource,
    output, thresholdMarker, useAudioStores
} from "./discordAudio";

const pct = (v: number) => `${Math.round(v)}%`;
const fmtPan = (v: number) => Math.abs(v) < 0.05 ? "Center" : `${v < 0 ? "L" : "R"} ${Math.round(Math.abs(v) * 100)}`;

function DeviceSelect({ label, value, devices, onChange }: {
    label: string; value: string; devices: { id: string; name: string; }[]; onChange(id: string): void;
}) {
    return (
        <select className="vc-vm-select" aria-label={label} value={value} onChange={e => onChange(e.currentTarget.value)} title={devices.find(d => d.id === value)?.name}>
            {devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
    );
}

function MicColumn() {
    const m = getMic();
    const vad = m.mode === "VOICE_ACTIVITY";
    const manual = vad && !m.autoThreshold;

    return (
        <section className="vc-vm-col vc-vm-col-you" aria-label="Your microphone">
            <header className="vc-vm-col-head">
                <div className="vc-vm-col-name">Your mic</div>
                <DeviceSelect label="Input device" value={m.deviceId} devices={m.devices} onChange={mic.setDevice} />
            </header>

            <div className="vc-vm-col-body">
                <div className="vc-vm-field">
                    <div className="vc-vm-field-head">
                        <span>Sensitivity</span>
                        {vad
                            ? <Toggle label={m.autoThreshold ? "Auto" : `${Math.round(m.threshold)} dB`} tone="plain" on={m.autoThreshold} onClick={() => mic.setAutoThreshold(!m.autoThreshold)} title="Auto: let Discord pick the threshold" />
                            : <span>Push to talk</span>}
                    </div>
                    {manual && (
                        <input
                            className="vc-vm-range"
                            type="range"
                            min={MIC_MIN_DB}
                            max={0}
                            step={1}
                            value={Math.round(m.threshold)}
                            aria-label="Sensitivity threshold"
                            onChange={e => mic.setThreshold(Number(e.currentTarget.value))}
                        />
                    )}
                </div>

                <div className="vc-vm-field">
                    <div className="vc-vm-field-head"><span>Processing</span></div>
                    <div className="vc-vm-chip-grid">
                        <Toggle label="Krisp" tone="plain" on={m.krisp} onClick={() => mic.setKrisp(!m.krisp)} title="Krisp noise cancellation" />
                        <Toggle label="Noise" tone="plain" on={m.noiseSuppression} onClick={() => mic.setNoiseSuppression(!m.noiseSuppression)} title="Standard noise suppression" />
                        <Toggle label="Echo" tone="plain" on={m.echoCancellation} onClick={() => mic.setEchoCancellation(!m.echoCancellation)} title="Echo cancellation" />
                        <Toggle label="Auto gain" tone="plain" on={m.autoGain} onClick={() => mic.setAutoGain(!m.autoGain)} title="Automatic gain control" />
                    </div>
                </div>
            </div>

            <Fader
                label="Input"
                value={m.volume}
                min={0} max={100} def={100} step={1} wheelStep={2}
                format={pct}
                onChange={mic.setVolume}
                meter={<LevelMeter source={micLevelSource} variant="mic" marker={manual ? thresholdMarker(m.threshold) : null} />}
            />

            <div className="vc-vm-col-foot vc-vm-foot-2">
                <Toggle label="Mute" tone="mute" on={m.selfMute} onClick={mic.toggleMute} />
                <Toggle label="Deafen" tone="mute" on={m.selfDeaf} onClick={mic.toggleDeaf} />
            </div>
        </section>
    );
}

function OutputColumn() {
    const o = getOutput();
    return (
        <section className="vc-vm-col vc-vm-col-you" aria-label="Your output">
            <header className="vc-vm-col-head">
                <div className="vc-vm-col-name">Output</div>
                <DeviceSelect label="Output device" value={o.deviceId} devices={o.devices} onChange={output.setDevice} />
            </header>

            <div className="vc-vm-col-body vc-vm-center">
                <Knob label="Duck other apps" value={o.attenuation} min={0} max={100} digits={0} format={pct} onChange={output.setDucking} />
            </div>

            <Fader label="Output" value={o.volume} min={0} max={200} def={100} step={1} wheelStep={5} format={pct} onChange={output.setVolume} />

            <div className="vc-vm-col-foot" />
        </section>
    );
}

function MemberColumn({ m }: { m: CallMember; }) {
    const status = m.selfDeaf ? "Deafened" : m.selfMute ? "Muted" : m.speaking ? "Speaking" : "";
    return (
        <section className={`vc-vm-col vc-vm-col-member${m.speaking ? " vc-vm-speaking" : ""}`} aria-label={m.name}>
            <header className="vc-vm-col-head vc-vm-member-head">
                <img className="vc-vm-avatar" src={m.avatar} alt="" />
                <div className="vc-vm-col-name" title={m.name}>{m.name}</div>
                <div className={`vc-vm-member-status${m.speaking ? " vc-vm-on" : ""}`}>{status || " "}</div>
            </header>

            <div className="vc-vm-col-body vc-vm-center">
                <Knob label="Pan" value={m.pan} min={-1} max={1} def={0} digits={2} format={fmtPan} onChange={v => members.setPan(m.id, v)} />
            </div>

            <Fader
                label="Volume"
                value={m.volume}
                min={0} max={200} def={100} step={1} wheelStep={5}
                format={pct}
                onChange={v => members.setVolume(m.id, v)}
                meter={<LevelMeter source={memberLevelSource(m.id)} variant="mic" />}
            />

            <div className="vc-vm-col-foot">
                <Toggle label="Mute" tone="mute" on={m.muted} onClick={() => members.toggleMute(m.id)} title="Mute for you only" />
            </div>
        </section>
    );
}

export function DiscordMixer() {
    useAudioStores();
    const people = getCallMembers();

    return (
        <div className="vc-vm-mixer">
            <div className="vc-vm-group">
                <h4>You</h4>
                <div className="vc-vm-cols">
                    <MicColumn />
                    <OutputColumn />
                </div>
            </div>
            <div className="vc-vm-group vc-vm-people">
                <h4>People in the call{people.length ? ` · ${people.length}` : ""}</h4>
                {people.length
                    ? <div className="vc-vm-cols vc-vm-scroll">{people.map(m => <MemberColumn key={m.id} m={m} />)}</div>
                    : <p className="vc-vm-muted vc-vm-people-empty">Join a voice channel to mix everyone here.</p>}
            </div>
        </div>
    );
}
