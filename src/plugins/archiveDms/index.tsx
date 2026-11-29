/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { findGroupChildrenByChildId, NavContextMenuPatchCallback } from "@api/ContextMenu";
import * as DataStore from "@api/DataStore";
import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import definePlugin, { OptionType } from "@utils/types";
import { Channel, RenderModalProps } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { ChannelStore, Menu, Modal, NavigationRouter, openModal, showToast, UserStore, useState } from "@webpack/common";

const KEY = "ArchiveDMs_v1";
const PrivateChannelSortStore = findStoreLazy("PrivateChannelSortStore") as {
    getPrivateChannelIds(): string[];
    emitChange(): void;
};

const archived = new Set<string>();
let version = 0;
let originalGetIds: (() => string[]) | null = null;

const settings = definePluginSettings({
    autoUnarchive: {
        type: OptionType.BOOLEAN,
        description: "Bring an archived DM back when that person sends you a new message",
        default: true
    },
    list: {
        type: OptionType.COMPONENT,
        component: () => (
            <div>
                <Paragraph style={{ marginBottom: 8 }}>
                    Right-click a DM and choose Archive to hide it from your DM list. Nothing is deleted.
                </Paragraph>
                <Button size="small" onClick={openArchive}>Show archived DMs</Button>
            </div>
        )
    }
});

// ---------- data ----------

async function save() {
    version++;
    await DataStore.set(KEY, [...archived]);
    PrivateChannelSortStore.emitChange();
}

function channelName(channel: Channel | undefined) {
    if (!channel) return "Deleted conversation";
    if (channel.name) return channel.name;
    const names = channel.recipients.map(id => {
        const u = UserStore.getUser(id) as any;
        return u?.globalName || u?.username;
    }).filter(Boolean);
    return names.join(", ") || "Unknown";
}

async function setArchived(channelId: string, on: boolean, quiet = false) {
    if (on === archived.has(channelId)) return;
    on ? archived.add(channelId) : archived.delete(channelId);
    await save();
    if (!quiet) showToast({ text: `${on ? "Archived" : "Unarchived"} ${channelName(ChannelStore.getChannel(channelId))}` });
}

// The DM list reads this store, so archived DMs are filtered out right at the source.
// Cached so the list gets the same array until something actually changes.
let cacheIn: string[] | null = null;
let cacheVersion = -1;
let cacheOut: string[] = [];

function filterIds(ids: string[]) {
    if (ids === cacheIn && version === cacheVersion) return cacheOut;
    cacheIn = ids;
    cacheVersion = version;
    cacheOut = archived.size ? ids.filter(id => !archived.has(id)) : ids;
    return cacheOut;
}

// ---------- archived list ----------

function ArchivedRow({ id, onChange, onOpen }: { id: string; onChange(): void; onOpen(): void; }) {
    const channel = ChannelStore.getChannel(id);
    const user = channel?.recipients?.length === 1 ? UserStore.getUser(channel.recipients[0]) : null;

    return (
        <div className="vc-archivedms-row">
            {user
                ? <img className="vc-archivedms-avatar" src={user.getAvatarURL(undefined, 64)} alt="" />
                : <div className="vc-archivedms-avatar vc-archivedms-group">{channelName(channel).slice(0, 1)}</div>}
            <span className="vc-archivedms-name">{channelName(channel)}</span>
            <Button size="small" variant="secondary" disabled={!channel} onClick={() => {
                NavigationRouter.transitionTo(`/channels/@me/${id}`);
                onOpen();
            }}>
                Open
            </Button>
            <Button size="small" onClick={async () => { await setArchived(id, false); onChange(); }}>Unarchive</Button>
        </div>
    );
}

function ArchiveList({ onClose }: { onClose(): void; }) {
    const [, setN] = useState(0);
    const ids = [...archived];

    return ids.length
        ? (
            <div className="vc-archivedms-list">
                {ids.map(id => <ArchivedRow key={id} id={id} onChange={() => setN(n => n + 1)} onOpen={onClose} />)}
            </div>
        )
        : <Paragraph>No archived DMs. Right-click a DM and choose Archive to hide it here.</Paragraph>;
}

function openArchive() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="sm"
            title={`Archived DMs (${archived.size})`}
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <ErrorBoundary>
                <ArchiveList onClose={props.onClose} />
            </ErrorBoundary>
        </Modal>
    ));
}

// ---------- context menus ----------

function archiveItem(channelId: string) {
    const on = archived.has(channelId);
    return (
        <Menu.MenuItem
            id="vc-archive-dm"
            label={on ? "Unarchive" : "Archive"}
            action={() => setArchived(channelId, !on)}
        />
    );
}

function archiveListItem() {
    return <Menu.MenuItem id="vc-archived-dms" label={`Archived DMs (${archived.size})`} action={openArchive} />;
}

const UserContext: NavContextMenuPatchCallback = (children, { channel }: { channel?: Channel; }) => {
    // "close-dm" only exists when you right-click a DM in the DM list
    const group = findGroupChildrenByChildId("close-dm", children);
    if (!group || !channel) return;
    const idx = group.findIndex(c => c?.props?.id === "close-dm");
    group.splice(idx, 0, archiveItem(channel.id), archiveListItem());
};

const GroupDMContext: NavContextMenuPatchCallback = (children, { channel }: { channel?: Channel; }) => {
    const group = findGroupChildrenByChildId("leave-channel", children);
    if (!group || !channel) return;
    group.unshift(archiveItem(channel.id), archiveListItem());
};

export default definePlugin({
    name: "ArchiveDMs",
    description: "Hide DMs from your DM list without closing them. Right-click a DM and choose Archive, and bring it back any time",
    authors: [Devs.DG],
    tags: ["Organisation", "Friends"],
    settings,

    contextMenus: {
        "user-context": UserContext,
        "gdm-context": GroupDMContext
    },

    toolboxActions: {
        "Archived DMs": openArchive
    },

    flux: {
        MESSAGE_CREATE({ channelId, message, optimistic }: { channelId: string; message: { author?: { id: string; }; }; optimistic?: boolean; }) {
            if (optimistic || !archived.has(channelId) || !settings.store.autoUnarchive) return;
            if (message?.author?.id === UserStore.getCurrentUser()?.id) return;
            setArchived(channelId, false, true);
            showToast({ text: `${channelName(ChannelStore.getChannel(channelId))} sent a new message, so their DM is back in your list` });
        }
    },

    async start() {
        for (const id of (await DataStore.get<string[]>(KEY)) ?? []) archived.add(id);
        version++;

        const store = PrivateChannelSortStore;
        originalGetIds = store.getPrivateChannelIds;
        store.getPrivateChannelIds = function (this: unknown) {
            return filterIds(originalGetIds!.call(this));
        };
        store.emitChange();
    },

    stop() {
        if (originalGetIds) {
            PrivateChannelSortStore.getPrivateChannelIds = originalGetIds;
            originalGetIds = null;
            PrivateChannelSortStore.emitChange();
        }
        archived.clear();
    }
});
