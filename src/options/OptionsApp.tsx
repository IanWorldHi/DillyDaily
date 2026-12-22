import { Felt } from '../ui/components/Felt';
import { Header } from '../ui/components/Header';
import { GameImagesProvider } from '../ui/components/GameImages';
import { Panel } from '../ui/components/Panel';
import { useSnapshot } from '../ui/hooks/useSnapshot';
import { useApplyTheme } from '../ui/theme/useApplyTheme';
import { About } from './About';
import { CustomGameForm } from './CustomGameForm';
import { DataSection } from './DataSection';
import { ManageSection } from './ManageSection';
import { Onboarding } from './Onboarding';
import { ThemePicker } from './ThemePicker';
import './options.css';

export function OptionsApp() {
  const state = useSnapshot();
  useApplyTheme(state.snapshot?.settings.theme);

  return (
    <GameImagesProvider images={state.snapshot?.images}>
      <div className="dd-options">
        <Felt />
        <div className="dd-options__col">
          <Header />
          <main className="dd-options__main">
            {state.status === 'loading' && <p className="dd-title-text">Loading…</p>}
            {state.status === 'error' && (
              <Panel role="alert" className="dd-opt-section">
                <p>Couldn’t read your DillyDaily data. Reload the page to try again.</p>
              </Panel>
            )}
            {state.status === 'ready' &&
              (state.snapshot.settings.onboarded ? (
                <>
                  <ManageSection settings={state.snapshot.settings} />
                  <CustomGameForm settings={state.snapshot.settings} />
                  <ThemePicker current={state.snapshot.settings.theme} />
                  <DataSection />
                  <About />
                </>
              ) : (
                <>
                  <Onboarding settings={state.snapshot.settings} />
                  <ThemePicker current={state.snapshot.settings.theme} />
                </>
              ))}
          </main>
        </div>
      </div>
    </GameImagesProvider>
  );
}
