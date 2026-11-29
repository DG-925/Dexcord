/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { useEffect, useState } from "@webpack/common";

// Polls `fetch` every `ms` while the component is mounted
export function usePoll<T>(fetch: (() => Promise<T>) | null, ms: number) {
    const [value, setValue] = useState<T | null>(null);

    useEffect(() => {
        if (!fetch) return;
        let alive = true;
        const tick = () => fetch().then(v => alive && setValue(v)).catch(() => { });
        tick();
        const id = setInterval(tick, ms);
        return () => { alive = false; clearInterval(id); };
    }, [ms]);

    return value;
}

// Re-renders the component every `ms`
export function useTick(ms: number) {
    const [, setN] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setN(n => n + 1), ms);
        return () => clearInterval(id);
    }, [ms]);
}
