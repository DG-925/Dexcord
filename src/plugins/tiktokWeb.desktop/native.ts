/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createWebApp } from "@pro/webApps/native";

const app = createWebApp({
    title: "TikTok",
    url: "https://www.tiktok.com/",
    partition: "persist:procord-tiktok",
    hosts: ["tiktok.com", "tiktokv.com", "accounts.google.com", "appleid.apple.com", "facebook.com", "x.com", "twitter.com"],
    width: 1200,
    height: 820,
    background: "#121212"
});

export const toggle = () => app.toggle();
export const isOpen = () => app.isOpen();
export const dispose = () => app.dispose();
export const logout = () => app.logout();
