import { useRef, useState, type ChangeEvent } from 'react';
import { LIMITS } from '../shared/messages';
import { localDayKey } from '../lib/dates';
import { Button } from '../ui/components/Button';
import { Dialog } from '../ui/components/Dialog';
import { Panel } from '../ui/components/Panel';
import { useToast } from '../ui/components/Toast';
import { send } from '../ui/api';
import { friendlyError } from '../ui/errors';

type Status = { tone: 'ok' | 'error'; text: string } | null;

function download(json: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  // Give the download a moment to start before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataSection() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const exportData = async () => {
    setBusy(true);
    const reply = await send({ type: 'EXPORT_DATA' });
    setBusy(false);
    if (!reply.ok) {
      setStatus({ tone: 'error', text: friendlyError(reply.error) });
      return;
    }
    download(JSON.stringify(reply.data.file, null, 2), `dillydaily-${localDayKey()}.json`);
    setStatus({ tone: 'ok', text: `Exported ${reply.data.file.results.length} results.` });
  };

  const importData = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = ''; // so choosing the same file again still fires
    if (!file) return;
    if (file.size > LIMITS.importBytes) {
      setStatus({
        tone: 'error',
        text: 'That file is too large to be a DillyDaily export (5 MB max).',
      });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setStatus({
        tone: 'error',
        text: "That file isn't valid JSON, so it can't be a DillyDaily export.",
      });
      return;
    }
    setBusy(true);
    const reply = await send({ type: 'IMPORT_DATA', file: parsed });
    setBusy(false);
    if (!reply.ok) {
      setStatus({ tone: 'error', text: friendlyError(reply.error) });
      return;
    }
    const n = reply.data.results;
    setStatus({ tone: 'ok', text: `Imported ${n} new ${n === 1 ? 'result' : 'results'}.` });
  };

  const deleteAll = async () => {
    setBusy(true);
    const reply = await send({ type: 'DELETE_ALL_DATA' });
    setBusy(false);
    setConfirming(false);
    if (reply.ok) toast('All DillyDaily data was deleted.', { tone: 'success' });
    else toast(friendlyError(reply.error), { tone: 'error' });
  };

  return (
    <Panel aria-labelledby="dd-data-title" className="dd-opt-section">
      <h2 id="dd-data-title" className="dd-display dd-opt-title">
        Your data
      </h2>
      <p>Everything is stored in your browser. Export a backup, or move it to another computer.</p>
      <div className="dd-opt-actions">
        <Button onClick={() => void exportData()} disabled={busy}>
          Export
        </Button>
        <Button variant="plain" onClick={() => fileRef.current?.click()} disabled={busy}>
          Import…
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="dd-visually-hidden"
          tabIndex={-1}
          aria-label="Import a DillyDaily export file"
          onChange={(e) => void importData(e)}
        />
        <Button variant="danger" onClick={() => setConfirming(true)} disabled={busy}>
          Delete all data
        </Button>
      </div>
      <p className={status?.tone === 'error' ? 'dd-error-text' : 'dd-hint'} role="status">
        {status?.text ?? ''}
      </p>
      {confirming && (
        <DeleteDialog
          busy={busy}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void deleteAll()}
        />
      )}
    </Panel>
  );
}

function DeleteDialog({
  busy,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState('');
  const ready = typed === 'DELETE';
  return (
    <Dialog title="Delete all data?" onClose={onCancel}>
      <p>
        This removes every result, your dailies, custom games and arcade scores from this browser.
        It can’t be undone. Export a backup first if you might want them back.
      </p>
      <form
        className="dd-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onConfirm();
        }}
      >
        <div className="dd-field">
          <label htmlFor="dd-delete-confirm">Type DELETE to confirm</label>
          <input
            id="dd-delete-confirm"
            className="dd-input"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        <div className="dd-opt-actions">
          <Button variant="plain" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={!ready || busy}>
            Delete everything
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
