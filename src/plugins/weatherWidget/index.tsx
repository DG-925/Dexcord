/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { definePluginSettings } from "@api/Settings";
import ErrorBoundary from "@components/ErrorBoundary";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import { Popout, useEffect, useRef, useState } from "@webpack/common";

const logger = new Logger("WeatherWidget");
const REFRESH_MS = 15 * 60_000;

// WMO weather codes used by Open-Meteo
const CODES: [number[], string, string][] = [
    [[0], "☀️", "Clear"],
    [[1], "🌤️", "Mostly clear"],
    [[2], "⛅", "Partly cloudy"],
    [[3], "☁️", "Cloudy"],
    [[45, 48], "🌫️", "Fog"],
    [[51, 53, 55, 56, 57], "🌦️", "Drizzle"],
    [[61, 63, 65, 66, 67, 80, 81, 82], "🌧️", "Rain"],
    [[71, 73, 75, 77, 85, 86], "🌨️", "Snow"],
    [[95, 96, 99], "⛈️", "Thunderstorm"]
];

const describe = (code: number) => {
    const hit = CODES.find(([codes]) => codes.includes(code));
    return { icon: hit?.[1] ?? "🌡️", label: hit?.[2] ?? "Unknown" };
};

interface Weather {
    place: string;
    temp: number;
    feels: number;
    humidity: number;
    wind: number;
    code: number;
    days: { date: string; code: number; max: number; min: number; }[];
}

let cache: { key: string; at: number; data: Weather; } | null = null;
const listeners = new Set<() => void>();

const settings = definePluginSettings({
    city: {
        type: OptionType.STRING,
        description: "Your city, e.g. Riyadh, Kuwait City or Dubai",
        default: "",
        onChange: () => refresh(true)
    },
    units: {
        type: OptionType.SELECT,
        description: "Temperature units",
        options: [
            { label: "Celsius (°C)", value: "celsius", default: true },
            { label: "Fahrenheit (°F)", value: "fahrenheit" }
        ],
        onChange: () => refresh(true)
    }
});

async function getJson(url: string) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json();
}

async function load(city: string, units: string): Promise<Weather> {
    const geo = await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`);
    const spot = geo?.results?.[0];
    if (!spot) throw new Error(`Couldn't find "${city}"`);

    const f = await getJson(
        "https://api.open-meteo.com/v1/forecast"
        + `?latitude=${spot.latitude}&longitude=${spot.longitude}&timezone=auto&forecast_days=3&temperature_unit=${units}`
        + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code"
        + "&daily=weather_code,temperature_2m_max,temperature_2m_min"
    );

    return {
        place: [spot.name, spot.country].filter(Boolean).join(", "),
        temp: f.current.temperature_2m,
        feels: f.current.apparent_temperature,
        humidity: f.current.relative_humidity_2m,
        wind: f.current.wind_speed_10m,
        code: f.current.weather_code,
        days: f.daily.time.map((date: string, i: number) => ({
            date,
            code: f.daily.weather_code[i],
            max: f.daily.temperature_2m_max[i],
            min: f.daily.temperature_2m_min[i]
        }))
    };
}

let lastError = "";
let loading: Promise<void> | null = null;

async function refresh(force = false) {
    const { city, units } = settings.store;
    const key = `${city}|${units}`;
    if (!city.trim()) {
        cache = null;
        lastError = "";
        listeners.forEach(l => l());
        return;
    }
    if (!force && cache?.key === key && Date.now() - cache.at < REFRESH_MS) return;
    if (loading) return loading;

    loading = (async () => {
        try {
            cache = { key, at: Date.now(), data: await load(city, units) };
            lastError = "";
        } catch (e) {
            logger.error("Failed to load weather", e);
            lastError = e instanceof Error && e.message.startsWith("Couldn't") ? e.message : "Couldn't load the weather. Check your connection";
        } finally {
            loading = null;
            listeners.forEach(l => l());
        }
    })();
    return loading;
}

function useWeather() {
    const [, setN] = useState(0);
    useEffect(() => {
        const l = () => setN(n => n + 1);
        listeners.add(l);
        refresh();
        return () => { listeners.delete(l); };
    }, []);
    return cache?.data ?? null;
}

const round = (n: number) => Math.round(n);
const weekday = (date: string, i: number) => i === 0 ? "Today" : new Date(date + "T12:00").toLocaleDateString(undefined, { weekday: "short" });

function WeatherPopout() {
    const w = useWeather();
    const unit = settings.store.units === "fahrenheit" ? "°F" : "°C";

    if (!settings.store.city.trim()) {
        return <div className="vc-weather-pop"><p>Set your city in Settings → Plugins → WeatherWidget.</p></div>;
    }
    if (!w) return <div className="vc-weather-pop"><p>{lastError || "Loading weather..."}</p></div>;

    const now = describe(w.code);
    return (
        <div className="vc-weather-pop">
            <div className="vc-weather-place">{w.place}</div>
            <div className="vc-weather-now">
                <span className="vc-weather-big">{now.icon}</span>
                <div>
                    <div className="vc-weather-temp">{round(w.temp)}{unit}</div>
                    <div className="vc-weather-sub">{now.label} · feels like {round(w.feels)}{unit}</div>
                </div>
            </div>
            <div className="vc-weather-stats">
                <span>💧 {w.humidity}%</span>
                <span>💨 {round(w.wind)} km/h</span>
            </div>
            <div className="vc-weather-days">
                {w.days.map((d, i) => (
                    <div key={d.date} className="vc-weather-day">
                        <span>{weekday(d.date, i)}</span>
                        <span className="vc-weather-day-icon">{describe(d.code).icon}</span>
                        <span>{round(d.max)}° / {round(d.min)}°</span>
                    </div>
                ))}
            </div>
            {lastError && <p className="vc-weather-sub">{lastError}</p>}
        </div>
    );
}

function WeatherButton() {
    const ref = useRef<HTMLButtonElement>(null);
    const [show, setShow] = useState(false);
    const w = useWeather();

    useEffect(() => {
        const id = setInterval(() => refresh(), REFRESH_MS);
        return () => clearInterval(id);
    }, []);

    return (
        <Popout
            position="bottom"
            align="right"
            animation={Popout.Animation.NONE}
            shouldShow={show}
            onRequestClose={() => setShow(false)}
            targetElementRef={ref}
            renderPopout={() => <ErrorBoundary><WeatherPopout /></ErrorBoundary>}
        >
            {() => (
                <button ref={ref} className="vc-weather-btn" onClick={() => setShow(v => !v)} aria-label="Weather" title={w ? `${w.place}: ${describe(w.code).label}` : "Weather"}>
                    <span>{w ? describe(w.code).icon : "🌤️"}</span>
                    {w && <span>{round(w.temp)}°</span>}
                </button>
            )}
        </Popout>
    );
}

export default definePlugin({
    name: "WeatherWidget",
    description: "Shows the weather for your city in the title bar. Click it for a 3-day forecast",
    authors: [Devs.DG],
    tags: ["Utility"],
    settings,

    patches: [
        {
            // Same title bar area as the Inbox / Help buttons, like AntiLag
            find: '?"BACK_FORWARD_NAVIGATION":',
            replacement: {
                match: /(trailing:.{0,120}?\{children:\[)/,
                replace: "$1$self.renderButton(),"
            }
        }
    ],

    renderButton() {
        return (
            <ErrorBoundary key="vc-weather" noop>
                <WeatherButton />
            </ErrorBoundary>
        );
    }
});
