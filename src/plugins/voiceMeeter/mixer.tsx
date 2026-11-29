/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, useState } from "@webpack/common";

import { DiscordMixer } from "./builtin";
import { Fader, Knob, Meter, Pad, Toggle } from "./controls";
import { settings } from "./settings";
import { busName, getNum, getStr, has, setValue, store, stripName, toggle, TYPE_NAMES, useVMParams } from "./store";

type PadMode = "color" | "fx" | "pos";

const PAD_MODES: Record<PadMode, { title: string; subtitle: string; x: string; y: string; }> = {
    color: { title: "VOICE", subtitle: "Color Panel", x: "Color_x", y: "Color_y" },
    fx: { title: "MODULATION", subtitle: "Fx Panel", x: "fx_x", y: "fx_y" },
    pos: { title: "POSITION", subtitle: "3D Panel", x: "Pan_x", y: "Pan_y" }
};

function HardwarePad({ index }: { index: number; }) {
    const [mode, setMode] = useState<PadMode>("color");
    const m = PAD_MODES[mode];

    return (
        <div className="vc-vm-block">
            <div className="vc-vm-segment" role="tablist" aria-label="Intellipan mode">
                {(Object.keys(PAD_MODES) as PadMode[]).map(k => (
                    <button key={k} role="tab" aria-selected={k === mode} className={k === mode ? "vc-vm-on" : ""} onClick={() => setMode(k)}>
                        {PAD_MODES[k].subtitle.replace(" Panel", "")}
                    </button>
                ))}
            </div>
            <Pad
                title={m.title}
                subtitle={m.subtitle}
                x={getNum("strip", index, m.x)}
                y={getNum("strip", index, m.y)}
                xRange={[-0.5, 0.5]}
                yRange={[0, 1]}
                def={[0, 0]}
                onChange={(x, y) => { setValue("strip", index, m.x, x); setValue("strip", index, m.y, y); }}
            >
                {mode === "color" && <div className="vc-vm-pad-axis"><span>Lo</span><span>brightness</span><span>Hi</span></div>}
                {mode === "pos" && <div className="vc-vm-pad-axis"><span>L</span><span /><span>R</span></div>}
            </Pad>
        </div>
    );
}

function Routing({ kind, index }: { kind: "strip"; index: number; }) {
    return (
        <div className="vc-vm-routing">
            {(store.params?.busNames ?? []).map(b => (
                <Toggle key={b} label={b} on={!!getNum(kind, index, b)} onClick={() => toggle(kind, index, b)} title={`Send to ${b}`} />
            ))}
        </div>
    );
}

function StripColumn({ index }: { index: number; }) {
    const isHw = index < (store.params?.hwStrips ?? 0);
    const device = getStr("strip", index, "device");

    return (
        <section className="vc-vm-col vc-vm-strip" aria-label={stripName(index)}>
            <header className="vc-vm-col-head">
                <div className="vc-vm-col-name">{stripName(index)}</div>
                <div className="vc-vm-col-device" title={device}>{device || (isHw ? "No device selected" : "Virtual input")}</div>
            </header>

            {isHw ? (
                <>
                    <HardwarePad index={index} />
                    <div className="vc-vm-knobs">
                        <Knob label="Comp." value={getNum("strip", index, "Comp")} min={0} max={10} onChange={v => setValue("strip", index, "Comp", v)} />
                        <Knob label="Gate" value={getNum("strip", index, "Gate")} min={0} max={10} onChange={v => setValue("strip", index, "Gate", v)} />
                    </div>
                </>
            ) : (
                <>
                    <div className="vc-vm-knobs vc-vm-eq">
                        <Knob label="Treble" value={getNum("strip", index, "EQGain3")} min={-12} max={12} onChange={v => setValue("strip", index, "EQGain3", v)} />
                        <Knob label="Mid" value={getNum("strip", index, "EQGain2")} min={-12} max={12} onChange={v => setValue("strip", index, "EQGain2", v)} />
                        <Knob label="Bass" value={getNum("strip", index, "EQGain1")} min={-12} max={12} onChange={v => setValue("strip", index, "EQGain1", v)} />
                    </div>
                    <Pad
                        title="Front"
                        subtitle="Rear"
                        x={getNum("strip", index, "Pan_x")}
                        y={getNum("strip", index, "Pan_y")}
                        xRange={[-0.5, 0.5]}
                        yRange={[-0.5, 0.5]}
                        def={[0, 0]}
                        onChange={(x, y) => { setValue("strip", index, "Pan_x", x); setValue("strip", index, "Pan_y", y); }}
                    >
                        <div className="vc-vm-pad-axis"><span>L</span><span /><span>R</span></div>
                    </Pad>
                </>
            )}

            <div className="vc-vm-fader-row">
                <Fader label="Gain" value={getNum("strip", index, "Gain")} onChange={v => setValue("strip", index, "Gain", v)} meter={<Meter kind="strip" index={index} />} />
                <Routing kind="strip" index={index} />
            </div>

            <div className="vc-vm-buttons">
                <Toggle label="mono" tone="plain" on={!!getNum("strip", index, "Mono")} onClick={() => toggle("strip", index, "Mono")} />
                <Toggle label="solo" tone="solo" on={!!getNum("strip", index, "Solo")} onClick={() => toggle("strip", index, "Solo")} />
                <Toggle label="Mute" tone="mute" on={!!getNum("strip", index, "Mute")} onClick={() => toggle("strip", index, "Mute")} />
            </div>
        </section>
    );
}

function BusColumn({ index }: { index: number; }) {
    const device = getStr("bus", index, "device");
    return (
        <section className="vc-vm-col vc-vm-bus" aria-label={`Bus ${busName(index)}`}>
            <header className="vc-vm-col-head">
                <div className="vc-vm-col-name">{busName(index)}</div>
                <div className="vc-vm-col-device" title={device}>{device || (store.params?.busNames[index]?.startsWith("B") ? "Virtual" : "—")}</div>
            </header>
            <div className="vc-vm-buttons vc-vm-buttons-col">
                <Toggle label="mono" tone="plain" on={!!getNum("bus", index, "Mono")} onClick={() => toggle("bus", index, "Mono")} />
                {has("bus", index, "EQ.on") && (
                    <Toggle label="EQ" tone="plain" on={!!getNum("bus", index, "EQ.on")} onClick={() => toggle("bus", index, "EQ.on")} />
                )}
                <Toggle label="Mute" tone="mute" on={!!getNum("bus", index, "Mute")} onClick={() => toggle("bus", index, "Mute")} />
            </div>
            <Fader label="Gain" value={getNum("bus", index, "Gain")} onChange={v => setValue("bus", index, "Gain", v)} meter={<Meter kind="bus" index={index} />} />
        </section>
    );
}

function VoicemeeterMixer() {
    const { status, params } = useVMParams();

    if (!status.ok || !params) {
        return (
            <div className="vc-vm-empty">
                <p>{status.error ?? "Connecting to Voicemeeter…"}</p>
                <p className="vc-vm-muted">Open Voicemeeter and this window will connect on its own.</p>
            </div>
        );
    }

    const strips = params.strips.map((_, i) => i);
    const hw = strips.filter(i => i < params.hwStrips);
    const virt = strips.filter(i => i >= params.hwStrips);

    return (
        <div className="vc-vm-mixer">
            <div className="vc-vm-group">
                <h4>Hardware inputs</h4>
                <div className="vc-vm-cols">{hw.map(i => <StripColumn key={i} index={i} />)}</div>
            </div>
            <div className="vc-vm-group">
                <h4>Virtual inputs</h4>
                <div className="vc-vm-cols">{virt.map(i => <StripColumn key={i} index={i} />)}</div>
            </div>
            <div className="vc-vm-group vc-vm-master">
                <h4>Master section</h4>
                <div className="vc-vm-cols">{params.buses.map((_, i) => <BusColumn key={i} index={i} />)}</div>
            </div>
        </div>
    );
}

type Tab = "discord" | "voicemeeter";

function MixerRoot() {
    const { voicemeeter } = settings.use(["voicemeeter"]);
    const [tab, setTab] = useState<Tab>("discord");
    const current = voicemeeter ? tab : "discord";

    return (
        <div className="vc-vm-root">
            {voicemeeter && (
                <div className="vc-vm-tabs" role="tablist">
                    <button role="tab" aria-selected={current === "discord"} className={current === "discord" ? "vc-vm-on" : ""} onClick={() => setTab("discord")}>Discord</button>
                    <button role="tab" aria-selected={current === "voicemeeter"} className={current === "voicemeeter" ? "vc-vm-on" : ""} onClick={() => setTab("voicemeeter")}>
                        {TYPE_NAMES[store.status.type ?? 0] ?? "Voicemeeter"}
                    </button>
                </div>
            )}
            {current === "discord" ? <DiscordMixer /> : <VoicemeeterMixer />}
        </div>
    );
}

export function openMixer() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="xxl"
            title="Voice Mixer"
            subtitle="Changes apply instantly. Double-click any fader or knob to reset it."
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <ErrorBoundary>
                <MixerRoot />
            </ErrorBoundary>
        </Modal>
    ));
}
