import React, { useEffect } from 'react';
import './BottomSheet.css';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sb-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sb-sheet">
        <div className="sb-sheet-header">
          <h2 className="sb-sheet-title">{title}</h2>
          <button type="button" className="sb-sheet-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="sb-sheet-body">{children}</div>
        {footer && <div className="sb-sheet-footer">{footer}</div>}
      </div>
    </div>
  );
};
