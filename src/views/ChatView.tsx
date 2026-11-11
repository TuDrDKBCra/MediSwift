import { useState, useRef, useEffect } from 'react';
import type { Theme } from '../types';
import type { PresenceRecord, ChatMessage, Announcement } from '../types/comms';
import { ROLE_LABELS } from '../constants/permissions';
import { MessageCircle, Megaphone, Send, Trash2, Reply, X, User, Info, Check, CheckCheck } from '../constants/icons';
import { UserProfileModal } from '../components/comms/UserProfileModal';

interface Props {
  theme: Theme;
  currentUid: string;
  senderName: string;
  presenceList: PresenceRecord[];
  messages: ChatMessage[];
  threadWith: (peerUid: string) => ChatMessage[];
  unreadByPeer: (peerUid: string) => number;
  onSendMessage: (toUid: string, toName: string, text: string, replyToId?: string) => Promise<void>;
  onMarkThreadRead: (peerUid: string) => Promise<void>;
  canBroadcast: boolean;
  canDeleteAnnouncements: boolean;
  announcements: Announcement[];
  onBroadcast: (title: string, body: string) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
}

function isOnline(p: PresenceRecord): boolean {
  if (p.online) return true;
  const last = new Date(p.lastSeen).getTime();
  return Date.now() - last < 90000;
}

export function ChatView({
  theme,
  currentUid,
  senderName,
  presenceList,
  messages,
  threadWith,
  unreadByPeer,
  onSendMessage,
  onMarkThreadRead,
  canBroadcast,
  canDeleteAnnouncements,
  announcements,
  onBroadcast,
  onDeleteAnnouncement,
}: Props) {
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [showAnnounce, setShowAnnounce] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [inspectingPeer, setInspectingPeer] = useState<PresenceRecord | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const others = presenceList.filter((p) => p.uid !== currentUid);
  const selected = others.find((p) => p.uid === selectedUid);
  const thread = selectedUid ? threadWith(selectedUid) : [];

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.length]);

  useEffect(() => {
    if (selectedUid) {
      onMarkThreadRead(selectedUid);
    }
  }, [selectedUid, thread.length, onMarkThreadRead]);

  const selectPeer = (uid: string) => {
    setSelectedUid(uid);
    setReplyTo(null);
    setDraft('');
  };

  const handleSend = async () => {
    if (!selectedUid || !selected || !draft.trim()) return;
    setSending(true);
    try {
      await onSendMessage(
        selectedUid,
        selected.staffNombre ?? selected.accountNombre,
        draft,
        replyTo?.id,
      );
      setDraft('');
      setReplyTo(null);
    } finally {
      setSending(false);
    }
  };

  const handleReply = (msg: ChatMessage) => {
    setReplyTo(msg);
    setDraft(`En respuesta a ${msg.fromName}: "${msg.text.slice(0, 80)}${msg.text.length > 80 ? '…' : ''}"\n`);
  };

  const handleBroadcast = async () => {
    if (!annTitle.trim() || !annBody.trim()) return;
    setBroadcasting(true);
    try {
      await onBroadcast(annTitle.trim(), annBody.trim());
      setAnnTitle('');
      setAnnBody('');
      setShowAnnounce(false);
    } finally {
      setBroadcasting(false);
    }
  };

  const getReplyPreview = (replyToId?: string) => {
    if (!replyToId) return null;
    return messages.find((m) => m.id === replyToId);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full min-h-[60vh]">
      <UserProfileModal
        peer={inspectingPeer}
        theme={theme}
        onClose={() => setInspectingPeer(null)}
      />

      <aside className={`lg:w-72 shrink-0 rounded-xl border flex flex-col overflow-hidden ${theme.panel}`}>
        <div className={`px-4 py-3 border-b ${theme.border} flex items-center justify-between`}>
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-mdc-blue dark:text-mdc-teal" strokeWidth={1.75} />
            <h2 className={`text-sm font-bold ${theme.text}`}>Personal en línea</h2>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
            {others.filter(isOnline).length} activos
          </span>
        </div>
        <ul className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-700">
          {others.length === 0 ? (
            <li className={`p-4 text-sm ${theme.muted}`}>No hay otros usuarios conectados.</li>
          ) : (
            others.map((p) => {
              const online = isOnline(p);
              const active = selectedUid === p.uid;
              const displayName = p.staffNombre ?? p.accountNombre;
              const unread = unreadByPeer(p.uid);
              return (
                <li key={p.uid}>
                  <button
                    type="button"
                    onClick={() => selectPeer(p.uid)}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 transition ${
                      active ? 'bg-mdc-blue/10 dark:bg-mdc-teal/15' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        online ? 'bg-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-800' : 'bg-slate-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${theme.text}`}>{displayName}</p>
                      <p className={`text-[10px] truncate ${theme.muted}`}>
                        {ROLE_LABELS[p.role]}{p.area ? ` · ${p.area}` : ''}
                      </p>
                    </div>
                    {unread > 0 && (
                      <span className="shrink-0 min-w-[18px] h-[18px] rounded-full bg-mdc-teal text-slate-950 text-[10px] font-bold flex items-center justify-center">
                        {unread}
                      </span>
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </aside>

      <div className={`flex-1 rounded-xl border flex flex-col overflow-hidden min-h-[400px] ${theme.panel}`}>
        {selected ? (
          <>
            <div className={`px-4 py-3 border-b ${theme.border} flex items-center justify-between gap-2`}>
              <div
                onClick={() => setInspectingPeer(selected)}
                className="flex items-center gap-2.5 cursor-pointer group"
                title="Ver perfil completo del personal"
              >
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-mdc-blue text-white flex items-center justify-center font-bold text-xs">
                    {(selected.staffNombre ?? selected.accountNombre).charAt(0).toUpperCase()}
                  </div>
                  <span
                    className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-slate-900 ${
                      isOnline(selected) ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className={`text-sm font-bold group-hover:text-mdc-blue dark:group-hover:text-mdc-teal transition ${theme.text}`}>
                      {selected.staffNombre ?? selected.accountNombre}
                    </p>
                    <Info className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100" />
                  </div>
                  <p className={`text-[10px] flex items-center gap-1.5 ${theme.muted}`}>
                    <span>{ROLE_LABELS[selected.role]}</span>
                    <span>·</span>
                    <span className={isOnline(selected) ? 'text-emerald-500 font-bold' : 'text-slate-400'}>
                      {isOnline(selected)
                        ? 'En línea'
                        : `Visto ${new Date(selected.lastSeen).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectingPeer(selected)}
                className="his-btn-secondary text-xs px-2.5 py-1.5 flex items-center gap-1"
              >
                <User className="w-3.5 h-3.5" />
                <span>Perfil</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {thread.length === 0 ? (
                <p className={`text-sm text-center ${theme.muted} py-8`}>Sin mensajes. Escriba para iniciar la conversación.</p>
              ) : (
                thread.map((m) => {
                  const mine = m.fromUid === currentUid;
                  const quoted = getReplyPreview(m.replyToId);
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] group`}>
                        <div
                          className={`rounded-xl px-3 py-2 text-sm ${
                            mine
                              ? 'bg-mdc-blue text-white rounded-br-sm shadow-sm'
                              : 'bg-slate-100 text-mdc-navy dark:bg-slate-700 dark:text-slate-100 rounded-bl-sm border border-slate-200 dark:border-slate-600'
                          }`}
                        >
                          {!mine && <p className="text-[10px] font-semibold opacity-70 mb-0.5">{m.fromName}</p>}
                          {quoted && (
                            <p className={`text-[10px] mb-1 pl-2 border-l-2 opacity-80 ${mine ? 'border-blue-200 bg-blue-800/30 p-1 rounded' : 'border-slate-400 bg-slate-200/50 dark:bg-slate-800/40 p-1 rounded'}`}>
                              {quoted.text.slice(0, 60)}{quoted.text.length > 60 ? '…' : ''}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                          <div className={`text-[9px] mt-1 flex items-center justify-end gap-1 ${mine ? 'text-blue-100' : theme.muted}`}>
                            <span>{new Date(m.createdAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</span>
                            {mine && (
                              <span className="font-bold inline-flex items-center" title={m.read ? 'Leído por el destinatario' : 'Entregado'}>
                                {m.read ? <CheckCheck className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                              </span>
                            )}
                          </div>
                        </div>
                        {!mine && (
                          <button
                            type="button"
                            onClick={() => handleReply(m)}
                            className={`mt-1 text-[11px] font-semibold flex items-center gap-1 ${theme.muted} hover:text-mdc-blue transition`}
                          >
                            <Reply className="w-3 h-3" strokeWidth={2} />
                            <span>Responder</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={threadEndRef} />
            </div>
            {replyTo && (
              <div className={`px-3 py-2 border-t ${theme.border} flex items-center justify-between text-xs ${theme.panelAlt}`}>
                <span className={theme.muted}>Respondiendo a {replyTo.fromName}</span>
                <button type="button" onClick={() => { setReplyTo(null); setDraft(''); }} className="p-1"><X className="w-3.5 h-3.5" /></button>
              </div>
            )}
            <div className={`p-3 border-t ${theme.border} flex gap-2`}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                placeholder=""
                className={`flex-1 px-3 py-2 rounded-lg border text-sm ${theme.input}`}
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={sending || !draft.trim()}
                className="his-btn-primary flex items-center gap-1.5 px-4"
              >
                <Send className="w-4 h-4" strokeWidth={1.75} />
                Enviar
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <MessageCircle className={`w-12 h-12 mb-3 ${theme.muted}`} strokeWidth={1.25} />
            <p className={`text-sm ${theme.muted}`}>Seleccione un miembro del personal para ver y responder mensajes.</p>
            <p className={`text-xs mt-1 ${theme.muted}`}>Sesión activa: <strong className={theme.text}>{senderName}</strong></p>
          </div>
        )}
      </div>

      <aside className={`lg:w-80 shrink-0 rounded-xl border flex flex-col overflow-hidden ${theme.panel}`}>
        <div className={`px-4 py-3 border-b ${theme.border} flex items-center justify-between`}>
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-mdc-gold" strokeWidth={1.75} />
            <h2 className={`text-sm font-bold ${theme.text}`}>Anuncios</h2>
          </div>
          {canBroadcast && (
            <button type="button" onClick={() => setShowAnnounce((v) => !v)} className="text-xs font-bold text-mdc-blue dark:text-mdc-teal hover:underline">
              {showAnnounce ? 'Cancelar' : '+ Nuevo'}
            </button>
          )}
        </div>

        {showAnnounce && canBroadcast && (
          <div className={`p-3 border-b ${theme.border} ${theme.panelAlt} space-y-2`}>
            <input
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder=""
              className={`w-full px-2 py-1.5 border rounded text-sm ${theme.input}`}
            />
            <textarea
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder=""
              rows={3}
              className={`w-full px-2 py-1.5 border rounded text-sm ${theme.input}`}
            />
            <button
              type="button"
              onClick={handleBroadcast}
              disabled={broadcasting || !annTitle.trim() || !annBody.trim()}
              className="his-btn-primary w-full text-xs"
            >
              {broadcasting ? 'Enviando…' : 'Publicar anuncio a todos'}
            </button>
          </div>
        )}

        <ul className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-700">
          {announcements.length === 0 ? (
            <li className={`p-4 text-sm ${theme.muted}`}>Sin anuncios recientes.</li>
          ) : (
            announcements.map((a) => (
              <li key={a.id} className="p-3 group">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm font-bold ${theme.text}`}>{a.title}</p>
                  {canDeleteAnnouncements && (
                    <button
                      type="button"
                      onClick={() => onDeleteAnnouncement(a.id)}
                      className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-100 dark:hover:bg-red-950 text-red-600"
                      title="Eliminar anuncio"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
                <p className={`text-xs mt-1 ${theme.muted} whitespace-pre-wrap`}>{a.body}</p>
                <p className={`text-[10px] mt-2 ${theme.muted}`}>
                  {a.fromName} · {new Date(a.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                </p>
              </li>
            ))
          )}
        </ul>
      </aside>
    </div>
  );
}