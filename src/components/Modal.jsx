import { X } from 'lucide-react';
import { useEffect } from 'react';

export default function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal-panel ${wide ? 'max-w-[720px]' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-line-light">
          <h2 className="text-[18px] font-bold text-ink tracking-[-0.01em]">{title}</h2>
          <button onClick={onClose} className="btn-icon -mr-2 -mt-1 text-ink-muted hover:text-ink hover:bg-[#F3F4F2] rounded-lg" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="px-5 sm:px-6 py-5">
          {children}
        </div>
      </div>
    </div>
  );
}
