import { useId, useState } from 'react';
import type { DayKey, Game, Result, ResultSource } from '../../shared/types';
import type { Snapshot } from '../../data/read';
import { parseDayKey } from '../../lib/dates';
import { formatScore, summarize } from '../../lib/stats';
import { bestStreak, currentStreak } from '../../lib/streaks';
import { GameIcon } from '../components/GameIcon';
import { Panel, StatTile } from '../components/Panel';
import { allGames, trackedGames } from '../games';
import './views.css';

const SOURCE_LABEL: Record<ResultSource, string> = {
  auto: 'Captured automatically',
  paste: 'Pasted',
  manual: 'Marked by hand',
};

function SourceIcon({ source }: { source: ResultSource }) {
  const paths: Record<ResultSource, string> = {
    auto: 'M9 1L3 9h4l-1 6 6-8H8z', // lightning bolt
    paste: 'M5 2h6v2H5zM3 3h2v1h6V3h2v12H3z', // clipboard
    manual: 'M2 8l4 4 8-9', // check mark
  };
  return (
    <span className="dd-source" title={SOURCE_LABEL[source]}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        <path
          d={paths[source]}
          fill={source === 'manual' ? 'none' : 'currentColor'}
          stroke="currentColor"
          strokeWidth={source === 'manual' ? 2.4 : 1}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="dd-visually-hidden">{SOURCE_LABEL[source]}</span>
    </span>
  );
}

const shortDate = (key: DayKey) =>
  parseDayKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Games worth a stats page: the tracked ones, then any others that have results. */
function statGames(snapshot: Snapshot): Game[] {
  const tracked = trackedGames(snapshot.settings);
  const trackedIds = new Set(tracked.map((g) => g.id));
  const withResults = new Set(snapshot.results.map((r) => r.gameId));
  const others = allGames(snapshot.settings).filter(
    (g) => !trackedIds.has(g.id) && withResults.has(g.id),
  );
  return [...tracked, ...others];
}

export function StatsView({ snapshot, today }: { snapshot: Snapshot; today: DayKey }) {
  const games = statGames(snapshot);
  const pickerId = useId();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const game = games.find((g) => g.id === pickedId) ?? games[0];

  if (!game) {
    return (
      <Panel className="dd-view-card">
        <h2 className="dd-display dd-view-card__title">No stats yet</h2>
        <p>Play a daily and your stats will show up here.</p>
      </Panel>
    );
  }

  return (
    <div className="dd-stack">
      {/* Native radios: arrow keys move the pick, Tab leaves the group. */}
      <div className="dd-chooser" role="radiogroup" aria-labelledby={pickerId}>
        <span id={pickerId} className="dd-label dd-title-text dd-chooser__label">
          Game
        </span>
        {games.map((g) => (
          <label key={g.id} className="dd-chooser__chip" title={g.name}>
            <input
              type="radio"
              name={pickerId}
              className="dd-visually-hidden"
              value={g.id}
              checked={g.id === game.id}
              onChange={() => setPickedId(g.id)}
            />
            <GameIcon game={g} size={24} />
            <span className="dd-visually-hidden">{g.name}</span>
          </label>
        ))}
      </div>
      <GameStats game={game} results={snapshot.results} today={today} />
    </div>
  );
}

function GameStats({ game, results, today }: { game: Game; results: Result[]; today: DayKey }) {
  const mine = results.filter((r) => r.gameId === game.id);
  const s = summarize(mine, game);
  const days = mine.map((r) => r.dayKey);
  const scored = game.scoring.kind !== 'check';
  const headingId = useId();

  return (
    <>
      <Panel aria-labelledby={headingId}>
        <h2 id={headingId} className="dd-display dd-panel-title dd-with-icon">
          <GameIcon game={game} size={28} />
          {game.name}
        </h2>
        <div className="dd-detail__stats">
          <StatTile label="Played" value={String(s.played)} />
          <StatTile
            label="Win %"
            value={s.winRate == null ? '—' : String(Math.round(s.winRate * 100))}
          />
          <StatTile label="Streak" value={String(currentStreak(days, today))} />
          <StatTile label="Best run" value={String(bestStreak(days))} />
        </div>
        {scored && (
          <div className="dd-detail__stats dd-stats__row2">
            <StatTile label="Best" value={s.bestDisplay ?? '—'} />
            <StatTile
              label="Average"
              value={s.average == null ? '—' : formatScore(game, s.average)}
            />
          </div>
        )}
      </Panel>
      {scored && <Distribution rows={s.distribution} gameName={game.name} />}
      <Panel aria-label={`Recent ${game.name} results`}>
        <h3 className="dd-display dd-panel-subtitle">Recent</h3>
        {s.recent.length === 0 ? (
          <p className="dd-hint">No results yet.</p>
        ) : (
          <ol className="dd-recent">
            {s.recent.map((r) => (
              <li key={r.id}>
                <span className="dd-recent__date">{shortDate(r.dayKey)}</span>
                <span className="dd-recent__score">
                  {r.failed ? `Failed (${r.display})` : r.display}
                </span>
                <SourceIcon source={r.source} />
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}

function Distribution({
  rows,
  gameName,
}: {
  rows: { label: string; count: number }[];
  gameName: string;
}) {
  const headingId = useId();
  const max = Math.max(0, ...rows.map((r) => r.count));
  return (
    <Panel aria-labelledby={headingId}>
      <h3 id={headingId} className="dd-display dd-panel-subtitle">
        Score distribution
      </h3>
      {max === 0 ? (
        <p className="dd-hint">Nothing to chart yet.</p>
      ) : (
        <ul className="dd-dist" aria-label={`${gameName}: number of games for each result`}>
          {rows.map((row) => (
            <li key={row.label} className="dd-dist__row">
              <span className="dd-dist__label">
                {row.label === 'X' ? (
                  <>
                    X<span className="dd-visually-hidden"> (failed)</span>
                  </>
                ) : (
                  row.label
                )}
              </span>
              <span className="dd-dist__track" aria-hidden="true">
                <span
                  className="dd-dist__bar"
                  style={{ width: row.count === 0 ? 0 : `max(6px, ${(row.count / max) * 100}%)` }}
                />
              </span>
              <span className="dd-dist__count">
                {row.count}
                <span className="dd-visually-hidden">{row.count === 1 ? ' game' : ' games'}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
