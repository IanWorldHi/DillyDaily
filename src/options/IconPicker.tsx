import { useId, useState, type ChangeEvent } from 'react';
import { GLYPHS, type CustomIcon, type GlyphId } from '../shared/types';
import { isHexColor } from '../shared/validate';
import { CardArt } from '../ui/components/art/CardArt';
import { Button } from '../ui/components/Button';
import { GameIcon } from '../ui/components/GameIcon';
import { GLYPH_LABELS } from '../ui/components/glyphs';
import { IMAGE_TYPES, encodeIcon } from './iconImage';

export const ICON_COLORS: readonly { color: string; label: string }[] = [
  { color: '#2b8ad9', label: 'Blue' },
  { color: '#5b4bdb', label: 'Indigo' },
  { color: '#9b59b6', label: 'Purple' },
  { color: '#e8746a', label: 'Coral' },
  { color: '#c94c4c', label: 'Red' },
  { color: '#f0b429', label: 'Gold' },
  { color: '#6aaa64', label: 'Green' },
  { color: '#3f9c8f', label: 'Teal' },
];

export const DEFAULT_ICON: CustomIcon = { glyph: null, color: '#2b8ad9' };

export interface IconChoice {
  icon: CustomIcon;
  /** A PNG data URL made by encodeIcon, or null. */
  image: string | null;
}

interface Props {
  /** The game's name, for the initials option and the preview. */
  name: string;
  value: IconChoice;
  onChange: (next: IconChoice) => void;
}

/** Symbol, colour and optional picture for a custom game, with a live preview. */
export function IconPicker({ name, value, onChange }: Props) {
  const id = useId();
  const [status, setStatus] = useState<{ tone: 'error' | 'busy'; text: string } | null>(null);
  const { icon, image } = value;
  const preview = { id: 'custom-preview', name: name.trim() || 'My game', color: icon.color, icon };

  const setIcon = (next: Partial<CustomIcon>) => onChange({ image, icon: { ...icon, ...next } });

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // picking the same file again should still fire
    if (!file) return;
    setStatus({ tone: 'busy', text: 'Preparing picture…' });
    try {
      onChange({ icon, image: await encodeIcon(file) });
      setStatus(null);
    } catch (err) {
      setStatus({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Couldn’t use that picture.',
      });
    }
  };

  return (
    <div className="dd-iconpick">
      <div className="dd-iconpick__preview" aria-hidden="true">
        <div className="dd-iconpick__card">
          <CardArt game={preview} image={image} className="dd-iconpick__art" />
          <span className="dd-iconpick__card-name">{preview.name}</span>
        </div>
        <div className="dd-iconpick__sizes">
          <GameIcon game={preview} image={image} size={40} />
          <GameIcon game={preview} image={image} size={24} />
        </div>
      </div>

      <div className="dd-iconpick__controls">
        <fieldset className="dd-iconpick__set">
          <legend className="dd-label">Symbol</legend>
          {image && <p className="dd-hint">Your picture is shown instead while it’s set.</p>}
          <div className="dd-iconpick__grid">
            {[null, ...GLYPHS].map((glyph: GlyphId | null) => (
              <label
                key={glyph ?? 'initials'}
                className="dd-iconpick__opt"
                title={glyph ? GLYPH_LABELS[glyph] : 'Initials'}
              >
                <input
                  type="radio"
                  name={`${id}-glyph`}
                  className="dd-visually-hidden"
                  checked={icon.glyph === glyph}
                  onChange={() => setIcon({ glyph })}
                />
                <GameIcon game={{ ...preview, icon: { ...icon, glyph } }} image={null} size={30} />
                <span className="dd-visually-hidden">
                  {glyph ? GLYPH_LABELS[glyph] : 'Initials'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="dd-iconpick__set">
          <legend className="dd-label">Colour</legend>
          <div className="dd-iconpick__swatches">
            {ICON_COLORS.map(({ color, label }) => (
              <label key={color} className="dd-iconpick__swatch" title={label}>
                <input
                  type="radio"
                  name={`${id}-color`}
                  className="dd-visually-hidden"
                  checked={icon.color.toLowerCase() === color}
                  onChange={() => setIcon({ color })}
                />
                <i style={{ backgroundColor: color }} />
                <span className="dd-visually-hidden">{label}</span>
              </label>
            ))}
            <label className="dd-iconpick__custom">
              <input
                type="color"
                value={icon.color.toLowerCase()}
                onChange={(e) => {
                  if (isHexColor(e.target.value)) setIcon({ color: e.target.value.toLowerCase() });
                }}
              />
              Custom colour
            </label>
          </div>
        </fieldset>

        <div className="dd-iconpick__set">
          <span className="dd-label">Picture (optional)</span>
          <div className="dd-iconpick__pic">
            <label className="dd-btn dd-display dd-btn--plain dd-btn--sm dd-iconpick__upload">
              <input
                type="file"
                accept={IMAGE_TYPES.join(',')}
                className="dd-visually-hidden"
                aria-describedby={`${id}-pic-status`}
                onChange={(e) => void onFile(e)}
              />
              Upload image
            </label>
            {image && (
              <Button
                size="sm"
                variant="plain"
                onClick={() => {
                  onChange({ icon, image: null });
                  setStatus(null);
                }}
              >
                Remove image
              </Button>
            )}
          </div>
          <p
            id={`${id}-pic-status`}
            className={status?.tone === 'error' ? 'dd-error-text' : 'dd-hint'}
            aria-live="polite"
          >
            {status?.text ?? 'PNG, JPEG, WebP or GIF up to 2 MB. It’s cropped to a square.'}
          </p>
        </div>
      </div>
    </div>
  );
}
