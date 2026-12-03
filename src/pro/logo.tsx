/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { IconProps } from "@utils/types";

const D = "M34 44 L152 22 Q222 14 232 96 Q240 170 164 184 L72 198 Q56 200 52 186 L20 64 Q16 48 34 44 Z";
const C = "M318 60 A64 64 0 1 0 318 160";

export function DexcordLogo({ width = 24, height = 24, className }: IconProps) {
    return (
        <svg className={className} width={width} height={height} viewBox="0 0 380 216" aria-hidden>
            <defs>
                <linearGradient id="vc-dexcord-d" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#3c3d47" />
                    <stop offset=".45" stopColor="#1b1c22" />
                    <stop offset="1" stopColor="#0d0e12" />
                </linearGradient>
                <linearGradient id="vc-dexcord-c" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#1f6bff" />
                    <stop offset="1" stopColor="#0a3fe0" />
                </linearGradient>
                <pattern id="vc-dexcord-z" width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
                    <path d="M6 10 h22 l-14 12 h22" fill="none" stroke="#39a0ff" strokeWidth="7" strokeLinejoin="round" opacity=".75" />
                </pattern>
            </defs>
            <g strokeLinejoin="round" strokeLinecap="round">
                <path d={D} fill="#fff" stroke="#fff" strokeWidth="26" />
                <path d={C} fill="none" stroke="#fff" strokeWidth="86" />
                <path d={D} fill="url(#vc-dexcord-d)" stroke="#07080b" strokeWidth="7" />
                <path d="M40 54 L150 34 Q190 30 205 60 Q130 60 48 96 Z" fill="#fff" opacity=".12" />
                <path d="M96 78 L130 72 Q170 68 172 104 Q174 140 134 148 L112 152 Z" fill="#fff" stroke="#07080b" strokeWidth="8" />
                <path d={C} fill="none" stroke="#0a1a8f" strokeWidth="66" />
                <path d={C} fill="none" stroke="url(#vc-dexcord-c)" strokeWidth="56" />
                <path d={C} fill="none" stroke="url(#vc-dexcord-z)" strokeWidth="56" />
                <path d="M300 44 A64 64 0 0 0 226 72" fill="none" stroke="#fff" strokeWidth="6" opacity=".25" />
            </g>
        </svg>
    );
}
