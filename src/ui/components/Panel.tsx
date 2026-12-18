import type { HTMLAttributes } from 'react';
import './Panel.css';

/** A cream card-stock panel with an ink outline and hard shadow. */
export function Panel({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={['dd-panel', 'dd-surface', className].filter(Boolean).join(' ')}
      {...rest}
    />
  );
}

interface StatTileProps {
  value: string;
  label: string;
  /** Spoken instead of `value` when the value is a symbol (▲, ▼). */
  srValue?: string;
  accent?: boolean;
}

export function StatTile({ value, label, srValue, accent = false }: StatTileProps) {
  return (
    <div className={accent ? 'dd-stat dd-stat--accent' : 'dd-stat'}>
      {srValue ? (
        <>
          <b className="dd-display" aria-hidden="true">
            {value}
          </b>
          <span className="dd-visually-hidden">{srValue}</span>
        </>
      ) : (
        <b className="dd-display">{value}</b>
      )}
      <small>{label}</small>
    </div>
  );
}
