/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { IconProps } from "@utils/types";

export function ProCordLogo({ width = 24, height = 24, className }: IconProps) {
    return (
        <svg className={className} width={width} height={height} viewBox="0 0 256 256" aria-hidden>
            <defs>
                <linearGradient id="vc-procord-logo-gradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#3b82f6" />
                    <stop offset="1" stopColor="#22d3ee" />
                </linearGradient>
            </defs>
            <rect width="256" height="256" rx="58" fill="#0b1220" />
            <path d="M190 80 A80 80 0 1 0 190 176" fill="none" stroke="url(#vc-procord-logo-gradient)" strokeWidth="24" strokeLinecap="round" />
            <path d="M110 170 V88 h26 a25 25 0 0 1 0 50 h-26" fill="none" stroke="url(#vc-procord-logo-gradient)" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
