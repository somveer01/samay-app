// App-styled replacements for window.confirm / alert: a confirm sheet and short toasts.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './components/Icon.tsx';
import { useSession } from './session.tsx';

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel: string;
  /** Red button and bin icon, for things that can't be undone. */
  danger?: boolean;
}

type Tone = 'success' | 'error' | 'info';

interface Feedback {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: (message: string, tone?: Tone) => void;
}

const Ctx = createContext<Feedback | null>(null);
/** A message to show after the page reloads (used after restoring a backup). */
const AFTER_RELOAD = 'samay.toast';
export const toastAfterReload = (message: string) => sessionStorage.setItem(AFTER_RELOAD, message);

const TOAST_ICON: Record<Tone, IconName> = { success: 'check', error: 'alert', info: 'check' };

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { p } = useSession();
  const [ask, setAsk] = useState<(ConfirmOptions & { done: (ok: boolean) => void }) | null>(null);
  const [note, setNote] = useState<{ id: number; message: string; tone: Tone } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const nextId = useRef(0);

  const toast = useCallback((message: string, tone: Tone = 'success') => setNote({ id: ++nextId.current, message, tone }), []);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((done) => setAsk({ ...options, done })), []);

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), note.tone === 'error' ? 5000 : 2600);
    return () => clearTimeout(id);
  }, [note]);

  useEffect(() => {
    const pending = sessionStorage.getItem(AFTER_RELOAD);
    if (!pending) return;
    sessionStorage.removeItem(AFTER_RELOAD);
    toast(pending);
  }, [toast]);

  useEffect(() => { if (ask && !dialog.current?.open) dialog.current?.showModal(); }, [ask]);

  const answer = (ok: boolean) => {
    ask?.done(ok);
    dialog.current?.close();
    setAsk(null);
  };

  const value = useMemo(() => ({ confirm, toast }), [confirm, toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {ask && (
        // Escape / back gesture and a tap outside the sheet both mean "no".
        <dialog ref={dialog} className="sheet" aria-labelledby="sheet-title"
          onCancel={(e) => { e.preventDefault(); answer(false); }}
          onClick={(e) => { if (e.target === e.currentTarget) answer(false); }}>
          <div className="sheet-body">
            <div className={ask.danger ? 'sheet-icon danger' : 'sheet-icon'}><Icon name={ask.danger ? 'trash' : 'alert'} size={26} /></div>
            <h2 id="sheet-title" className="h2">{ask.title}</h2>
            {ask.body && <p className="muted">{ask.body}</p>}
            <div className="sheet-actions">
              <button type="button" className="btn btn-lg" autoFocus onClick={() => answer(false)}>{p(['Rehne do', 'Cancel'])}</button>
              <button type="button" className={ask.danger ? 'btn btn-lg btn-delete' : 'btn btn-lg btn-dark'} onClick={() => answer(true)}>{ask.confirmLabel}</button>
            </div>
          </div>
        </dialog>
      )}
      <div className="toast-area" role="status" aria-live="polite">
        {note && (
          <div key={note.id} className={`toast toast-${note.tone}`}>
            <span className="toast-icon"><Icon name={TOAST_ICON[note.tone]} size={16} /></span>
            <span>{note.message}</span>
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

export function useFeedback(): Feedback {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFeedback outside FeedbackProvider');
  return v;
}
