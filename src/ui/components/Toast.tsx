import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import './Toast.css';

export interface ToastOptions {
  tone?: 'info' | 'error' | 'success';
  action?: { label: string; onClick: () => void };
  /** ms before it hides itself. */
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
  message: string;
}

type Show = (message: string, options?: ToastOptions) => void;

const ToastContext = createContext<Show>(() => {});

/** Shows a short message at the bottom of the page. Safe to call from any component. */
export const useToast = () => useContext(ToastContext);

const DEFAULT_MS = 4000;
const WITH_ACTION_MS = 7000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback(
    (id: number) => setItems((list) => list.filter((t) => t.id !== id)),
    [],
  );

  const show = useCallback<Show>((message, options = {}) => {
    const id = nextId.current++;
    // Keep at most 3 on screen; the newest wins.
    setItems((list) => [...list.slice(-2), { id, message, ...options }]);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="dd-toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <Toast key={t.id} item={t} onDone={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ item, onDone }: { item: ToastItem; onDone: (id: number) => void }) {
  const { id, message, tone = 'info', action, duration } = item;

  useEffect(() => {
    const timer = setTimeout(() => onDone(id), duration ?? (action ? WITH_ACTION_MS : DEFAULT_MS));
    return () => clearTimeout(timer);
  }, [id, duration, action, onDone]);

  return (
    <div className={`dd-toast dd-surface dd-toast--${tone}`}>
      <span className="dd-toast__msg">{message}</span>
      {action && (
        <button
          type="button"
          className="dd-toast__action dd-display"
          onClick={() => {
            action.onClick();
            onDone(id);
          }}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        className="dd-toast__close"
        aria-label="Dismiss"
        onClick={() => onDone(id)}
      >
        ×
      </button>
    </div>
  );
}
