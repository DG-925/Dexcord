/*
 * Vencord, a Discord client mod
 * Copyright (c) 2024 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { UserAreaButton, UserAreaRenderProps } from "@api/UserArea";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { showToast, useEffect, UserStore, useState, VoiceActions } from "@webpack/common";

// Only these Discord accounts can see or use this plugin
const ALLOWED_USERS = new Set(["1320756636159316008"]);

const isAllowed = () => ALLOWED_USERS.has(UserStore.getCurrentUser()?.id ?? "");

let faking = false;
const listeners = new Set<() => void>();

const settings = definePluginSettings({
    keybind: {
        type: OptionType.STRING,
        description: "Shortcut to turn Fake Deafen on and off while Discord is focused, e.g. F9 or Ctrl+D.",
        default: "F9"
    },
    showMuted: {
        type: OptionType.BOOLEAN,
        description: "Show you as muted to others while it's on.",
        default: true
    },
    showDeafened: {
        type: OptionType.BOOLEAN,
        description: "Show you as deafened to others while it's on.",
        default: true
    },
    hideCamera: {
        type: OptionType.BOOLEAN,
        description: "Show your camera as off to others while it's on.",
        default: false
    }
});

// Deafening and undeafening makes Discord send your voice state again, now with the faked values
function resendVoiceState() {
    VoiceActions.toggleSelfDeaf();
    setTimeout(() => VoiceActions.toggleSelfDeaf(), 250);
}

function toggle() {
    if (!isAllowed()) return;
    faking = !faking;
    resendVoiceState();
    listeners.forEach(l => l());
    showToast({ text: faking ? "Fake Deafen on" : "Fake Deafen off" });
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

function DeafenIcon({ className }: { className?: string; }) {
    return (
        <svg className={className} width="20" height="20" viewBox="0 0 24 24">
            <path fill="currentColor" d="M12 3a9 9 0 0 0-9 9v7a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2H5v-1a7 7 0 0 1 14 0v1h-1a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-7a9 9 0 0 0-9-9Z" />
            <path fill="currentColor" d="M3.3 2.3a1 1 0 0 0-1.4 1.4l18 18a1 1 0 0 0 1.4-1.4l-18-18Z" />
        </svg>
    );
}

function FakeDeafenButton({ iconForeground, hideTooltips, nameplate }: UserAreaRenderProps) {
    const [on, setOn] = useState(faking);

    useEffect(() => {
        const l = () => setOn(faking);
        listeners.add(l);
        return () => { listeners.delete(l); };
    }, []);

    if (!isAllowed()) return null;

    return (
        <UserAreaButton
            tooltipText={hideTooltips ? undefined : `Fake Deafen ${on ? "on" : "off"} (${settings.store.keybind})`}
            icon={<DeafenIcon className={iconForeground} />}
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
    authors: [Devs.viciouscal],
    tags: ["Voice"],
    dependencies: ["UserAreaAPI"],
    settings,

    // Hidden from the plugin list for everyone except the allowed accounts
    get hidden() {
        return !isAllowed();
    },

    patches: [
        {
            // The voice state Discord sends about you
            find: "}voiceStateUpdate(",
            replacement: {
                match: /self_mute:([^,]+),self_deaf:([^,]+),self_video:([^,]+)/,
                replace: "self_mute:$self.spoof($1,'mute'),self_deaf:$self.spoof($2,'deaf'),self_video:$self.spoof($3,'video')"
            }
        },
        {
            // The mute and deafen state sent to the voice server
            find: ".isSelfDeaf(),!1]:[",
            all: true,
            replacement: {
                match: /\[(!\i\.\i\.isSupported\(\)\|\|\i\.\i\.isSelfMute\(\)\|\|\i\.\i\.isSelfMutedTemporarily\(\)),(\i\.\i)\.isSelfDeaf\(\),!1\]:\[/,
                replace: "[$self.spoof($1,'mute'),$self.spoof($2.isSelfDeaf(),'deaf'),!1]:["
            }
        }
    ],

    spoof(real: boolean, kind: "mute" | "deaf" | "video") {
        if (!faking || !isAllowed()) return real;
        if (kind === "mute") return settings.store.showMuted || real;
        if (kind === "deaf") return settings.store.showDeafened || real;
        return settings.store.hideCamera ? false : real;
    },

    userAreaButton: {
        icon: DeafenIcon,
        render: props => <FakeDeafenButton {...props} />
    },

    start() {
        document.addEventListener("keydown", onKeyDown);
    },

    stop() {
        document.removeEventListener("keydown", onKeyDown);
        if (faking) {
            faking = false;
            resendVoiceState();
        }
    }
});
