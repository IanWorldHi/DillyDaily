import type { ComponentType } from 'react';
import type { Game } from '../../../shared/types';
import { BandleArt } from './BandleArt';
import { ConnectionsArt } from './ConnectionsArt';
import { CostcodleArt } from './CostcodleArt';
import { FramedArt } from './FramedArt';
import { GenericArt } from './GenericArt';
import { GeoGuessrArt } from './GeoGuessrArt';
import { GlobleArt } from './GlobleArt';
import { KrillionArt } from './KrillionArt';
import { MiniArt } from './MiniArt';
import { StrandsArt } from './StrandsArt';
import { TimeGuessrArt } from './TimeGuessrArt';
import { TradleArt } from './TradleArt';
import { WordleArt } from './WordleArt';
import { WorldleArt } from './WorldleArt';

const ART: Record<string, ComponentType> = {
  wordle: WordleArt,
  connections: ConnectionsArt,
  strands: StrandsArt,
  mini: MiniArt,
  krillion: KrillionArt,
  timeguessr: TimeGuessrArt,
  geoguessr: GeoGuessrArt,
  worldle: WorldleArt,
  framed: FramedArt,
  costcodle: CostcodleArt,
  bandle: BandleArt,
  globle: GlobleArt,
  tradle: TradleArt,
};

/** Decorative illustration for a game (custom games get their initials). */
export function CardArt({
  game,
  className,
}: {
  game: Pick<Game, 'id' | 'name' | 'color'>;
  className?: string;
}) {
  const Art = ART[game.id];
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {Art ? <Art /> : <GenericArt name={game.name} color={game.color} />}
    </svg>
  );
}

export const hasArt = (id: string): boolean => id in ART;
