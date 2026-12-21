'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { BuilderIcon } from '@/components/subjects/chemistry/builder/BuilderIcon';
import styles from './appSheet.module.css';

/**
 * Bottom sheet used across the Molecule Kit app. It is a modal <dialog>, so focus is trapped and the
 * Android back button (AppNavigation) dispatches "cancel", which closes it through onClose.
 */
export function AppSheet({ open, title, onClose, children, tall }: { open: boolean; title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = overflow; };
  }, [open]);
  if (!open) return null;
  return <dialog ref={ref} className={`${styles.sheet} ${tall ? styles.tall : ''}`} aria-labelledby={heading}
    onCancel={(e) => { e.preventDefault(); onClose(); }}
    onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={styles.body}>
      <div className={styles.head}>
        <h2 id={heading}>{title}</h2>
        <button className={styles.close} autoFocus aria-label="Close" onClick={onClose}><BuilderIcon name="close" /></button>
      </div>
      {children}
    </div>
  </dialog>;
}
