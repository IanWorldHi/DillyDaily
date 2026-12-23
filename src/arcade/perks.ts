// Daily perks: every daily cleared today makes the next Shuffle Storm run a little stronger.

export interface DailyPerks {
  /** Tracked dailies with a result today. */
  cleared: number;
  /** Tracked dailies. */
  total: number;
}

export const NO_PERKS: DailyPerks = { cleared: 0, total: 0 };

/** Score multiplier for a run started with every tracked daily cleared. */
export const FULL_HOUSE_BONUS = 1.5;

export const startPower = (p: DailyPerks): number => (p.cleared >= 1 ? 2 : 1);
export const startsWithWild = (p: DailyPerks): boolean => p.cleared >= 2;
export const extraHearts = (p: DailyPerks): number => (p.cleared >= 3 ? 1 : 0);
export const isFullHouse = (p: DailyPerks): boolean => p.total > 0 && p.cleared >= p.total;

export interface PerkRow {
  name: string;
  detail: string;
  /** What it takes, e.g. "2 dailies" or "all 5". */
  need: string;
  unlocked: boolean;
}

/** The perk ladder as the title screen lists it. */
export function perkRows(p: DailyPerks): PerkRow[] {
  return [
    { name: 'Power up', detail: 'start at shot 2', need: '1 daily', unlocked: startPower(p) > 1 },
    { name: 'Wild Card', detail: 'starts charged', need: '2 dailies', unlocked: startsWithWild(p) },
    { name: 'Extra heart', detail: '4 hearts', need: '3 dailies', unlocked: extraHearts(p) > 0 },
    {
      name: 'Full house',
      detail: `score ×${FULL_HOUSE_BONUS}`,
      need: p.total > 0 ? `all ${p.total}` : 'all',
      unlocked: isFullHouse(p),
    },
  ];
}

/** One sentence for screen readers. */
export function perksSummary(p: DailyPerks): string {
  const on = perkRows(p).filter((r) => r.unlocked);
  const cleared = `${p.cleared} of ${p.total} dailies cleared today`;
  if (on.length === 0) return `${cleared}. Clear a daily to earn a perk for your next run.`;
  return `${cleared}. Perks this run: ${on.map((r) => `${r.name} (${r.detail})`).join(', ')}.`;
}
