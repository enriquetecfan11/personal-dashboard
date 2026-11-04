export type RadioStationId = 'cope' | 'onda-cero';

export interface RadioStation {
  id: RadioStationId;
  name: string;
  shortName: string;
  streamUrl: string;
  accent: string;
}

export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'cope',
    name: 'Cadena COPE',
    shortName: 'COPE',
    streamUrl: 'https://hls-directo01-cope-stream.flumotion.com/playlist.m3u8',
    accent: '#4f7cff',
  },
  {
    id: 'onda-cero',
    name: 'Onda Cero',
    shortName: 'Onda Cero',
    streamUrl: 'https://atres-live.ondacero.es/live/ondacero/master.m3u8',
    accent: '#7bb23b',
  },
];

export const DEFAULT_RADIO_STATION: RadioStationId = 'cope';
