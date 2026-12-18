import './MascotSlot.css';

/** Where the mascot will live. Until it's designed, shows the "DD" two-card mark. */
export function MascotSlot({ size = 32 }: { size?: number }) {
  return (
    <span className="dd-mascot" style={{ width: size * 0.82, height: size }} aria-hidden="true">
      <i className="dd-mascot__back" />
      <i className="dd-mascot__front dd-display">DD</i>
    </span>
  );
}
