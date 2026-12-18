import {
  useEffect,
  useId,
  useRef,
  useState,
  type JSX,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { createArcade, type ArcadeController } from './loop';
import './arcade.css';

export interface ArcadeProps {
  /** Best score so far (shown as HI and used for the NEW BEST flash). */
  high: number;
  /** Called once per finished run, including a run cut short when the popup closes. */
  onRunEnd: (score: number) => void;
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
  ]);
}

export default function Arcade({ high, onRunEnd }: ArcadeProps): JSX.Element {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<ArcadeController | null>(null);
  const highRef = useRef(high);
  const onRunEndRef = useRef(onRunEnd);
  const [announcement, setAnnouncement] = useState('');
  const helpId = useId();

  useEffect(() => {
    highRef.current = high;
    onRunEndRef.current = onRunEnd;
    controllerRef.current?.redraw();
  }, [high, onRunEnd]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const root = document.documentElement;
    const controller = createArcade({
      canvas,
      themeRoot: root,
      getHigh: () => highRef.current,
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
    if (event.button !== 0) return;
    stageRef.current?.focus({ preventScroll: true });
    controllerRef.current?.pointerDown();
  };
  const onPointerUp = (): void => controllerRef.current?.pointerUp();

  return (
    <div className="dd-arcade">
      {/* role="application" is right for a keyboard game (screen readers pass keys through), but
          jsx-a11y counts it as non-interactive. */}
      {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <div
        ref={stageRef}
        className="dd-arcade__stage"
        role="application"
        aria-label="Dilly Run game"
        aria-describedby={helpId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerUp}
        onBlur={() => controllerRef.current?.suspend()}
      >
        <canvas ref={canvasRef} className="dd-arcade__canvas" aria-hidden="true" />
      </div>
      {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <p id={helpId} className="dd-arcade__help">
        Space or ↑ jump (hold for higher) · ↓ duck · P pause · tap to jump
      </p>
      <div className="dd-arcade__sr" role="status" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}
