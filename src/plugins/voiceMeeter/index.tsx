/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";
import type { ReactNode } from "react";

import { openMixer } from "./mixer";
import { settings } from "./settings";
import { Native } from "./store";

function MixerIcon() {
    return (
        <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
            <path
                fill="currentColor"
                d="M6 3a1 1 0 0 1 1 1v7.2a3 3 0 0 1 0 5.6V20a1 1 0 1 1-2 0v-3.2a3 3 0 0 1 0-5.6V4a1 1 0 0 1 1-1Zm6 0a1 1 0 0 1 1 1v1.2a3 3 0 0 1 0 5.6V20a1 1 0 1 1-2 0v-9.2a3 3 0 0 1 0-5.6V4a1 1 0 0 1 1-1Zm6 0a1 1 0 0 1 1 1v9.2a3 3 0 0 1 0 5.6V20a1 1 0 1 1-2 0v-1.2a3 3 0 0 1 0-5.6V4a1 1 0 0 1 1-1Z"
            />
        </svg>
    );
}

function MixerButton({ compact }: { compact?: boolean; }) {
    return (
        <button
            className={compact ? "vc-vm-row-btn vc-vm-row-btn-compact" : "vc-vm-row-btn"}
            onClick={openMixer}
            aria-label="Open voice mixer"
            title="Voice mixer"
        >
            <MixerIcon />
            {compact && <span>Voice mixer</span>}
        </button>
    );
}

export default definePlugin({
    name: "VoiceMeeter",
    description: "Voice mixer button next to camera and screen share: your mic, output and everyone in the call in one window. Optional Voicemeeter control",
    authors: [Devs.DG],

    settings,

    patchWhenOff: true,
    patches: [
        {
            find: '"RTCConnectionMenu"',
            replacement: [
                {
                    // Wrap the camera / screen share / activity / soundboard row so the mixer button sits at its end
                    match: /(\(0,\i\.jsxs?\)\(\i,\{(?:[^{}]|\{[^{}]*\})*?canGoLive:\i\}\))(?=\])/,
                    replace: "$self.wrapActionRow($1)"
                },
                {
                    // Only matches if the wrap above didn't apply: put a slim mixer button under the row instead
                    match: /canGoLive:\i\}\)(?=\])/,
                    replace: "$&,$self.renderFallbackButton()",
                    noWarn: true
                }
            ]
        }
    ],

    toolboxActions: {
        "Open Voice Mixer": openMixer
    },

    wrapActionRow(row: ReactNode) {
        if (!this.started) return row;
        return (
            <div className="vc-vm-row" key="vc-voicemeeter-row">
                <div className="vc-vm-row-original">{row}</div>
                <ErrorBoundary noop>
                    <MixerButton />
                </ErrorBoundary>
            </div>
        );
    },

    renderFallbackButton() {
        if (!this.started) return null;
        return (
            <ErrorBoundary key="vc-voicemeeter" noop>
                <MixerButton compact />
            </ErrorBoundary>
        );
    },

    start() {
        // The Voicemeeter bridge only runs if you turned it on
        if (settings.store.voicemeeter) Native?.start();
    },

    stop() {
        Native?.stop();
    }
});
