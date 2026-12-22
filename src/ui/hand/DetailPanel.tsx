import { useState, type FormEvent } from 'react';
import type { DayKey, Game, Result } from '../../shared/types';
import { currentStreak } from '../../lib/streaks';
import { summarize } from '../../lib/stats';
import { Button, ExternalButton } from '../components/Button';
import { GameIcon } from '../components/GameIcon';
import { Panel, StatTile } from '../components/Panel';
import { useToast } from '../components/Toast';
import { useComparison } from '../hooks/useComparison';
import { useSend } from '../hooks/useSend';
import { takesScore } from '../games';
import { compactPoints, cornerScore } from '../scoreText';
import './DetailPanel.css';

interface Props {
  id: string;
  labelledBy: string;
  game: Game;
  today: Result | null;
  results: Result[];
  todayKey: DayKey;
}

const VERDICT = {
  better: { mark: '▲', text: 'ahead of the world' },
  worse: { mark: '▼', text: 'behind the world' },
  even: { mark: '=', text: 'level with the world' },
} as const;

/** The selected card's details and actions. */
export function DetailPanel({ id, labelledBy, game, today, results, todayKey }: Props) {
  const mine = results.filter((r) => r.gameId === game.id);
  const streak = currentStreak(
    mine.map((r) => r.dayKey),
    todayKey,
  );
  const { best, bestDisplay } = summarize(mine, game);
  // Tiles are narrow: '31k' rather than '31,000'.
  const bestText =
    best == null
      ? '—'
      : game.scoring.kind === 'points'
        ? compactPoints(best)
        : (bestDisplay ?? '—');
  const comparison = useComparison(game, results, todayKey);
  const avgRow = comparison?.rows[0];
  const verdict = avgRow?.verdict ? VERDICT[avgRow.verdict] : null;

  return (
    <Panel id={id} role="tabpanel" aria-labelledby={labelledBy} className="dd-detail">
      <div className="dd-detail__head">
        <GameIcon game={game} size={28} />
        <h2 className="dd-detail__name dd-display">{game.name}</h2>
        <span className={today ? 'dd-tag dd-tag--done' : 'dd-tag dd-tag--todo'}>
          {today ? 'CLEARED' : 'TO PLAY'}
        </span>
        {verdict && avgRow && (
          <span className="dd-detail__vs">
            you {avgRow.mine} · world {avgRow.theirs}
          </span>
        )}
      </div>
      <div className="dd-detail__stats">
        <StatTile label="Today" value={today ? cornerScore(game, today) : '—'} />
        <StatTile label="Streak" value={String(streak)} />
        <StatTile label="Best" value={bestText} />
        <StatTile
          label="Vs world"
          value={verdict?.mark ?? '—'}
          srValue={verdict?.text ?? 'no comparison'}
          accent={avgRow?.verdict === 'better'}
        />
      </div>
      <Actions game={game} today={today} />
    </Panel>
  );
}

function Actions({ game, today }: { game: Game; today: Result | null }) {
  const toast = useToast();
  const { pending, run } = useSend();
  const [score, setScore] = useState('');
  const [scoreError, setScoreError] = useState<string | null>(null);
  const scoreInputId = `dd-score-${game.id}`;

  const undo = async (after: 'toast' | 'silent' = 'toast') => {
    const data = await run({ type: 'UNDO_TODAY', gameId: game.id });
    if (data && after === 'toast') toast(`Removed today's ${game.name} result.`);
  };

  const markDone = async (e?: FormEvent) => {
    e?.preventDefault();
    let value: number | undefined;
    if (takesScore(game)) {
      const n = Number(score);
      if (score.trim() === '' || !Number.isFinite(n) || Math.abs(n) > 1e9) {
        setScoreError('Enter your score as a number.');
        return;
      }
      value = n;
    }
    setScoreError(null);
    const data = await run(
      value === undefined
        ? { type: 'MARK_DONE', gameId: game.id }
        : { type: 'MARK_DONE', gameId: game.id, score: value },
    );
    if (!data) return;
    setScore('');
    toast(data.duplicate ? `${game.name} was already done today.` : `${game.name} marked done.`, {
      tone: 'success',
      action: data.duplicate ? undefined : { label: 'Undo', onClick: () => void undo('silent') },
    });
  };

  return (
    <div className="dd-detail__actions">
      <ExternalButton href={game.url} size="sm" variant="primary">
        Play ↗
      </ExternalButton>
      {today ? (
        <Button size="sm" variant="plain" disabled={pending} onClick={() => void undo()}>
          Undo today
        </Button>
      ) : takesScore(game) ? (
        <form className="dd-detail__score" onSubmit={(e) => void markDone(e)} noValidate>
          <label htmlFor={scoreInputId} className="dd-visually-hidden">
            Your {game.name} score
          </label>
          <input
            id={scoreInputId}
            className="dd-input"
            inputMode="decimal"
            placeholder="Score"
            value={score}
            aria-invalid={scoreError ? true : undefined}
            aria-describedby={scoreError ? `${scoreInputId}-err` : undefined}
            onChange={(e) => setScore(e.target.value)}
          />
          <Button size="sm" variant="active" type="submit" disabled={pending}>
            Mark done
          </Button>
          {scoreError && (
            <p id={`${scoreInputId}-err`} className="dd-error-text dd-detail__err">
              {scoreError}
            </p>
          )}
        </form>
      ) : (
        <Button size="sm" variant="active" disabled={pending} onClick={() => void markDone()}>
          Mark done
        </Button>
      )}
    </div>
  );
}
