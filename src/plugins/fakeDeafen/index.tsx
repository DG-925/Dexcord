/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { playAudio } from "@api/AudioPlayer";
import { ApplicationCommandInputType, sendBotMessage } from "@api/Commands";
import { definePluginSettings } from "@api/Settings";
import { UserAreaButton, UserAreaRenderProps } from "@api/UserArea";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { MediaEngineStore, showToast, useEffect, UserStore, useState, VoiceActions, VoiceStateStore } from "@webpack/common";

// Only these Discord accounts can see or use this plugin
const ALLOWED_USERS = new Set([
    "1320756636159316008",
    "186559931434926080"
]);

const isAllowed = () => ALLOWED_USERS.has(UserStore.getCurrentUser()?.id ?? "");

let active = false;
let voiceManager: { channelId: string | null; forceUpdate(): void; } | null = null;
const listeners = new Set<() => void>();
const debug = { sent: 0, lastMute: false, lastDeaf: false, lastAt: 0, resend: "none" };

const settings = definePluginSettings({
    keybind: {
        type: OptionType.STRING,
        description: "Shortcut to turn Fake Deafen on and off while Discord is focused, e.g. F9 or Ctrl+D.",
        default: "F9"
    },
    fakeDeafen: {
        type: OptionType.BOOLEAN,
        description: "Show you as deafened to others while you can still hear.",
        default: true
    },
    fakeMute: {
        type: OptionType.BOOLEAN,
        description: "Show you as muted to others while Fake Deafen is on.",
        default: true
    }
});

const fakeMute = (real: boolean) => real || active && isAllowed() && settings.store.fakeMute;
const fakeDeaf = (real: boolean) => real || active && isAllowed() && settings.store.fakeDeafen;

// Makes Discord send your voice state again, now with the faked values
function resendVoiceState() {
    const id = UserStore.getCurrentUser()?.id;
    if (!id || !VoiceStateStore.getVoiceStateForUser(id)?.channelId) return;
    if (voiceManager?.channelId) {
        debug.resend = "forceUpdate";
        voiceManager.forceUpdate();
        return;
    }
    debug.resend = "toggleSelfMute";
    VoiceActions.toggleSelfMute();
    setTimeout(() => VoiceActions.toggleSelfMute(), 300);
}

function toggle() {
    if (!isAllowed()) return;
    active = !active;
    playAudio(active ? "deafen" : "undeafen");
    resendVoiceState();
    // Redraws your own mute and deafen icons with the faked state
    MediaEngineStore.emitChange();
    listeners.forEach(l => l());
    showToast({ text: active ? "Fake Deafen on" : "Fake Deafen off" });
}

function matchesKeybind(e: KeyboardEvent) {
    const keys = settings.store.keybind.toLowerCase().split("+").map(k => k.trim());
    const key = keys.find(k => !["ctrl", "control", "shift", "alt"].includes(k));
    return !!key
        && e.key.toLowerCase() === key
        && (e.ctrlKey || e.metaKey) === keys.some(k => k === "ctrl" || k === "control")
        && e.shiftKey === keys.includes("shift")
        && e.altKey === keys.includes("alt");
}

function onKeyDown(e: KeyboardEvent) {
    if (!isAllowed() || !matchesKeybind(e)) return;
    e.preventDefault();
    toggle();
}

function FakeDeafenIcon({ className }: { className?: string; }) {
    return (
        <svg className={className} width="20" height="20" viewBox="0 0 24 24">
            <path
                fill="currentColor"
                d="M12 3a9 9 0 0 0-9 9v7a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2H5v-1a7 7 0 0 1 14 0v1h-1a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-7a9 9 0 0 0-9-9Z"
            />
            {active && <path fill="var(--status-danger)" d="M22.7 2.7a1 1 0 0 0-1.4-1.4l-20 20a1 1 0 1 0 1.4 1.4Z" />}
        </svg>
    );
}

function FakeDeafenButton({ iconForeground, hideTooltips, nameplate }: UserAreaRenderProps) {
    const [on, setOn] = useState(active);

    useEffect(() => {
        const l = () => setOn(active);
        listeners.add(l);
        return () => { listeners.delete(l); };
    }, []);

    if (!isAllowed()) return null;

    return (
        <UserAreaButton
            tooltipText={hideTooltips ? undefined : `Fake Deafen ${on ? "on" : "off"} (${settings.store.keybind})`}
            icon={<FakeDeafenIcon className={iconForeground} />}
            role="switch"
            aria-checked={on}
            redGlow={on}
            plated={nameplate != null}
            onClick={toggle}
        />
    );
}

export default definePlugin({
    name: "FakeDeafen",
    description: "Shows you as deafened to others while you can still hear. Only works for allowed accounts.",
    // Patches based on BRQCord's FakeDeafen (github.com/Qwwc/BRQCord)
    authors: [Devs.viciouscal],
    tags: ["Voice"],
    dependencies: ["UserAreaAPI", "AudioPlayerAPI"],
    settings,

    // Hidden from the plugin list for everyone except the allowed accounts
    get hidden() {
        return !isAllowed();
    },

    patches: [
        {
            // The voice state Discord sends about you
            find: ".PRESENCE_UPDATE,{status:",
            replacement: {
                match: /self_mute:(\i),self_deaf:(\i),self_video:/,
                replace: "self_mute:$self.sendMute($1),self_deaf:$self.sendDeaf($2),self_video:"
            }
        },
        {
            // Keeps a handle on Discord's voice manager so the state can be resent without toggling anything
            find: "computeVoiceFlags(",
            replacement: {
                match: /computeVoiceFlags\((\i),(\i)\){/,
                replace: "$&$self.setVoiceManager(this);"
            }
        },
        {
            // Your own mute and deafen icons, so you can see the faked state
            find: "isSelfMutedTemporarily(),selfDeaf:",
            replacement: {
                match: /selfMute:(\i\.\i\.isSelfMute\(\)\|\|\i\.\i\.isSelfMutedTemporarily\(\)),selfDeaf:(\i\.\i\.isSelfDeaf\(\))/,
                replace: "selfMute:$self.showMute($1),selfDeaf:$self.showDeaf($2)"
            }
        }
    ],

    showMute: fakeMute,
    showDeaf: fakeDeaf,

    sendMute(real: boolean) {
        debug.sent++;
        debug.lastAt = Date.now();
        return debug.lastMute = fakeMute(real);
    },

    sendDeaf(real: boolean) {
        return debug.lastDeaf = fakeDeaf(real);
    },

    setVoiceManager(manager: typeof voiceManager) {
        voiceManager = manager;
    },

    commands: [
        {
            name: "fakedeafen-debug",
            description: "Show what Fake Deafen sent to Discord",
            inputType: ApplicationCommandInputType.BUILT_IN,
            execute: (_, ctx) => {
                if (!isAllowed()) return;
                const id = UserStore.getCurrentUser()?.id;
                const state = id ? VoiceStateStore.getVoiceStateForUser(id) : null;
                sendBotMessage(ctx.channel.id, {
                    content: [
                        `on: ${active}`,
                        `in voice: ${!!state?.channelId}`,
                        `voice manager found: ${!!voiceManager}`,
                        `voice updates sent through the patch: ${debug.sent}`,
                        `last sent: mute=${debug.lastMute} deaf=${debug.lastDeaf}${debug.lastAt ? ` ${Math.round((Date.now() - debug.lastAt) / 1000)}s ago` : ""}`,
                        `last resend method: ${debug.resend}`,
                        `Discord says: selfMute=${state?.selfMute} selfDeaf=${state?.selfDeaf}`
                    ].join("\n")
                });
            }
        }
    ],

    userAreaButton: {
        icon: FakeDeafenIcon,
        render: props => <FakeDeafenButton {...props} />
    },

    start() {
        document.addEventListener("keydown", onKeyDown);
    },

    stop() {
        document.removeEventListener("keydown", onKeyDown);
        if (!active) return;
        active = false;
        resendVoiceState();
        MediaEngineStore.emitChange();
    }
});
