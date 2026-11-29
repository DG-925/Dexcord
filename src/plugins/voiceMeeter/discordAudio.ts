/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { findByPropsLazy, findStoreLazy } from "@webpack";
import { ChannelStore, FluxDispatcher, GuildMemberStore, MediaEngineStore, SelectedChannelStore, useEffect, UserStore, useState, VoiceStateStore } from "@webpack/common";

import type { LevelSource } from "./controls";

// Discord's own audio action creators (the ones the Voice & Video settings page uses), so changes are saved like normal
const AudioActions = findByPropsLazy("setLocalVolume", "setLocalPan", "toggleLocalMute");
const SpeakingStore = findStoreLazy("SpeakingStore");

// ---------- re-render on store changes ----------

export function useAudioStores() {
    const [, setN] = useState(0);
    useEffect(() => {
        const l = () => setN(n => n + 1);
        const stores = [MediaEngineStore, VoiceStateStore, SpeakingStore, SelectedChannelStore] as any[];
        stores.forEach(s => s.addChangeListener(l));
        return () => stores.forEach(s => s.removeChangeListener(l));
    }, []);
}

// ---------- your mic ----------

export const MIC_MIN_DB = -100;
const micFrac = (db: number) => Math.max(0, Math.min(1, (db - MIC_MIN_DB) / -MIC_MIN_DB));

// Adding a "voiceactivity" listener makes Discord's engine emit your mic level (dB, -100 = silence) about every 20 ms
export const micLevelSource: LevelSource = cb => {
    const engine = MediaEngineStore.getMediaEngine() as any;
    const listener = (db: number) => { const f = micFrac(db); cb(f, f); };
    engine.on("voiceactivity", listener);
    return () => engine.removeListener("voiceactivity", listener);
};

export function getMic() {
    const s = MediaEngineStore as any;
    const opts = s.getModeOptions();
    return {
        deviceId: s.getInputDeviceId() as string,
        devices: Object.values(s.getInputDevices() ?? {}) as { id: string; name: string; }[],
        volume: s.getInputVolume() as number,
        mode: s.getMode() as "VOICE_ACTIVITY" | "PUSH_TO_TALK",
        threshold: opts?.threshold as number,
        autoThreshold: !!opts?.autoThreshold,
        noiseSuppression: s.getNoiseSuppression() as boolean,
        krisp: s.getNoiseCancellation() as boolean,
        echoCancellation: s.getEchoCancellation() as boolean,
        autoGain: s.getAutomaticGainControl() as boolean,
        selfMute: s.isSelfMute() as boolean,
        selfDeaf: s.isSelfDeaf() as boolean
    };
}

export const thresholdMarker = (threshold: number) => micFrac(threshold);

export const mic = {
    setDevice: (id: string) => AudioActions.setInputDevice(id),
    setVolume: (v: number) => AudioActions.setInputVolume(v),
    setThreshold: (db: number) => AudioActions.setMode(getMic().mode, { threshold: db, autoThreshold: false }),
    setAutoThreshold: (on: boolean) => AudioActions.setMode(getMic().mode, { autoThreshold: on }),
    setNoiseSuppression: (on: boolean) => AudioActions.setNoiseSuppression(on),
    setKrisp: (on: boolean) => AudioActions.setNoiseCancellation(on),
    setEchoCancellation: (on: boolean) => AudioActions.setEchoCancellation(on),
    setAutoGain: (on: boolean) => AudioActions.setAutomaticGainControl(on),
    toggleMute: () => AudioActions.toggleSelfMute(),
    toggleDeaf: () => AudioActions.toggleSelfDeaf()
};

// ---------- your output ----------

export function getOutput() {
    const s = MediaEngineStore as any;
    return {
        deviceId: s.getOutputDeviceId() as string,
        devices: Object.values(s.getOutputDevices() ?? {}) as { id: string; name: string; }[],
        volume: s.getOutputVolume() as number,
        attenuation: s.getAttenuation() as number,
        attenuateSelf: s.getAttenuateWhileSpeakingSelf() as boolean,
        attenuateOthers: s.getAttenuateWhileSpeakingOthers() as boolean
    };
}

export const output = {
    setDevice: (id: string) => AudioActions.setOutputDevice(id),
    setVolume: (v: number) => AudioActions.setOutputVolume(v),
    // Lowers other apps' volume while people talk
    setDucking: (amount: number) => {
        const o = getOutput();
        AudioActions.setAttenuation(amount, o.attenuateSelf, o.attenuateOthers || amount > 0);
    }
};

// ---------- people in the call ----------

export interface CallMember {
    id: string;
    name: string;
    avatar: string;
    speaking: boolean;
    volume: number;
    pan: number; // -1 (left) .. 1 (right)
    muted: boolean;
    selfMute: boolean;
    selfDeaf: boolean;
}

function panFromLR(left: number, right: number) {
    if (left >= 1 && right < 1) return -(1 - right);
    if (right >= 1 && left < 1) return 1 - left;
    return 0;
}

export function getCallMembers(): CallMember[] {
    const channelId = SelectedChannelStore.getVoiceChannelId();
    if (!channelId) return [];
    const guildId = ChannelStore.getChannel(channelId)?.guild_id ?? null;
    const me = UserStore.getCurrentUser()?.id;
    const engine = MediaEngineStore as any;

    return Object.values(VoiceStateStore.getVoiceStatesForChannel(channelId) ?? {})
        .filter(vs => vs.userId !== me)
        .map(vs => {
            const user = UserStore.getUser(vs.userId);
            const pan = engine.getLocalPan(vs.userId) ?? { left: 1, right: 1 };
            return {
                id: vs.userId,
                name: (guildId && GuildMemberStore.getNick(guildId, vs.userId)) || (user as any)?.globalName || user?.username || "Unknown",
                avatar: user?.getAvatarURL(guildId, 64) ?? "",
                speaking: !!SpeakingStore.isSpeaking(vs.userId),
                volume: engine.getLocalVolume(vs.userId) ?? 100,
                pan: panFromLR(pan.left, pan.right),
                muted: !!engine.isLocalMute(vs.userId),
                selfMute: vs.selfMute,
                selfDeaf: vs.selfDeaf
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
}

export const members = {
    setVolume: (id: string, v: number) => AudioActions.setLocalVolume(id, v),
    setPan: (id: string, pan: number) => AudioActions.setLocalPan(id, pan > 0 ? 1 - pan : 1, pan < 0 ? 1 + pan : 1),
    toggleMute: (id: string) => AudioActions.toggleLocalMute(id)
};

export const inVoice = () => !!SelectedChannelStore.getVoiceChannelId();

// Per-person meter from Discord's SPEAKING events. They carry a voice level (dB) when Discord provides one;
// otherwise the meter works as a speaking light.
const memberSources = new Map<string, LevelSource>();

export function memberLevelSource(userId: string): LevelSource {
    let src = memberSources.get(userId);
    if (src) return src;
    src = cb => {
        const onSpeaking = (e: { userId: string; speakingFlags: number; voiceDb?: number; }) => {
            if (e.userId !== userId) return;
            const f = !e.speakingFlags ? 0 : typeof e.voiceDb === "number" && Number.isFinite(e.voiceDb) ? micFrac(e.voiceDb) : 0.6;
            cb(f, f);
        };
        FluxDispatcher.subscribe("SPEAKING", onSpeaking as any);
        const f = SpeakingStore.isSpeaking(userId) ? 0.6 : 0;
        cb(f, f);
        return () => FluxDispatcher.unsubscribe("SPEAKING", onSpeaking as any);
    };
    memberSources.set(userId, src);
    return src;
}
