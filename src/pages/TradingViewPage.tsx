import { useEffect, useRef, useState } from 'react';
import { ExternalLink, LineChart, RefreshCw } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const STORAGE_KEY = 'personal-dashboard:tradingview-symbol';
const DEFAULT_SYMBOL = 'NASDAQ:AAPL';
const PRESETS = [
  { symbol: 'NASDAQ:AAPL', label: 'Apple' },
  { symbol: 'NASDAQ:NVDA', label: 'NVIDIA' },
  { symbol: 'BINANCE:BTCUSDT', label: 'Bitcoin' },
  { symbol: 'BINANCE:ETHUSDT', label: 'Ethereum' },
  { symbol: 'FX:EURUSD', label: 'EUR/USD' },
];

function loadSymbol(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored && /^[A-Z0-9._:-]+$/.test(stored) ? stored : DEFAULT_SYMBOL;
  } catch {
    return DEFAULT_SYMBOL;
  }
}

function TradingViewChart({ symbol, theme }: { symbol: string; theme: 'dark' | 'light' }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.replaceChildren();
    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget h-full w-full';
    container.appendChild(widget);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;
    script.text = JSON.stringify({
      autosize: true,
      symbol,
      interval: 'D',
      timezone: 'Europe/Madrid',
      theme,
      style: '1',
      locale: 'es',
      enable_publishing: false,
      allow_symbol_change: true,
      calendar: false,
      support_host: 'https://www.tradingview.com',
    });
    container.appendChild(script);

    return () => container.replaceChildren();
  }, [symbol, theme]);

  return (
    <div ref={containerRef} className="tradingview-widget-container trading-chart h-full min-h-[520px] w-full overflow-hidden rounded-2xl" />
  );
}

export function TradingViewPage() {
  const { theme } = useTheme();
  const [symbol, setSymbol] = useState(loadSymbol);
  const [input, setInput] = useState(symbol);

  function selectSymbol(next: string) {
    const normalized = next.trim().toUpperCase();
    if (!normalized || !/^[A-Z0-9._:-]+$/.test(normalized)) return;
    setSymbol(normalized);
    setInput(normalized);
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      /* almacenamiento no disponible */
    }
  }

  return (
    <div className="page page-trading flex h-full min-h-0 flex-col gap-5 overflow-y-auto p-6 scroll-slim">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <LineChart className="h-5 w-5 text-accent" />
            <h1 className="text-xl font-semibold tracking-tight">TradingView</h1>
          </div>
          <p className="mt-1 text-xs text-muted">Gráficos de mercado en tiempo real o diferido según el instrumento</p>
        </div>
        <a href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-muted transition-colors hover:bg-elevated hover:text-content">
          Abrir en TradingView <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>

      <Card className="trading-controls flex shrink-0 flex-wrap items-end gap-3 p-4">
        <label className="min-w-60 flex-1 text-xs text-muted">
          Símbolo
          <div className="mt-1 flex gap-2">
            <input value={input} onChange={(event) => setInput(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === 'Enter') selectSymbol(input); }} placeholder="NASDAQ:AAPL" className="min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-content outline-none focus:border-accent" aria-label="Símbolo de TradingView" />
            <Button variant="primary" onClick={() => selectSymbol(input)} aria-label="Cargar símbolo"><RefreshCw className="h-3.5 w-3.5" />Cargar</Button>
          </div>
        </label>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => <button key={preset.symbol} type="button" onClick={() => selectSymbol(preset.symbol)} className={`rounded-xl border px-3 py-2 text-xs transition-colors ${symbol === preset.symbol ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:bg-elevated hover:text-content'}`}>{preset.label}</button>)}
        </div>
      </Card>

      <Card className="trading-card min-h-[520px] flex-1 overflow-hidden p-1">
        <TradingViewChart symbol={symbol} theme={theme} />
      </Card>

      <p className="trading-note text-[11px] text-muted">Widget oficial de TradingView. La disponibilidad y el retraso de los datos dependen del mercado y del instrumento seleccionado.</p>
    </div>
  );
}
