/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { IconProps } from "@utils/types";
import logo from "file://logo.png?base64";

const src = `data:image/png;base64,${logo}`;

export function DexcordLogo({ width = 24, height = 24, className }: IconProps) {
    return <img className={className} src={src} width={width} height={height} style={{ objectFit: "contain" }} alt="" />;
}
