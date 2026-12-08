import { useState } from 'react';
import type { Announcement } from '../types/comms';
import { Megaphone, X } from '../constants/icons';

interface Props {
  announcement: Announcement;
}

export function AnnouncementBanner({ announcement }: Props) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <div
      className="relative px-4 py-2.5 bg-mdc-gold text-slate-950 border-b border-amber-500 flex items-start gap-3 shadow-sm"
      role="alert"
    >
      <Megaphone className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} />
      <div className="flex-1 min-w-0 pr-8">
        <p className="font-bold text-sm">{announcement.title}</p>
        <p className="text-xs mt-0.5 whitespace-pre-wrap">{announcement.body}</p>
        <p className="text-[10px] mt-1 opacity-85">
          {announcement.fromName} · {new Date(announcement.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="absolute top-2 right-2 p-1 rounded hover:bg-amber-600/20"
        aria-label="Cerrar anuncio"
      >
        <X className="w-4 h-4" strokeWidth={1.75} />
      </button>
    </div>
  );
}