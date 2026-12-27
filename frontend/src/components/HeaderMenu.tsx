import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/** Three-line menu in the header: orders, profile and sign out. */
export const HeaderMenu: React.FC<{ userName?: string; onSignOut: () => void }> = ({ userName, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={boxRef}
      className="hm"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="ks-box hm-button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="header-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="18" height="14" viewBox="0 0 18 14" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M0 1h18M0 7h18M0 13h18" />
        </svg>
      </button>
      {open && (
        <nav id="header-menu" className="hm-list" aria-label="Account">
          <Link to="/orders">My orders</Link>
          <Link to="/profile">{userName ? `Profile (${userName})` : 'Profile'}</Link>
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </nav>
      )}
    </div>
  );
};
