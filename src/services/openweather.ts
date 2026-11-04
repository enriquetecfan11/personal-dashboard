import type { RemotePayload, Weather, WeatherCondition, WeatherDaily } from '../types';
import { env } from '../config/env';

const BASE = 'https://api.openweathermap.org';

/** Grupos de condición de OpenWeather → condiciones del dashboard. */
function mapCondition(id: number | undefined): WeatherCondition {
  if (id == null) return 'clear';
  if (id >= 200 && id < 300) return 'storm';
  if ((id >= 300 && id < 400) || (id >= 500 && id < 600)) return 'rain';
  if (id >= 600 && id < 700) return 'snow';
  if (id >= 700 && id < 800) return 'cloudy'; // niebla, bruma…
  if (id === 801 || id === 802) return 'partly';
  if (id === 800) return 'clear';
  return 'cloudy';
}

interface OwWeather {
  name: string;
  main: { temp: number; temp_max: number; temp_min: number; humidity: number };
  wind: { speed: number }; // m/s
  weather: { id: number }[];
}

interface OwForecast {
  list: { dt: number; main: { temp_max: number; temp_min: number }; weather: { id: number }[] }[];
}

/** Etiqueta corta del día: "Hoy" · "Mar" · "Mié"… */
function dayLabel(date: Date, index: number): string {
  if (index === 0) return 'Hoy';
  const s = date.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Agrupa el pronóstico 3 h/5 d en días naturales (zona local). */
function buildDaily(forecast: OwForecast | null): WeatherDaily[] {
  if (!forecast?.list?.length) return [];

  const groups = new Map<string, OwForecast['list']>();
  for (const sample of forecast.list) {
    const key = new Date(sample.dt * 1000).toDateString();
    const group = groups.get(key);
    if (group) group.push(sample);
    else groups.set(key, [sample]);
  }

  return [...groups.values()].slice(0, 5).map((items, i) => {
    // Condición representativa: la muestra más cercana a las 13:00.
    const midday = items.reduce((best, it) =>
      Math.abs(new Date(it.dt * 1000).getHours() - 13) < Math.abs(new Date(best.dt * 1000).getHours() - 13) ? it : best,
    );
    return {
      day: dayLabel(new Date(items[0].dt * 1000), i),
      condition: mapCondition(midday.weather[0]?.id),
      hi: Math.round(Math.max(...items.map((s) => s.main.temp_max))),
      lo: Math.round(Math.min(...items.map((s) => s.main.temp_min))),
    };
  });
}

/**
 * Meteorología vía OpenWeather (plan gratuito): tiempo actual + pronóstico
 * 5 días/3 h. Permite CORS; la clave va por query (`appid`).
 * `VITE_WEATHER_CITY` acepta City ID de OpenWeather (p. ej. «6545083», más
 * fiable) o nombre a resolver («Madrid,ES»).
 * Sin clave configurada devuelve `null` (estado vacío en la UI).
 */
export async function fetchWeather(): Promise<RemotePayload<Weather | null>> {
  if (!env.openweatherKey) return { data: null };

  const common = `units=metric&lang=es&appid=${env.openweatherKey}`;
  const city = /^\d+$/.test(env.weatherCity)
    ? `id=${env.weatherCity}`
    : `q=${encodeURIComponent(env.weatherCity)}`;

  const [currentRes, forecastRes] = await Promise.allSettled([
    fetch(`${BASE}/data/2.5/weather?${city}&${common}`, { signal: AbortSignal.timeout(15_000) }),
    fetch(`${BASE}/data/2.5/forecast?${city}&${common}`, { signal: AbortSignal.timeout(15_000) }),
  ]);

  if (currentRes.status !== 'fulfilled' || !currentRes.value.ok) {
    throw new Error(
      currentRes.status === 'fulfilled'
        ? `OpenWeather API error (${currentRes.value.status})`
        : 'OpenWeather no disponible',
    );
  }

  const current = (await currentRes.value.json()) as OwWeather;
  const forecast: OwForecast | null =
    forecastRes.status === 'fulfilled' && forecastRes.value.ok
      ? ((await forecastRes.value.json()) as OwForecast)
      : null;

  // Hi/Lo preferidos del pronóstico del día (más fiables que temp_max puntual).
  const daily = buildDaily(forecast);
  const today = daily[0];

  const weather: Weather = {
    location: env.weatherLabel || current.name || 'Madrid',
    temp: Math.round(current.main.temp * 10) / 10,
    condition: mapCondition(current.weather[0]?.id),
    hi: today?.hi ?? Math.round(current.main.temp_max),
    lo: today?.lo ?? Math.round(current.main.temp_min),
    humidity: current.main.humidity,
    wind: Math.round(current.wind.speed * 3.6), // m/s → km/h
    daily,
  };

  return { data: weather };
}
