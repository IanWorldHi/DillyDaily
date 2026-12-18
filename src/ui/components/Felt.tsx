import './Felt.css';

/** The table texture: fractal-noise grain plus a vignette, both at theme-set opacities. */
export function Felt() {
  return (
    <div className="dd-felt" aria-hidden="true">
      <svg className="dd-felt__grain" width="100%" height="100%">
        <filter id="dd-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#dd-grain)" />
      </svg>
      <div className="dd-felt__vignette" />
    </div>
  );
}
