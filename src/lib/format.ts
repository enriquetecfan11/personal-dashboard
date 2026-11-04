/** Formatea horas en 24h: "09:30" */
export function fmtTime(d: Date): string {
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "hace 30 s" · "hace 4 min" · "hace 2 h" */
export function relTime(d: Date, now: Date): string {
  const diffMs = now.getTime() - d.getTime();
  const s = Math.max(1, Math.round(diffMs / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const dd = Math.round(h / 24);
  return `hace ${dd} d`;
}

/** Fecha corta para chips: "Hoy" · "Mañana" · "27 oct" */
export function fmtDue(d: Date, now: Date): string {
  const dayDiff = Math.round(
    (startOfDay(d).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  if (dayDiff === 0) return 'Hoy';
  if (dayDiff === 1) return 'Mañana';
  if (dayDiff === -1) return 'Ayer';
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

export function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

/** Lunes de la semana (00:00). */
export function startOfWeek(base: Date): Date {
  const d = startOfDay(base);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function fmtNum(value: number, decimals = 2): string {
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtSignedPct(pct: number): string {
  const sign = pct > 0 ? '+' : '';
  return `${sign}${fmtNum(pct, 2)} %`;
}
