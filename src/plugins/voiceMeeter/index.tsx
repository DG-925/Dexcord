/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";

import { openMixer } from "./mixer";
import { VoicePanel } from "./panel";
import { settings } from "./settings";
import { Native } from "./store";

export default definePlugin({
    name: "VoiceMeeter",
    description: "Built-in voice mixer: mic meter in the voice panel, plus a mixer for your mic, output and everyone in the call. Optional Voicemeeter control",
    authors: [Devs.DG],

    settings,

    patches: [
        {
            // Voice panel: add our row right after the camera / screen share / activity / soundboard buttons
            find: '"RTCConnectionMenu"',
            replacement: {
                match: /canGoLive:\i\}\)(?=\])/,
                replace: "$&,$self.renderPanel()"
            }
        }
    ],

    toolboxActions: {
        "Open Voice Mixer": openMixer
    },

    renderPanel() {
        return (
            <ErrorBoundary key="vc-voicemeeter" noop>
                <PanelWrapper />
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

function PanelWrapper() {
    const { showInPanel } = settings.use(["showInPanel"]);
    return showInPanel ? <VoicePanel /> : null;
}
