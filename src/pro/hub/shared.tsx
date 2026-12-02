/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Paragraph } from "@components/Paragraph";
import { classNameFactory } from "@utils/css";
import { Margins } from "@utils/margins";
import { classes } from "@utils/misc";

export const cl = classNameFactory("vc-procord-hub-");

export function RestartCard({ needed }: { needed: boolean; }) {
    if (!needed) return null;
    return (
        <Card variant="warning" className={classes(cl("row"), Margins.bottom16)}>
            <Paragraph className={cl("row-text")}>Restart Discord to finish applying your changes.</Paragraph>
            <Button size="small" onClick={() => location.reload()}>Restart</Button>
        </Card>
    );
}
