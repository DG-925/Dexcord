/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { ApplicationCommandInputType } from "@api/Commands";
import * as DataStore from "@api/DataStore";
import { definePluginSettings } from "@api/Settings";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { Modal, openModal, RestAPI, showToast, useEffect, UserStore, useState } from "@webpack/common";

const KEY = "BioSwitcher_v1";
const MAX_BIO = 190;
const logger = new Logger("BioSwitcher");
const UserProfileStore = findStoreLazy("UserProfileStore");

interface SavedBio { name: string; bio: string; }

const getSaved = async () => (await DataStore.get<SavedBio[]>(KEY)) ?? [];
const setSaved = (list: SavedBio[]) => DataStore.set(KEY, list);

const currentBio = (): string => UserProfileStore.getUserProfile(UserStore.getCurrentUser()?.id)?.bio ?? "";

// Discord saves the bio through the profile endpoint; older accounts and builds used /users/@me
async function applyBio(bio: string) {
    try {
        await RestAPI.patch({ url: "/users/@me/profile", body: { bio } });
    } catch (e) {
        logger.warn("Profile endpoint failed, trying /users/@me", e);
        await RestAPI.patch({ url: "/users/@me", body: { bio } });
    }
}

function BioList({ onDone }: { onDone?(): void; }) {
    const [list, setList] = useState<SavedBio[]>([]);
    const [name, setName] = useState("");
    const [text, setText] = useState("");
    const [busy, setBusy] = useState("");

    useEffect(() => { getSaved().then(setList); }, []);

    async function save() {
        const n = name.trim() || `Bio ${list.length + 1}`;
        const next = [...list.filter(b => b.name !== n), { name: n, bio: text }];
        await setSaved(next);
        setList(next);
        setName("");
        setText("");
        showToast({ text: `Saved "${n}"` });
    }

    async function use(item: SavedBio) {
        setBusy(item.name);
        try {
            await applyBio(item.bio);
            showToast({ text: `Your bio is now "${item.name}"` });
            onDone?.();
        } catch (e) {
            logger.error("Failed to change bio", e);
            showToast({ text: "Couldn't change your bio. Try again in a minute", variant: "critical" });
        } finally {
            setBusy("");
        }
    }

    async function remove(item: SavedBio) {
        const next = list.filter(b => b !== item);
        await setSaved(next);
        setList(next);
    }

    return (
        <div className="vc-bioswitch">
            {list.length === 0 && <Paragraph>No saved bios yet. Write one below, or save the bio you have now.</Paragraph>}
            {list.map(item => (
                <div key={item.name} className="vc-bioswitch-item">
                    <div className="vc-bioswitch-text">
                        <div className="vc-bioswitch-name">{item.name}</div>
                        <div className="vc-bioswitch-bio">{item.bio || <i>Empty bio</i>}</div>
                    </div>
                    <Button size="small" disabled={!!busy} onClick={() => use(item)}>{busy === item.name ? "Saving..." : "Use"}</Button>
                    <Button size="small" variant="secondary" disabled={!!busy} onClick={() => remove(item)}>Delete</Button>
                </div>
            ))}

            <div className="vc-bioswitch-new">
                <input className="vc-bioswitch-input" placeholder="Name, e.g. Gaming or School" value={name} onChange={e => setName(e.currentTarget.value)} />
                <textarea
                    className="vc-bioswitch-input"
                    placeholder="Bio text"
                    rows={3}
                    maxLength={MAX_BIO}
                    value={text}
                    onChange={e => setText(e.currentTarget.value)}
                />
                <div className="vc-bioswitch-actions">
                    <span className="vc-bioswitch-count">{text.length}/{MAX_BIO}</span>
                    <Button size="small" variant="secondary" onClick={() => setText(currentBio())}>Use my current bio</Button>
                    <Button size="small" onClick={save}>Save</Button>
                </div>
            </div>
        </div>
    );
}

function openSwitcher() {
    openModal((props: RenderModalProps) => (
        <Modal
            {...props}
            size="md"
            title="Bio Switcher"
            subtitle="Pick a saved bio to put it on your profile straight away"
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <ErrorBoundary>
                <BioList onDone={props.onClose} />
            </ErrorBoundary>
        </Modal>
    ));
}

const settings = definePluginSettings({
    bios: {
        type: OptionType.COMPONENT,
        component: () => <BioList />
    }
});

export default definePlugin({
    name: "BioSwitcher",
    description: "Save several bios and switch your profile bio between them in one click",
    authors: [Devs.DG],
    tags: ["Customisation", "Utility"],
    dependencies: ["CommandsAPI"],
    settings,

    toolboxActions: {
        "Switch bio": openSwitcher
    },

    commands: [
        {
            name: "bio",
            description: "Open Bio Switcher",
            inputType: ApplicationCommandInputType.BUILT_IN,
            execute: () => { openSwitcher(); }
        }
    ]
});
