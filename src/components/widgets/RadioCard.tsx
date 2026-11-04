import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Pause, Play, Radio, Volume2, VolumeX } from 'lucide-react';
import { RADIO_STATIONS, DEFAULT_RADIO_STATION, type RadioStationId } from '../../config/radio';
import { Card } from '../ui/Card';

const STORAGE_KEY = 'personal-dashboard-radio-station';

function initialStation(): RadioStationId {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) as RadioStationId | null;
    if (stored && RADIO_STATIONS.some((station) => station.id === stored)) return stored;
  } catch {
    /* localStorage puede no estar disponible en modo kiosco privado. */
  }
  return DEFAULT_RADIO_STATION;
}

/** Reproductor compacto de emisoras en directo para la pantalla principal. */
export function RadioCard() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [stationId, setStationId] = useState<RadioStationId>(initialStation);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [error, setError] = useState<string | null>(null);

  const station = RADIO_STATIONS.find((item) => item.id === stationId) ?? RADIO_STATIONS[0];

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, stationId);
    } catch {
      /* La emisora elegida se conserva al menos mientras la página siga abierta. */
    }
  }, [stationId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    let disposed = false;
    const wasPlaying = playing;
    setError(null);
    hlsRef.current?.destroy();
    hlsRef.current = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();

    const playIfNeeded = () => {
      if (!disposed && wasPlaying) {
        void audio.play().catch(() => setPlaying(false));
      }
    };

    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hlsRef.current = hls;
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal && !disposed) setError('No se ha podido conectar con la emisora');
      });
      hls.on(Hls.Events.MANIFEST_PARSED, playIfNeeded);
      hls.loadSource(station.streamUrl);
      hls.attachMedia(audio);
    } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
      audio.src = station.streamUrl;
      audio.addEventListener('canplay', playIfNeeded, { once: true });
    } else {
      setError('Este navegador no admite el formato de la emisora');
    }

    return () => {
      disposed = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
    // La emisora es la única dependencia intencionada: playing se lee como valor previo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationId]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio || error) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio.play().then(() => setPlaying(true)).catch(() => {
        setError('Pulsa de nuevo para iniciar la reproducción');
      });
    }
  }

  function selectStation(nextId: RadioStationId) {
    if (nextId === stationId) return;
    setStationId(nextId);
  }

  return (
    <Card className="dashboard-widget dashboard-radio flex shrink-0 flex-col gap-3 p-4">
      <audio
        ref={audioRef}
        aria-label={`Audio en directo de ${station.name}`}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${playing ? 'pulse-dot' : ''}`}
            style={{ backgroundColor: `${station.accent}22`, color: station.accent }}
          >
            <Radio className="h-4.5 w-4.5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Radio en directo</p>
            <p className="truncate text-sm font-semibold">{station.name}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={playing ? 'Pausar radio' : 'Reproducir radio'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: station.accent }}
          disabled={Boolean(error)}
        >
          {playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
        </button>
      </div>

      <div className="flex gap-1.5">
        {RADIO_STATIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectStation(item.id)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
              item.id === stationId ? 'bg-elevated text-content' : 'text-muted hover:bg-elevated/70 hover:text-content'
            }`}
            aria-pressed={item.id === stationId}
          >
            {item.shortName}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 text-muted">
        {volume === 0 ? <VolumeX className="h-3.5 w-3.5 shrink-0" /> : <Volume2 className="h-3.5 w-3.5 shrink-0" />}
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          aria-label="Volumen de la radio"
          className="h-1 min-w-0 flex-1 accent-accent"
        />
      </div>

      {error && <p className="text-[10px] leading-4 text-amber-500">{error}</p>}
    </Card>
  );
}
