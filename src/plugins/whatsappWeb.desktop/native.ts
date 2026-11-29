/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createWebApp } from "@pro/webApps/native";

const app = createWebApp({
    title: "WhatsApp",
    url: "https://web.whatsapp.com/",
    partition: "persist:procord-whatsapp",
    hosts: ["whatsapp.com", "whatsapp.net"],
    width: 1000,
    height: 760,
    background: "#111b21"
});

export const toggle = () => app.toggle();
export const isOpen = () => app.isOpen();
export const dispose = () => app.dispose();
export const logout = () => app.logout();
