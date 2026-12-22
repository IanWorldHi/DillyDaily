import { useState, type FormEvent } from 'react';
import type { Better, Settings } from '../shared/types';
import { LIMITS } from '../shared/messages';
import { isHttpUrl } from '../shared/validate';
import { Button } from '../ui/components/Button';
import { Panel } from '../ui/components/Panel';
import { useToast } from '../ui/components/Toast';
import { useSend } from '../ui/hooks/useSend';
import { DEFAULT_ICON, IconPicker, type IconChoice } from './IconPicker';

type Scoring = 'check' | Better;

interface Errors {
  name?: string;
  url?: string;
}

export function validateCustomGame(name: string, url: string): Errors {
  const errors: Errors = {};
  const n = name.trim();
  if (!n) errors.name = 'Give the game a name.';
  else if (n.length > LIMITS.gameName)
    errors.name = `Keep the name under ${LIMITS.gameName + 1} characters.`;
  const u = url.trim();
  if (u && !isHttpUrl(u)) errors.url = 'Use a web address starting with https:// or http://.';
  return errors;
}

export function CustomGameForm({ settings }: { settings: Settings }) {
  const toast = useToast();
  const { pending, run } = useSend();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [scoring, setScoring] = useState<Scoring>('check');
  const [look, setLook] = useState<IconChoice>({ icon: DEFAULT_ICON, image: null });
  const [errors, setErrors] = useState<Errors>({});
  const full = settings.customGames.length >= LIMITS.customGames;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateCustomGame(name, url);
    setErrors(found);
    if (found.name || found.url) return;
    const data = await run({
      type: 'ADD_CUSTOM_GAME',
      name: name.trim(),
      ...(url.trim() ? { url: url.trim() } : {}),
      ...(scoring === 'check' ? {} : { better: scoring }),
      icon: look.icon,
      ...(look.image ? { image: look.image } : {}),
    });
    if (!data) return;
    toast(`Added ${name.trim()}.`, { tone: 'success' });
    setName('');
    setUrl('');
    setScoring('check');
    setLook({ icon: DEFAULT_ICON, image: null });
  };

  return (
    <Panel aria-labelledby="dd-custom-title" className="dd-opt-section">
      <h2 id="dd-custom-title" className="dd-display dd-opt-title">
        Add your own game
      </h2>
      {full ? (
        <p className="dd-hint">
          You have {LIMITS.customGames} custom games, the most DillyDaily can keep.
        </p>
      ) : (
        <form className="dd-form" onSubmit={(e) => void submit(e)} noValidate>
          <div className="dd-field">
            <label htmlFor="dd-custom-name">Name</label>
            <input
              id="dd-custom-name"
              className="dd-input"
              value={name}
              maxLength={LIMITS.gameName}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? 'dd-custom-name-err' : undefined}
              onChange={(e) => setName(e.target.value)}
            />
            {errors.name && (
              <p id="dd-custom-name-err" className="dd-error-text">
                {errors.name}
              </p>
            )}
          </div>
          <div className="dd-field">
            <label htmlFor="dd-custom-url">Link (optional)</label>
            <input
              id="dd-custom-url"
              className="dd-input"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={url}
              maxLength={LIMITS.url}
              aria-invalid={errors.url ? true : undefined}
              aria-describedby={errors.url ? 'dd-custom-url-err' : undefined}
              onChange={(e) => setUrl(e.target.value)}
            />
            {errors.url && (
              <p id="dd-custom-url-err" className="dd-error-text">
                {errors.url}
              </p>
            )}
          </div>
          <fieldset className="dd-radios">
            <legend className="dd-label">Scoring</legend>
            {(
              [
                ['check', 'Check-off (just done or not)'],
                ['higher', 'Score: higher is better'],
                ['lower', 'Score: lower is better'],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="dd-radio">
                <input
                  type="radio"
                  name="dd-custom-scoring"
                  value={value}
                  checked={scoring === value}
                  onChange={() => setScoring(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <fieldset className="dd-radios">
            <legend className="dd-label">Icon</legend>
            <IconPicker name={name} value={look} onChange={setLook} />
          </fieldset>
          <div>
            <Button type="submit" disabled={pending}>
              Add game
            </Button>
          </div>
        </form>
      )}
    </Panel>
  );
}
