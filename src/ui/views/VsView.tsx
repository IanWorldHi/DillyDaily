import type { DayKey, Game, Result } from '../../shared/types';
import type { Snapshot } from '../../data/read';
import type { Verdict } from '../../lib/stats';
import { isHttpUrl } from '../../shared/validate';
import { GameIcon } from '../components/GameIcon';
import { Panel } from '../components/Panel';
import { useComparison } from '../hooks/useComparison';
import { trackedGames } from '../games';
import './views.css';

const VERDICT_TEXT: Record<Verdict, string> = { better: 'Ahead', worse: 'Behind', even: 'Even' };

export function VsView({ snapshot, today }: { snapshot: Snapshot; today: DayKey }) {
  const games = trackedGames(snapshot.settings);
  if (games.length === 0) {
    return (
      <Panel className="dd-view-card">
        <h2 className="dd-display dd-view-card__title">Nothing to compare</h2>
        <p>Add some dailies to see how you stack up against published averages.</p>
      </Panel>
    );
  }
  return (
    <div className="dd-stack">
      <h2 className="dd-display dd-title-text dd-view-heading">You vs. the world</h2>
      {games.map((game) => (
        <VsCard key={game.id} game={game} results={snapshot.results} today={today} />
      ))}
    </div>
  );
}

function VsCard({ game, results, today }: { game: Game; results: Result[]; today: DayKey }) {
  const comparison = useComparison(game, results, today);
  return (
    <Panel aria-label={game.name} className="dd-vs">
      <h3 className="dd-display dd-panel-subtitle dd-with-icon">
        <GameIcon game={game} size={24} />
        {game.name}
      </h3>
      {!comparison ? (
        <p className="dd-hint">Loading…</p>
      ) : (
        <>
          <table className="dd-vs__table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="dd-visually-hidden">Measure</span>
                </th>
                <th scope="col">You</th>
                <th scope="col">Them</th>
                <th scope="col">
                  <span className="dd-visually-hidden">Verdict</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.mine}</td>
                  <td>{row.theirs}</td>
                  <td>
                    {row.verdict && (
                      <span className={`dd-verdict dd-verdict--${row.verdict}`}>
                        {VERDICT_TEXT[row.verdict]}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="dd-hint dd-vs__note">
            {comparison.note}{' '}
            {comparison.source && isHttpUrl(comparison.source) && (
              <a href={comparison.source} target="_blank" rel="noopener noreferrer">
                Source
              </a>
            )}
          </p>
        </>
      )}
    </Panel>
  );
}
