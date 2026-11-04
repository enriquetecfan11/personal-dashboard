import {
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { CalendarEvent, CalendarSource } from '../../types';
import { fmtDuration, fmtLongDay, fmtShortDate, isOngoing } from '../../lib/events';
import { addDays, fmtTime, isSameDay } from '../../lib/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface EventDetailsModalProps {
  event: CalendarEvent;
  source?: CalendarSource;
  onClose: () => void;
}

/** Detalle de evento en un <dialog> nativo (foco, Escape y backdrop). */
export function EventDetailsModal({ event, source, onClose }: EventDetailsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const color = source?.color ?? '#64748b';
  const calendarName = source?.name ?? event.calendarName ?? 'Calendario';
  const ongoing = isOngoing(event, new Date());
  const endInclusive = event.allDay ? addDays(event.end, -1) : event.end;
  const sameDay = isSameDay(event.start, endInclusive);
  const dateLabel = sameDay
    ? fmtLongDay(event.start)
    : `${fmtShortDate(event.start)} – ${fmtShortDate(endInclusive)}`;

  const timeLabel = event.allDay
    ? 'Todo el día'
    : `${fmtTime(event.start)} – ${fmtTime(event.end)}`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="event-details-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[min(560px,calc(100vw-3rem))] max-h-[calc(100vh-4rem)] overflow-hidden rounded-2xl border border-line bg-card p-0 text-content shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex max-h-[calc(100vh-4rem)] flex-col">
        <div className="flex items-start gap-3 border-b border-line p-5">
          <span
            className="mt-1 h-10 w-1 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
              <span className="truncate">{calendarName}</span>
              {event.allDay && <Badge variant="neutral">Todo el día</Badge>}
              {ongoing && <Badge variant="red">Ahora</Badge>}
            </div>
            <h2
              id="event-details-title"
              className="mt-1.5 text-xl font-semibold leading-tight tracking-tight"
            >
              {event.title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-elevated hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scroll-slim p-5">
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <p className="text-sm">{dateLabel}</p>
          </div>

          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <p className="text-sm tabular-nums">
              {timeLabel}
              {!event.allDay && (
                <span className="text-muted">
                  {' '}
                  · {fmtDuration((event.end.getTime() - event.start.getTime()) / 60_000)}
                </span>
              )}
            </p>
          </div>

          {event.location && (
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <p className="min-w-0 break-words text-sm">{event.location}</p>
            </div>
          )}

          {event.meetingUrl && (
            <div className="flex items-start gap-3">
              <Video className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <a
                href={event.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
              >
                Unirse a la videollamada
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {event.description && (
            <div className="mt-1 rounded-xl border border-line bg-elevated/50 p-3">
              <p className="whitespace-pre-line break-words text-xs leading-relaxed text-muted">
                {event.description}
              </p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line p-4">
          {event.htmlLink ? (
            <a
              href={event.htmlLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
            >
              Abrir en Google Calendar
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <span />
          )}
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </dialog>
  );
}
