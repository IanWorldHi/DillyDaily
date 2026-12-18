import type { ReactNode } from 'react';
import { MascotSlot } from './MascotSlot';
import './Header.css';

/** Wordmark row shared by the popup and the options page. */
export function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="dd-header">
      <MascotSlot />
      <h1 className="dd-header__word dd-display dd-title-text">DillyDaily</h1>
      {children}
    </header>
  );
}

export function DatePill({ label }: { label: string }) {
  return <span className="dd-pill">{label}</span>;
}
