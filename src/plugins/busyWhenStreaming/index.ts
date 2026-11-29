/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { getUserSettingLazy } from "@api/UserSettings";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { UserStore } from "@webpack/common";

const StatusSetting = getUserSettingLazy<string>("status", "status")!;

// The status you had before you started streaming, so it can be put back
let savedStatus: string | null = null;

const settings = definePluginSettings({
    statusWhileStreaming: {
        type: OptionType.SELECT,
        description: "Status to use while you share your screen",
        options: [
            { label: "Do Not Disturb", value: "dnd", default: true },
            { label: "Idle", value: "idle" },
            { label: "Invisible", value: "invisible" }
        ]
    }
});

const isMine = (streamKey: string) => streamKey.endsWith(UserStore.getCurrentUser()?.id ?? "-");

export default definePlugin({
    name: "BusyWhenStreaming",
    description: "Sets you to Do Not Disturb while you share your screen, then puts your status back when you stop",
    authors: [Devs.DG],
    tags: ["Activity", "Utility"],
    dependencies: ["UserSettingsAPI"],
    settings,

    flux: {
        STREAM_CREATE({ streamKey }: { streamKey: string; }) {
            if (!isMine(streamKey) || savedStatus) return;
            const current = StatusSetting.getSetting();
            const target = settings.store.statusWhileStreaming;
            // Leave it alone if you're already invisible or already on the chosen status
            if (current === target || current === "invisible") return;
            savedStatus = current;
            StatusSetting.updateSetting(target);
        },

        STREAM_DELETE({ streamKey }: { streamKey: string; }) {
            if (!isMine(streamKey) || !savedStatus) return;
            const toRestore = savedStatus;
            savedStatus = null;
            // Only put it back if you didn't change it yourself while streaming
            if (StatusSetting.getSetting() === settings.store.statusWhileStreaming) StatusSetting.updateSetting(toRestore);
        }
    },

    stop() {
        if (savedStatus && StatusSetting.getSetting() === settings.store.statusWhileStreaming) StatusSetting.updateSetting(savedStatus);
        savedStatus = null;
    }
});
