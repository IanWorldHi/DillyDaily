import type { ComponentType } from 'react';
import type { Game } from '../../../shared/types';
import { safeImage, useGameImage } from '../GameImages';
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
import './CardArt.css';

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

/**
 * Decorative illustration for a game. Custom games show their picture if they have one, else
 * their glyph or initials.
 */
export function CardArt({
  game,
  className,
  image,
}: {
  game: Pick<Game, 'id' | 'name' | 'color' | 'icon'>;
  className?: string;
  /** Overrides the stored picture (the icon picker's preview); null shows none. */
  image?: string | null;
}) {
  const Art = Object.hasOwn(ART, game.id) ? ART[game.id] : undefined;
  const stored = useGameImage(game.id);
  const picture = Art ? null : safeImage(image === undefined ? stored : image);
  if (picture) {
    return (
      <span className={['dd-art-pic', className].filter(Boolean).join(' ')} aria-hidden="true">
        <img src={picture} alt="" draggable={false} />
      </span>
    );
  }
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {Art ? <Art /> : <GenericArt name={game.name} color={game.color} icon={game.icon} />}
    </svg>
  );
}

export const hasArt = (id: string): boolean => id in ART;
