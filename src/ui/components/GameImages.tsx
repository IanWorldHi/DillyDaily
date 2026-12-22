// Custom games' pictures (PNG data URLs from chrome.storage.local), shared with every icon and
// card below the provider. Each value is checked again when read, so nothing but a base64 PNG
// data URL ever reaches an <img src>.

import { createContext, useContext, type ReactNode } from 'react';
import { isIconImage } from '../../shared/validate';

const NONE: Readonly<Record<string, string>> = {};
const GameImagesContext = createContext<Readonly<Record<string, string>>>(NONE);

export function GameImagesProvider({
  images,
  children,
}: {
  images: Readonly<Record<string, string>> | undefined;
  children: ReactNode;
}) {
  return <GameImagesContext value={images ?? NONE}>{children}</GameImagesContext>;
}

/** The value if it is a safe picture to render, else null. */
export const safeImage = (v: unknown): string | null => (isIconImage(v) ? v : null);

/** A game's stored picture, or null. */
export function useGameImage(id: string): string | null {
  const images = useContext(GameImagesContext);
  return Object.hasOwn(images, id) ? safeImage(images[id]) : null;
}
