/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { definePluginSettings } from "@api/Settings";
import { addTitleBarButton, removeTitleBarButton, TitleBarOrder } from "@api/TitleBarButtons";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Devs } from "@utils/constants";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import { Popout, TextInput, useEffect, useRef, useState } from "@webpack/common";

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

// Weather per city, keyed by "city|units"
const cache = new Map<string, { at: number; data: Weather; }>();
const errors = new Map<string, string>();
const listeners = new Set<() => void>();

const settings = definePluginSettings({
    city: {
        type: OptionType.STRING,
        description: "Your cities, separated by commas, e.g. Riyadh, Kuwait City, Dubai. The first one shows in the title bar. You can also add cities from the weather popup.",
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

const getCities = () => settings.store.city.split(",").map(c => c.trim()).filter(Boolean);
const setCities = (list: string[]) => settings.store.city = list.join(", ");
const keyOf = (city: string) => `${city.toLowerCase()}|${settings.store.units}`;

const loading = new Set<string>();

async function refreshCity(city: string, force: boolean) {
    const key = keyOf(city);
    const hit = cache.get(key);
    if (loading.has(key) || (!force && hit && Date.now() - hit.at < REFRESH_MS)) return;

    loading.add(key);
    try {
        cache.set(key, { at: Date.now(), data: await load(city, settings.store.units) });
        errors.delete(key);
    } catch (e) {
        logger.error(`Failed to load weather for ${city}`, e);
        errors.set(key, e instanceof Error && e.message.startsWith("Couldn't") ? e.message : "Couldn't load the weather. Check your connection");
    } finally {
        loading.delete(key);
        listeners.forEach(l => l());
    }
}

async function refresh(force = false) {
    listeners.forEach(l => l());
    await Promise.all(getCities().map(c => refreshCity(c, force)));
}

function useWeather() {
    const [, setN] = useState(0);
    useEffect(() => {
        const l = () => setN(n => n + 1);
        listeners.add(l);
        refresh();
        return () => { listeners.delete(l); };
    }, []);
    return (city: string | undefined) => city ? cache.get(keyOf(city))?.data ?? null : null;
}

const round = (n: number) => Math.round(n);
const weekday = (date: string, i: number) => i === 0 ? "Today" : new Date(date + "T12:00").toLocaleDateString(undefined, { weekday: "short" });

function Forecast({ w, unit }: { w: Weather; unit: string; }) {
    const now = describe(w.code);
    return (
        <>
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
        </>
    );
}

function WeatherPopout() {
    const get = useWeather();
    const cities = getCities();
    const [selected, setSelected] = useState(cities[0]);
    const [adding, setAdding] = useState("");
    const unit = settings.store.units === "fahrenheit" ? "°F" : "°C";
    const current = cities.includes(selected) ? selected : cities[0];
    const w = get(current);

    function add() {
        const name = adding.trim();
        if (!name) return;
        if (!cities.some(c => c.toLowerCase() === name.toLowerCase())) setCities([...cities, name]);
        setSelected(name);
        setAdding("");
    }

    return (
        <div className="vc-weather-pop">
            {cities.length > 1 && (
                <div className="vc-weather-cities">
                    {cities.map((c, i) => {
                        const cw = get(c);
                        return (
                            <div key={c} className={"vc-weather-city" + (c === current ? " vc-weather-city-on" : "")} onClick={() => setSelected(c)}>
                                <span>{cw ? describe(cw.code).icon : "…"}</span>
                                <span className="vc-weather-city-name">{cw?.place.split(",")[0] ?? c}</span>
                                <span>{cw ? `${round(cw.temp)}°` : ""}</span>
                                <span
                                    className="vc-weather-city-act"
                                    title={i === 0 ? "Shown in the title bar" : "Show in the title bar"}
                                    onClick={e => { e.stopPropagation(); setCities([c, ...cities.filter(x => x !== c)]); }}
                                >
                                    {i === 0 ? "⭐" : "☆"}
                                </span>
                                <span
                                    className="vc-weather-city-act"
                                    title="Remove"
                                    onClick={e => { e.stopPropagation(); setCities(cities.filter(x => x !== c)); }}
                                >
                                    ×
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}

            {current && <div className="vc-weather-place">{w?.place ?? current}</div>}
            {!current ? <p>Add your city below to see the weather.</p>
                : w ? <Forecast w={w} unit={unit} />
                    : <p>{errors.get(keyOf(current)) ?? "Loading weather..."}</p>}

            <form className="vc-weather-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <TextInput placeholder="Add a city" value={adding} onChange={setAdding} />
                <Button size="small" type="submit" disabled={!adding.trim()}>Add</Button>
            </form>
            {cities.length === 1 && <p className="vc-weather-sub">Add more cities to switch between them here.</p>}
        </div>
    );
}

function WeatherButton() {
    const ref = useRef<HTMLButtonElement>(null);
    const [show, setShow] = useState(false);
    const w = useWeather()(getCities()[0]);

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
    description: "Shows the weather in the title bar. Click it for a 3-day forecast, and add as many cities as you like.",
    authors: [Devs.DG],
    tags: ["Utility"],
    dependencies: ["TitleBarButtonsAPI"],
    settings,

    start() {
        addTitleBarButton("vc-weather", WeatherButton, TitleBarOrder.Weather);
    },

    stop() {
        removeTitleBarButton("vc-weather");
    }
});
