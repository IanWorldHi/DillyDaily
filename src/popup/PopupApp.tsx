import { useState } from 'react';
import { Button } from '../ui/components/Button';
import { Dock, VIEW_PANEL_ID, viewTabId, type ViewId } from '../ui/components/Dock';
import { Felt } from '../ui/components/Felt';
import { DatePill, Header } from '../ui/components/Header';
import { GameImagesProvider } from '../ui/components/GameImages';
import { Panel } from '../ui/components/Panel';
import { dayLabel } from '../ui/dayLabel';
import { useSnapshot } from '../ui/hooks/useSnapshot';
import { useToday } from '../ui/hooks/useToday';
import { openOptions } from '../ui/navigation';
import { useApplyTheme } from '../ui/theme/useApplyTheme';
import { ArcadeView } from '../ui/views/ArcadeView';
import { HandView } from '../ui/views/HandView';
import { StatsView } from '../ui/views/StatsView';
import { VsView } from '../ui/views/VsView';
import './popup.css';

export function PopupApp() {
  const state = useSnapshot();
  const today = useToday();
  const [view, setView] = useState<ViewId>('hand');
  useApplyTheme(state.snapshot?.settings.theme);

  let body;
  if (state.status === 'loading') {
    body = <p className="dd-popup__msg dd-title-text">Dealing your hand…</p>;
  } else if (state.status === 'error') {
    body = (
      <Panel className="dd-view-card" role="alert">
        <h2 className="dd-display dd-view-card__title">Couldn’t read your data</h2>
        <p>
          Close the popup and open it again. If this keeps happening, export a backup from Settings.
        </p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </Panel>
    );
  } else {
    const { snapshot } = state;
    body =
      view === 'hand' ? (
        <HandView snapshot={snapshot} today={today} />
      ) : view === 'stats' ? (
        <StatsView snapshot={snapshot} today={today} />
      ) : view === 'vs' ? (
        <VsView snapshot={snapshot} today={today} />
      ) : (
        <ArcadeView snapshot={snapshot} today={today} />
      );
  }

  return (
    <GameImagesProvider images={state.snapshot?.images}>
      <div className="dd-popup">
        <Felt />
        <Header>
          <DatePill label={dayLabel(today)} />
        </Header>
        <main
          id={VIEW_PANEL_ID}
          className="dd-popup__view"
          role="tabpanel"
          aria-labelledby={viewTabId(view)}
        >
          {body}
        </main>
        <Dock view={view} onChange={setView} onManage={openOptions} />
      </div>
    </GameImagesProvider>
  );
}
