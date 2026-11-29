/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createWebApp } from "@pro/webApps/native";

const app = createWebApp({
    title: "X",
    url: "https://x.com/home",
    partition: "persist:procord-x",
    hosts: ["x.com", "twitter.com", "accounts.google.com", "appleid.apple.com"],
    width: 1100,
    height: 840,
    background: "#000000"
});

export const toggle = () => app.toggle();
export const isOpen = () => app.isOpen();
export const dispose = () => app.dispose();
export const logout = () => app.logout();
