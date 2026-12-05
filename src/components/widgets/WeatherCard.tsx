import { Cloud, CloudLightning, CloudRain, CloudSnow, CloudSun, CloudOff, Droplets, MapPin, Sun, Wind } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Weather, WeatherCondition } from '../../types';
import { useWeather } from '../../hooks/useWeather';
import { fmtNum } from '../../lib/format';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { Button } from '../ui/Button';
import { DataMeta } from '../ui/DataMeta';

const conditionIcons: Record<WeatherCondition, LucideIcon> = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  rain: CloudRain,
  storm: CloudLightning,
  snow: CloudSnow,
};

function accentFor(condition: WeatherCondition, big: boolean): string {
  switch (condition) {
    case 'clear':
      return big ? 'text-amber-400' : 'text-amber-400';
    case 'partly':
      return 'text-sky-300';
    case 'cloudy':
      return 'text-slate-400';
    case 'rain':
      return 'text-blue-400';
    case 'storm':
      return 'text-indigo-400';
    case 'snow':
      return 'text-cyan-200';
  }
}

/** Meteorología en vivo (OpenWeather) con caché local y refresco manual. */
export function WeatherCard({ compact = false }: { compact?: boolean }) {
  const { data: weather, loading, error, updatedAt, refresh } = useWeather();

  if (!weather) {
    return (
      <Card className={compact ? 'compact-card justify-center' : 'dashboard-widget dashboard-weather flex flex-col justify-between p-6'}>
        {loading ? (
          <WeatherSkeleton />
        ) : (
          <div className="flex flex-col gap-4 self-stretch">
            <EmptyState icon={CloudOff} title="Meteorología no disponible" subtitle={error ?? undefined} />
            <Button variant="ghost" onClick={refresh} className="self-center">
              Reintentar
            </Button>
          </div>
        )}
      </Card>
    );
  }

  const Icon = conditionIcons[weather.condition];

  if (compact) {
    return (
      <Card className="compact-card compact-weather">
        <div className="compact-card-header">
          <p className="compact-label">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{weather.location}</span>
          </p>
          <DataMeta updatedAt={null} loading={loading} error={error} onRefresh={refresh} />
        </div>
        <div className="compact-weather-now">
          <Icon className={`compact-weather-icon ${accentFor(weather.condition, true)}`} strokeWidth={1.5} />
          <p className="compact-temp">
            {fmtNum(weather.temp, 1)}
            <span className="compact-unit">°C</span>
          </p>
        </div>
        <p className="compact-detail flex justify-center gap-4 tabular-nums">
          <span>Máx {weather.hi}°</span>
          <span>Mín {weather.lo}°</span>
        </p>
      </Card>
    );
  }

  return (
    <Card className="dashboard-widget dashboard-weather flex flex-col justify-between p-6">
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
            <MapPin className="h-3.5 w-3.5" />
            {weather.location}
          </p>
          <div className="mt-1.5">
            <DataMeta
              updatedAt={updatedAt}
              loading={loading}
              error={error}
              onRefresh={refresh}
            />
          </div>
          <div className="mt-2 flex items-baseline">
            <span className="text-6xl font-semibold tracking-tighter tabular-nums">
              {fmtNum(weather.temp, 1)}
            </span>
            <span className="ml-1 text-2xl font-medium text-muted">°C</span>
          </div>
        </div>
        <Icon className={`h-14 w-14 shrink-0 ${accentFor(weather.condition, true)}`} strokeWidth={1.4} />
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs text-muted">
        <span className="tabular-nums">
          ↑ {weather.hi}° / ↓ {weather.lo}°
        </span>
        <span className="flex items-center gap-1 tabular-nums">
          <Droplets className="h-3.5 w-3.5" />
          {weather.humidity} %
        </span>
        <span className="flex items-center gap-1 tabular-nums">
          <Wind className="h-3.5 w-3.5" />
          {weather.wind} km/h
        </span>
      </div>

      <div className="mt-4 grid grid-cols-5 gap-2 border-t border-line pt-4">
        {weather.daily.map((d) => {
          const DayIcon = conditionIcons[d.condition];
          return (
            <div key={d.day} className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">{d.day}</span>
              <DayIcon className={`h-4 w-4 ${accentFor(d.condition, false)}`} strokeWidth={1.6} />
              <span className="text-xs tabular-nums text-content">{d.hi}°</span>
              <span className="text-[10px] tabular-nums text-muted">{d.lo}°</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Esqueleto mientras llega la primera lectura. */
function WeatherSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-3.5 w-24 rounded bg-elevated" />
      <div className="mt-3 h-3 w-20 rounded bg-elevated" />
      <div className="mt-4 h-12 w-32 rounded bg-elevated" />
      <div className="mt-6 h-3 w-44 rounded bg-elevated" />
      <div className="mt-6 h-16 rounded bg-elevated" />
    </div>
  );
}
