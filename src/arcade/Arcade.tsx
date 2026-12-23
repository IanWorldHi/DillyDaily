import {
  useEffect,
  useId,
  useRef,
  useState,
  type JSX,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { createArcade, type ArcadeController, type PointerInfo } from './loop';
import { NO_PERKS, perksSummary, type DailyPerks } from './perks';
import './arcade.css';

export interface ArcadeProps {
  /** Best score so far (shown as HI and BEST, and used for the NEW BEST flash). */
  high: number;
  /** Called once per finished run, including a run cut short when the popup closes. */
  onRunEnd: (score: number) => void;
  /** Today's cleared dailies, which grant perks for the next run. */
  perks?: DailyPerks;
}

function randomSeed(): number {
  return (Math.random() * 2 ** 32) >>> 0;
}

function loadFonts(): Promise<unknown> {
  // Canvas text does not trigger @font-face loading on its own.
  if (!('fonts' in document)) return Promise.resolve();
  return Promise.all([
    document.fonts.load('20px "Lilita One"'),
    document.fonts.load('500 12px Rubik'),
    document.fonts.load('700 10px Rubik'),
  ]);
}

function pointerInfo(event: PointerEvent<HTMLDivElement>): PointerInfo {
  return {
    id: event.pointerId,
    button: event.button,
    clientX: event.clientX,
    clientY: event.clientY,
    type: event.pointerType,
  };
}

export default function Arcade({ high, onRunEnd, perks = NO_PERKS }: ArcadeProps): JSX.Element {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<ArcadeController | null>(null);
  const highRef = useRef(high);
  const onRunEndRef = useRef(onRunEnd);
  const perksRef = useRef(perks);
  const [announcement, setAnnouncement] = useState('');
  const helpId = useId();
  const perksId = useId();

  useEffect(() => {
    highRef.current = high;
    onRunEndRef.current = onRunEnd;
    perksRef.current = perks;
    controllerRef.current?.redraw();
  }, [high, onRunEnd, perks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const root = document.documentElement;
    const controller = createArcade({
      canvas,
      themeRoot: root,
      getHigh: () => highRef.current,
      getPerks: () => perksRef.current,
      onRunEnd: (score) => onRunEndRef.current(score),
      announce: setAnnouncement,
      seed: randomSeed(),
    });
    controllerRef.current = controller;

    let alive = true;
    loadFonts()
      .catch(() => undefined)
      .then(() => {
        if (alive) controller.redraw();
      });

    const observer = new MutationObserver(() => controller.refreshTheme());
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') controller.suspend();
    };
    const onBlur = (): void => controller.suspend();
    const onPageHide = (): void => controller.finish();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', onPageHide);
    stage.focus({ preventScroll: true });

    return () => {
      alive = false;
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onPageHide);
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (controllerRef.current?.keyDown(event.key, event.repeat)) event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (controllerRef.current?.keyUp(event.key)) event.preventDefault();
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    stageRef.current?.focus({ preventScroll: true });
    // Keep receiving moves while dragging, even past the stage's edge. Capture throws for a
    // pointer that is no longer active (e.g. a synthetic event); dragging still works without it.
    if (event.button === 0) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // ignore
      }
    }
    controllerRef.current?.pointerDown(pointerInfo(event));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    controllerRef.current?.pointerMove(pointerInfo(event));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    controllerRef.current?.pointerUp(pointerInfo(event));
  };

  return (
    <div className="dd-arcade">
      {/* role="application" is right for a keyboard game (screen readers pass keys through), but
          jsx-a11y counts it as non-interactive. */}
      {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <div
        ref={stageRef}
        className="dd-arcade__stage"
        role="application"
        aria-label="Shuffle Storm game"
        aria-describedby={`${helpId} ${perksId}`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(event) => event.preventDefault()}
        onBlur={() => controllerRef.current?.suspend()}
      >
        <canvas ref={canvasRef} className="dd-arcade__canvas" aria-hidden="true" />
      </div>
      {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <p id={helpId} className="dd-arcade__help">
        Move: arrows, WASD or drag · Focus: hold Shift, right-click or two fingers · Wild Card: X,
        Space or double-tap · Pause: P
      </p>
      <p id={perksId} className="dd-arcade__sr">
        {perksSummary(perks)}
      </p>
      <div className="dd-arcade__sr" role="status" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}
