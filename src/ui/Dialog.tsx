import { createContext, useContext, useState, useLayoutEffect, useRef, type ReactNode } from 'react';

type Photo = { src?: string; alt: string };
const Maximize = createContext<(index: number) => void>(() => {});

export function PhotoButton({ index = 0, children }: { index?: number; children: ReactNode }) {
  const maximize = useContext(Maximize);
  return <button type="button" className="photo-button" onClick={() => maximize(index)}>{children}</button>;
}

function PhotoView({ photo, close }: { photo: Photo; close: () => void }) {
  const view = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [anchor, zoom] = useState<{ x: number; y: number; u: number; v: number } | null>(null);
  function measure() {
    const { naturalWidth, naturalHeight } = image.current!;
    const width = naturalWidth / devicePixelRatio;
    const height = naturalHeight / devicePixelRatio;
    const box = pane.current!;
    if (width > box.clientWidth || height > box.clientHeight) setSize({ width, height });
    else {
      setSize(undefined);
      zoom(null);
    }
  }
  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  useLayoutEffect(() => {
    if (!anchor) return;
    const rect = image.current!.getBoundingClientRect();
    pane.current!.scrollBy(rect.left + rect.width * anchor.u - anchor.x, rect.top + rect.height * anchor.v - anchor.y);
  }, [anchor]);
  const timer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    view.current!.focus({ preventScroll: true });
    return () => clearTimeout(timer.current);
  }, []);
  function reveal() {
    view.current!.classList.add('moving');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => view.current?.classList.remove('moving'), 1400);
  }
  return (
    <div className="photo-view" tabIndex={-1} ref={view} onPointerMove={reveal} onPointerDown={reveal}
      onKeyDown={e => {
        if (!anchor || !e.key.startsWith('Arrow')) return;
        e.preventDefault();
        e.stopPropagation();
        pane.current!.scrollBy(e.key === 'ArrowLeft' ? -80 : e.key === 'ArrowRight' ? 80 : 0,
          e.key === 'ArrowUp' ? -80 : e.key === 'ArrowDown' ? 80 : 0);
      }}>
      <div className="photo-scroll" ref={pane}>
        <img ref={image} src={photo.src} alt={photo.alt} referrerPolicy="no-referrer" draggable={false}
          onLoad={measure} style={anchor ? size : undefined}
          className={anchor ? 'actual' : size ? 'magnifiable' : ''}
          onPointerDown={e => {
            drag.current = null;
            if (!anchor || e.pointerType !== 'mouse' || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const { scrollLeft: left, scrollTop: top } = pane.current!;
            drag.current = { x: e.clientX, y: e.clientY, left, top, moved: false };
          }}
          onPointerMove={e => {
            const start = drag.current;
            if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const dx = start.x - e.clientX, dy = start.y - e.clientY;
            if (!start.moved && Math.hypot(dx, dy) < 4) return;
            start.moved = true;
            pane.current!.scrollTo(start.left + dx, start.top + dy);
          }}
          onClick={e => {
            if (!size || drag.current?.moved) return;
            if (anchor) return zoom(null);
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX, y = e.clientY;
            zoom({ x, y, u: (x - rect.left) / rect.width, v: (y - rect.top) / rect.height });
          }} />
      </div>
      <button type="button" aria-label="Return to panel" onClick={close}>×</button>
    </div>
  );
}

type Props = {
  photos?: Photo[];
  label: string;
  title: string;
  context: ReactNode;
  shortcut: 'E' | 'M' | 'B' | 'V';
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  onEdit?: () => void;
  type?: string;
  className?: string;
};

type KeyboardLock = { lock(keys: string[]): Promise<void>; unlock(): void };

export function Dialog({ photos = [], label, title, context, shortcut, onClose, actions, onBack, onEdit, children, type, className = '' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useRef(false);
  const [index, setIndex] = useState<number | null>(null);
  const photo = index === null ? undefined : photos[Math.min(index, photos.length - 1)];
  const opener = useRef<HTMLElement | null>(null);
  function maximize(i: number) {
    opener.current = document.activeElement as HTMLElement;
    setIndex(i);
  }
  useLayoutEffect(() => {
    if (!photo && opener.current) {
      setIndex(null);
      (opener.current.isConnected ? opener.current : ref.current)?.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [photo]);

  useLayoutEffect(() => {
    const box = ref.current!;
    box.showModal();
    // The editor waits for Tab: a caret in it would swallow the letter that closes the dialog.
    // A link is never where a dialog opens: leaving the game is rare, and a ring on it draws the eye. Tab reaches it.
    const action = box.querySelector<HTMLElement>(
      '.panel-body :is(button,input,textarea,select,summary):not(:disabled,[aria-disabled=true],.editor *,.edit-start,.photo-button,.piece-edit *)',
    );
    (onBack ? box : action ?? box).focus({ preventScroll: true });
    const keyboard = (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
    const lock = document.fullscreenElement && keyboard?.lock ? keyboard : null;
    // Permission and support vary. The close button and shortcut always work.
    void lock?.lock(['Escape']).catch(() => {});
    return () => {
      lock?.unlock();
      box.close();
    };
  }, []);

  function escape() {
    if (photo) return setIndex(null);
    if (onBack) {
      const keep = ref.current?.querySelector<HTMLButtonElement>('.delete-piece [role=group] button');
      if (keep) keep.click();
      else onBack();
      return;
    }
    const editor = ref.current?.querySelector<HTMLButtonElement>('.cancel-edit')?.form;
    if (editor) editor.reset();
    else onClose();
  }

  useLayoutEffect(() => {
    // Listen above the dialog too: disabling the focused control during a save
    // can temporarily move focus to the document.
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      const box = ref.current!;
      if (e.key === 'Tab') {
        // Native inertness excludes the HUD, but Tab can still reach browser chrome.
        const items = Array.from(
          box.querySelectorAll<HTMLElement>('button,input,textarea,select,video[controls],a[href],summary,[tabindex],[contenteditable=true]'),
        ).filter(
          (el) => el.tabIndex >= 0 && !el.closest('[inert]') && !el.matches(':disabled, details:not([open]) > :not(summary) *') && el.getClientRects().length,
        );
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (!items.includes(document.activeElement as HTMLElement) || document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
        return;
      }
      const target = e.target as HTMLElement;
      if (photo && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        setIndex((photos.indexOf(photo) + (e.key === 'ArrowRight' ? 1 : -1) + photos.length) % photos.length);
        return;
      }
      const edit = e.code === 'KeyP' && !photo && onEdit;
      const zoom = e.code === 'KeyZ' && photos.length > 0;
      if (
        e.key !== 'Escape' &&
        ((!zoom && !edit && e.code !== 'Key' + shortcut) || target.isContentEditable || target.matches?.('input:not([type=checkbox]):not([type=range]),textarea,select'))
      )
        return;
      e.stopPropagation();
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'Escape' || (zoom && photo)) escape();
      else if (zoom) maximize(0);
      else if (edit) edit();
      else onClose();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [shortcut, onClose, photos, photo, onBack, onEdit]);

  return (
    <dialog
      ref={ref}
      className={'panel ' + className}
      data-type={type}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        escape();
      }}
      onPointerDown={(e) => {
        backdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdrop.current && e.target === e.currentTarget) onClose();
      }}
    >
      <header className="panel-head" inert={!!photo}>
        <div>
          <span className="panel-room">{context}</span>
          {title && <h2>{title}</h2>}
        </div>
        <div className="row panel-actions">
          {!!photos.length && <button type="button" className="maximize" onClick={() => maximize(0)}>Maximize <kbd>Z</kbd></button>}
          {actions}
          <button type="button" className="close" onClick={onClose} aria-label="Close">
            Close <kbd>{shortcut}</kbd> {!onBack && <kbd>Esc</kbd>}
          </button>
        </div>
      </header>
      <div className="panel-body" inert={!!photo}>
        <Maximize.Provider value={maximize}>{children}</Maximize.Provider>
      </div>
      {photo && <PhotoView key={index + '/' + photo.src} photo={photo} close={escape} />}
    </dialog>
  );
}
