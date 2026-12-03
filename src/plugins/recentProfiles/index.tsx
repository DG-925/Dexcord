/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import * as DataStore from "@api/DataStore";
import { addTitleBarButton, removeTitleBarButton, TitleBarOrder } from "@api/TitleBarButtons";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { openUserProfile } from "@utils/discord";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { findComponentByCodeLazy } from "@webpack";
import { IconUtils, Modal, moment, openModal, UserStore, useState } from "@webpack/common";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

const cl = classNameFactory("vc-recentprofiles-");
const KEY = "RecentProfiles_v1";
const MAX = 50;

interface View { id: string; at: number; }

let views: View[] = [];

function record(userId: string) {
    if (!userId || userId === UserStore.getCurrentUser()?.id) return;
    const now = Date.now();
    // Opening a profile can fire both events, so ignore repeats within a few seconds
    if (views[0]?.id === userId && now - views[0].at < 5000) return;
    views = [{ id: userId, at: now }, ...views.filter(v => v.id !== userId)].slice(0, MAX);
    DataStore.set(KEY, views);
}

function ProfileList({ onClose }: { onClose(): void; }) {
    const [list, setList] = useState(views);

    if (!list.length) return <Paragraph>No profiles yet. Profiles you open will show up here.</Paragraph>;

    return (
        <div className={cl("list")}>
            {list.map(({ id, at }) => {
                const user = UserStore.getUser(id);
                return (
                    <button
                        key={id}
                        className={cl("row")}
                        onClick={() => {
                            onClose();
                            openUserProfile(id);
                        }}
                    >
                        <img className={cl("avatar")} src={user ? IconUtils.getUserAvatarURL(user, false, 64) : IconUtils.getDefaultAvatarURL(id)} alt="" />
                        <span className={cl("name")}>
                            {user ? (user as { globalName?: string; }).globalName || user.username : "Unknown user"}
                            {user && <span className={cl("username")}>@{user.username}</span>}
                        </span>
                        <span className={cl("time")}>{moment(at).fromNow()}</span>
                    </button>
                );
            })}
            <Button
                size="small"
                variant="secondary"
                onClick={() => {
                    views = [];
                    DataStore.set(KEY, views);
                    setList(views);
                }}
            >
                Clear list
            </Button>
        </div>
    );
}

function openList() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="sm"
            title="Recently viewed profiles"
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <ErrorBoundary>
                <ProfileList onClose={props.onClose} />
            </ErrorBoundary>
        </Modal>
    ));
}

function HistoryIcon() {
    return (
        <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="currentColor" d="M12 2a10 10 0 1 1-9.4 13.4 1 1 0 0 1 1.9-.7A8 8 0 1 0 6.3 6.3H8a1 1 0 0 1 0 2H4a1 1 0 0 1-1-1V3.3a1 1 0 0 1 2 0v1.6A10 10 0 0 1 12 2Zm0 4a1 1 0 0 1 1 1v4.6l3 1.8a1 1 0 0 1-1 1.7l-3.5-2.1A1 1 0 0 1 11 12V7a1 1 0 0 1 1-1Z" />
        </svg>
    );
}

function RecentProfilesButton() {
    return <HeaderBarIcon onClick={openList} tooltip="Recently viewed profiles" icon={HistoryIcon} />;
}

export default definePlugin({
    name: "RecentProfiles",
    description: "Keeps a list of the profiles you opened lately. Open it from the ProCord menu in the title bar.",
    authors: [Devs.DG],
    tags: ["Friends", "Utility"],
    dependencies: ["TitleBarButtonsAPI"],

    flux: {
        USER_PROFILE_MODAL_OPEN({ userId }: { userId: string; }) {
            record(userId);
        },
        // Fired when you click a name and its profile popout loads
        USER_PROFILE_FETCH_START({ userId }: { userId: string; }) {
            record(userId);
        }
    },

    toolboxActions: {
        "Recently viewed profiles": openList
    },

    async start() {
        addTitleBarButton("vc-recent-profiles", RecentProfilesButton, TitleBarOrder.RecentProfiles, { label: "Recently viewed profiles", group: "Tools", icon: HistoryIcon, action: openList });
        views = (await DataStore.get<View[]>(KEY)) ?? [];
    },

    stop() {
        removeTitleBarButton("vc-recent-profiles");
    }
});
