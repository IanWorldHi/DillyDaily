import { useState } from 'react';
import './App.css';
import dailies from './dailies';
import DailyItem from './DailyItem';

function App() {
  // Which dailies are done, keyed by id, e.g. { wordle: true }.
  // A plain object (not a Set) so it can be saved as JSON in chrome.storage later.
  const [done, setDone] = useState({});

  function toggle(id) {
    setDone((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const doneCount = dailies.filter((daily) => done[daily.id]).length;

  return (
    <div className="App">
      <header className="App-header">
        <h1>DillyDaily</h1>
        <p>{doneCount} of {dailies.length} done</p>
      </header>
      <ul className="dailies">
        {dailies.map((daily) => (
          <DailyItem
            key={daily.id}
            daily={daily}
            checked={Boolean(done[daily.id])}
            onToggle={toggle}
          />
        ))}
      </ul>
    </div>
  );
}

export default App;
