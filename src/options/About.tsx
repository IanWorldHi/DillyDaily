import { Panel } from '../ui/components/Panel';
import { extensionVersion } from '../ui/navigation';

export function About() {
  return (
    <Panel aria-labelledby="dd-about-title" className="dd-opt-section">
      <h2 id="dd-about-title" className="dd-display dd-opt-title">
        About
      </h2>
      <p>DillyDaily version {extensionVersion()}</p>
      <p>
        <b>Your data never leaves your browser.</b> DillyDaily has no servers and no analytics. It
        only reads the game sites you allow, and only to save the result you share.
      </p>
    </Panel>
  );
}
