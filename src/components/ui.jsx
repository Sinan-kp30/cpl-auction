import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { STATUS } from '../engine/auctionEngine.js';

/* ------------------------------ toasts ------------------------------ */

const toastListeners = new Set();
let toastId = 0;
export const toast = (message, kind = 'error') => toastListeners.forEach((l) => l({ id: ++toastId, message, kind }));

/** Runs a store dispatch result through the toast system. Returns true on success. */
export function report(result, successMessage) {
  if (!result.ok) { toast(result.error, 'error'); return false; }
  if (successMessage) toast(successMessage, 'success');
  return true;
}

export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const l = (t) => {
      setItems((cur) => [...cur.slice(-3), t]);
      setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== t.id)), t.kind === 'error' ? 4500 : 2400);
    };
    toastListeners.add(l);
    return () => toastListeners.delete(l);
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className={`pointer-events-auto flex max-w-[34rem] items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-card backdrop-blur ${
              t.kind === 'error' ? 'border-unsold/40 bg-[#2a1519]/95 text-[#ffb4b4]' : 'border-sold/40 bg-[#0e2a1f]/95 text-[#9af0c6]'
            }`}
          >
            {t.kind === 'error' ? <AlertTriangle size={16} className="shrink-0" /> : <CheckCircle2 size={16} className="shrink-0" />}
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------ modal ------------------------------ */

export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-xl' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className={`relative flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-[0_40px_90px_-20px_rgba(0,0,0,0.9)]`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-6 py-4">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
                {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
              </div>
              <button className="btn-icon -mr-2" onClick={onClose} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] bg-bg/40 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', tone = 'gold', onConfirm, onClose, children }) {
  const cls = { gold: 'btn-gold', sold: 'btn-sold', danger: 'btn-unsold' }[tone];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width="max-w-md"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className={cls} onClick={onConfirm} autoFocus>{confirmLabel}</button>
        </>
      }
    >
      {body && <p className="text-sm leading-relaxed text-muted">{body}</p>}
      {children}
    </Modal>
  );
}

/* ------------------------------ bits ------------------------------ */

export const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="label mb-1.5 block">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
  </label>
);

export function StatusChip({ status }) {
  const map = {
    [STATUS.AVAILABLE]: 'chip-available',
    [STATUS.IN_AUCTION]: 'chip-live',
    [STATUS.SOLD]: 'chip-sold',
    [STATUS.UNSOLD]: 'chip-unsold',
  };
  return <span className={map[status] ?? 'chip'}>{status === STATUS.IN_AUCTION && <span className="live-dot h-1.5 w-1.5 rounded-full bg-gold" />}{status}</span>;
}

export const SampleTag = () => <span className="chip-sample" title="Sample data – fully editable">Sample</span>;

export const EmptyState = ({ icon: Icon, title, children }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
    {Icon && <Icon size={28} className="mb-3 text-gold" />}
    <p className="font-bold">{title}</p>
    {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
  </div>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-[28px] font-extrabold leading-none tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2.5">{children}</div>
  </div>
);
