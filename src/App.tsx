import { useState } from 'react';
import type { Page } from './types';
import { DashboardLayout } from './layouts/DashboardLayout';
import { HomePage } from './pages/HomePage';
import { CalendarPage } from './pages/CalendarPage';
import { TasksPage } from './pages/TasksPage';
import { UptimePage } from './pages/UptimePage';
import { ServicesPage } from './pages/ServicesPage';
import { TradingViewPage } from './pages/TradingViewPage';

const VALID_PAGES: Page[] = ['home', 'calendar', 'tasks', 'uptime', 'services', 'tradingview'];

/** Deep-link: ?page=calendar|tasks|uptime útil para kiosk en la Raspberry Pi. */
function initialPage(): Page {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('page') as Page | null;
    if (fromUrl && VALID_PAGES.includes(fromUrl)) return fromUrl;
  } catch {
    /* sin URL disponible */
  }
  return 'home';
}

export default function App() {
  const [page, setPage] = useState<Page>(initialPage);

  function renderPage() {
    switch (page) {
      case 'home':
        return <HomePage onNavigate={setPage} />;
      case 'calendar':
        return <CalendarPage />;
      case 'tasks':
        return <TasksPage />;
      case 'uptime':
        return <UptimePage />;
      case 'services':
        return <ServicesPage />;
      case 'tradingview':
        return <TradingViewPage />;
    }
  }

  return (
    <DashboardLayout page={page} onNavigate={setPage}>
      {renderPage()}
    </DashboardLayout>
  );
}
