import { useId, useState, type FormEvent } from 'react';
import { LIMITS } from '../../shared/messages';
import type { Game } from '../../shared/types';
import { send } from '../api';
import { Button } from '../components/Button';
import { GameIcon } from '../components/GameIcon';
import { friendlyError } from '../errors';
import './PasteBox.css';

type Status = { tone: 'ok' | 'error'; text: string; game?: Game } | null;

/**
 * For games without auto-capture: paste the game's Share text to save a result.
 * @param games  the catalog and custom games, to show the saved game's icon
 */
export function PasteBox({ games }: { games: readonly Game[] }) {
  const id = useId();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) {
      setStatus({ tone: 'error', text: 'Paste the text from the game’s Share button first.' });
      return;
    }
    if (value.length > LIMITS.shareText) {
      setStatus({
        tone: 'error',
        text: `That’s too long for a share (max ${LIMITS.shareText} characters).`,
      });
      return;
    }
    setPending(true);
    const reply = await send({ type: 'PASTE_SHARE', text: value });
    setPending(false);
    if (!reply.ok) {
      setStatus({ tone: 'error', text: friendlyError(reply.error) });
      return;
    }
    const { name, result, duplicate } = reply.data;
    setText('');
    setStatus({
      tone: 'ok',
      game: games.find((g) => g.id === result.gameId),
      text: duplicate
        ? `${name} ${result.display} was already saved.`
        : `Saved ${name}: ${result.display}`,
    });
  };

  return (
    <details className="dd-paste dd-surface">
      <summary className="dd-display">Paste a result</summary>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <label htmlFor={`${id}-text`} className="dd-label">
          Share text
        </label>
        <textarea
          id={`${id}-text`}
          className="dd-input dd-paste__text"
          rows={3}
          maxLength={LIMITS.shareText}
          placeholder={'Wordle 1,642 3/6\n⬛🟨⬛⬛⬛ …'}
          value={text}
          aria-describedby={`${id}-status`}
          onChange={(e) => {
            setText(e.target.value);
            setStatus(null);
          }}
        />
        <div className="dd-paste__row">
          <p
            id={`${id}-status`}
            className={status?.tone === 'error' ? 'dd-error-text' : 'dd-hint dd-paste__ok'}
            aria-live="polite"
          >
            {status?.game && <GameIcon game={status.game} size={16} />}
            {status?.text ?? ''}
          </p>
          <Button type="submit" size="sm" disabled={pending}>
            Save
          </Button>
        </div>
      </form>
    </details>
  );
}
