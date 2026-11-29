/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption, sendBotMessage } from "@api/Commands";
import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import ErrorBoundary from "@components/ErrorBoundary";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";
import { User } from "@vencord/discord-types";
import { Menu, useEffect, UserStore, useState } from "@webpack/common";

import { describe, getLastSeen, startTracking, stopTracking } from "./store";

// Re-renders every 30 seconds so "5 minutes ago" stays current
function useTick() {
    const [, setN] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setN(n => n + 1), 30_000);
        return () => clearInterval(id);
    }, []);
}

function ProfileSection({ userId }: { userId: string; }) {
    useTick();
    const state = getLastSeen(userId);
    if (state.kind === "unknown" && state.reason === "not-friend") return null;

    return (
        <div className="vc-lastseen-section">
            <div className="vc-lastseen-heading">Last Seen</div>
            <div className={`vc-lastseen-text${state.kind === "online" ? " vc-lastseen-online" : ""}`}>{describe(state)}</div>
        </div>
    );
}

const UserContext: NavContextMenuPatchCallback = (children, { user }: { user?: User; }) => {
    if (!user || user.id === UserStore.getCurrentUser()?.id) return;
    const state = getLastSeen(user.id);
    if (state.kind === "unknown" && state.reason === "not-friend") return;

    children.push(
        <Menu.MenuGroup>
            <Menu.MenuItem id="vc-last-seen" label={describe(state)} disabled />
        </Menu.MenuGroup>
    );
};

export default definePlugin({
    name: "LastSeen",
    description: "Shows when your friends were last online, in their profile, when you right-click them, and with /lastseen. Recorded while your Discord is open",
    authors: [Devs.DG],
    tags: ["Friends", "Utility"],
    dependencies: ["CommandsAPI"],

    // The three profile patches are the "Member Since" spots used by Equicord's ProfileSectionsAPI
    patches: [
        {
            // Profile sidebar in DMs
            find: ".SIDEBAR,disableToolbar:",
            replacement: {
                match: /(#{intl::USER_PROFILE_MEMBER_SINCE}\),.{0,100}userId:(\i\.id)\}\)\}\))(?=.{0,100}user:\i,widgets:)/,
                replace: "$1,$self.renderProfileSection({userId:$2})"
            }
        },
        {
            // Full profile window
            find: ",applicationRoleConnection:",
            replacement: {
                match: /(#{intl::USER_PROFILE_MEMBER_SINCE}\),.{0,100}userId:(\i\.id),.{0,100}}\)}\)),/,
                replace: "$1,$self.renderProfileSection({userId:$2}),"
            }
        },
        {
            // Newer full profile window
            find: ".MODAL_V2,onClose:",
            replacement: {
                match: /(#{intl::USER_PROFILE_MEMBER_SINCE}\),.{0,100}userId:(\i\.id),.{0,100}}\)}\)),/,
                replace: "$1,$self.renderProfileSection({userId:$2}),"
            }
        }
    ],

    contextMenus: {
        "user-context": UserContext
    },

    commands: [
        {
            name: "lastseen",
            description: "Show when a friend was last online (only you see the answer)",
            inputType: ApplicationCommandInputType.BUILT_IN,
            options: [
                {
                    name: "user",
                    description: "The friend to check",
                    type: ApplicationCommandOptionType.USER,
                    required: true
                }
            ],
            execute(args, ctx) {
                const id = findOption<string>(args, "user", "");
                const name = UserStore.getUser(id)?.username ?? "That user";
                sendBotMessage(ctx.channel.id, { content: `**${name}**: ${describe(getLastSeen(id))}` });
            }
        }
    ],

    renderProfileSection({ userId }: { userId: string; }) {
        return (
            <ErrorBoundary noop key="vc-lastseen">
                <ProfileSection userId={userId} />
            </ErrorBoundary>
        );
    },

    start() {
        startTracking();
    },

    stop() {
        stopTracking();
    }
});
