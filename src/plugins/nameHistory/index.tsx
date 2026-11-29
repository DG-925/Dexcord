/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import * as DataStore from "@api/DataStore";
import { addProfileSection, removeProfileSection } from "@api/ProfileSections";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";
import { RenderModalProps, User } from "@vencord/discord-types";
import { Menu, Modal, moment, openModal, RelationshipStore, UserStore } from "@webpack/common";

const KEY = "NameHistory_v1";
const MAX_ENTRIES = 25;

interface NameEntry { username: string; globalName: string | null; at: number; }

const history: Record<string, NameEntry[]> = {};
let dirty = false;
let pending: ReturnType<typeof setTimeout> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function record(user: User | undefined) {
    if (!user) return;
    const { username } = user;
    const globalName = (user as any).globalName ?? null;
    const list = history[user.id] ??= [];
    const last = list[list.length - 1];
    if (last && last.username === username && last.globalName === globalName) return;
    list.push({ username, globalName, at: Date.now() });
    if (list.length > MAX_ENTRIES) list.splice(0, list.length - MAX_ENTRIES);
    dirty = true;
}

// Only friends are recorded, to keep it small and limited to people you know
function snapshot() {
    for (const id of RelationshipStore.getFriendIDs()) record(UserStore.getUser(id));
}

function onUserStoreChange() {
    if (pending) return;
    pending = setTimeout(() => {
        pending = null;
        snapshot();
        save();
    }, 5000);
}

async function save() {
    if (!dirty) return;
    dirty = false;
    await DataStore.set(KEY, history);
}

const label = (e: NameEntry) => e.globalName && e.globalName !== e.username ? `${e.globalName} (@${e.username})` : `@${e.username}`;

// Everything except the name they use now, newest first
const previousNames = (userId: string) => (history[userId] ?? []).slice(0, -1).reverse();

function ProfileSection({ userId }: { userId: string; }) {
    const previous = previousNames(userId);
    if (!previous.length) return null;
    const shown = previous.slice(0, 3);

    return (
        <div className="vc-namehist-section">
            <div className="vc-namehist-heading">Previous Names</div>
            {shown.map(e => (
                <div key={e.at} className="vc-namehist-row">
                    <span>{label(e)}</span>
                    <span className="vc-namehist-date">until {moment(e.at).format("D MMM YYYY")}</span>
                </div>
            ))}
            {previous.length > shown.length && (
                <button className="vc-namehist-more" onClick={() => openHistory(userId)}>See all {previous.length}</button>
            )}
        </div>
    );
}

function HistoryList({ userId }: { userId: string; }) {
    const list = [...(history[userId] ?? [])].reverse();
    if (list.length <= 1) return <Paragraph>No name changes seen yet. ProCord records changes while your Discord is open.</Paragraph>;

    return (
        <div className="vc-namehist-list">
            {list.map((e, i) => (
                <div key={e.at} className="vc-namehist-row">
                    <span>{label(e)}{i === 0 && <span className="vc-namehist-now"> · now</span>}</span>
                    <span className="vc-namehist-date">since {moment(e.at).format("D MMM YYYY, HH:mm")}</span>
                </div>
            ))}
        </div>
    );
}

function openHistory(userId: string) {
    const name = UserStore.getUser(userId)?.username ?? "Unknown";
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="sm"
            title={`Name history: ${name}`}
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <ErrorBoundary>
                <HistoryList userId={userId} />
            </ErrorBoundary>
        </Modal>
    ));
}

const UserContext: NavContextMenuPatchCallback = (children, { user }: { user?: User; }) => {
    if (!user || !RelationshipStore.isFriend(user.id)) return;
    const count = previousNames(user.id).length;
    children.push(
        <Menu.MenuGroup>
            <Menu.MenuItem id="vc-name-history" label={count ? `Name history (${count})` : "Name history"} action={() => openHistory(user.id)} />
        </Menu.MenuGroup>
    );
};

export default definePlugin({
    name: "NameHistory",
    description: "Remembers your friends' old usernames and display names, shown in their profile and when you right-click them. Recorded while your Discord is open",
    authors: [Devs.DG],
    tags: ["Friends", "Utility"],
    dependencies: ["ProfileSectionsAPI"],

    contextMenus: {
        "user-context": UserContext
    },

    async start() {
        Object.assign(history, (await DataStore.get<Record<string, NameEntry[]>>(KEY)) ?? {});
        snapshot();
        save();
        addProfileSection("vc-name-history", ({ userId }) => <ProfileSection userId={userId} />);
        UserStore.addChangeListener(onUserStoreChange);
        timer = setInterval(() => { snapshot(); save(); }, 5 * 60_000);
    },

    stop() {
        removeProfileSection("vc-name-history");
        UserStore.removeChangeListener(onUserStoreChange);
        if (pending) clearTimeout(pending);
        if (timer) clearInterval(timer);
        pending = timer = null;
        save();
    }
});
