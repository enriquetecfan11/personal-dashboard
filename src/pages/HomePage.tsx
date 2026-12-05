import type { Page } from '../types';
import { BigClock } from '../components/widgets/BigClock';
import { NextMeeting } from '../components/widgets/NextMeeting';
import { DayAgenda } from '../components/widgets/DayAgenda';
import { WeatherCard } from '../components/widgets/WeatherCard';
import { TasksPending } from '../components/widgets/TasksPending';
import { StockTicker } from '../components/widgets/StockTicker';
import { RadioCard } from '../components/widgets/RadioCard';
import { useCompactMode } from '../hooks/useCompactMode';

export function HomePage({ onNavigate }: { onNavigate?: (p: Page) => void }) {
  const compact = useCompactMode();

  // Los widgets ocultos no se montan: la Pi no pinta ni consulta lo que no se ve.
  if (compact) {
    return (
      <div className="compact-home">
        <WeatherCard compact />
        <NextMeeting compact />
      </div>
    );
  }

  return (
    <div className="dashboard-home flex h-full min-h-0 flex-col gap-4 p-6">
      {/* 3 columnas: reloj+reunión | agenda | meteo+tareas */}
      <div className="dashboard-home-grid grid min-h-0 flex-1 grid-cols-12 gap-4">
        {/* Izquierda: reloj + próxima reunión */}
        <div className="dashboard-home-left col-span-4 flex min-h-0 flex-col gap-4">
          <div className="min-h-0 flex-1 overflow-hidden">
            <BigClock />
          </div>
          <NextMeeting />
        </div>

        {/* Centro: agenda */}
        <div className="dashboard-home-center col-span-5 min-h-0">
          <DayAgenda onNavigate={onNavigate} />
        </div>

        {/* Derecha: meteorología + radio + tareas */}
        <div className="dashboard-home-right col-span-3 flex min-h-0 flex-col gap-4">
          <WeatherCard />
          <RadioCard />
          <div className="min-h-0 flex-1">
            <TasksPending />
          </div>
        </div>
      </div>

      {/* Cotizaciones */}
      <div className="dashboard-home-markets h-[176px] shrink-0">
        <StockTicker />
      </div>
    </div>
  );
}
