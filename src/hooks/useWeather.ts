import type { Weather } from '../types';
import { useRemoteData, type RemoteData } from './useRemoteData';
import { fetchWeather } from '../services/openweather';
import { env } from '../config/env';

/** Requisito: meteorología cada 60 minutos. */
const TTL_MS = 60 * 60 * 1000;

export function useWeather(): RemoteData<Weather | null> {
  return useRemoteData<Weather | null>({
    cacheKey: `meteo:v2:${env.weatherCity}`,
    ttlMs: TTL_MS,
    fetcher: fetchWeather,
  });
}
