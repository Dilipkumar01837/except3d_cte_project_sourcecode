import type { PointerEvent } from 'react';

/** Decorative CSS 3D object: no canvas, remote assets, or live-data claims. */
export function CommandHologram() {
  function track(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    event.currentTarget.style.setProperty('--tilt-x', `${(((event.clientY - rect.top) / rect.height - 0.5) * -22).toFixed(2)}deg`);
    event.currentTarget.style.setProperty('--tilt-y', `${(((event.clientX - rect.left) / rect.width - 0.5) * 28).toFixed(2)}deg`);
  }

  return (
    <div
      className="command-hologram"
      aria-hidden="true"
      onPointerMove={track}
      onPointerLeave={(event) => {
        event.currentTarget.style.removeProperty('--tilt-x');
        event.currentTarget.style.removeProperty('--tilt-y');
      }}
    >
      <div className="command-holo-ambient" />
      <div className="command-holo-space">
        <div className="command-orbit command-orbit-a" />
        <div className="command-orbit command-orbit-b" />
        <div className="command-orbit command-orbit-c" />
        <div className="command-core"><span>&lt;/&gt;</span></div>
      </div>
      <div className="command-holo-floor" />
    </div>
  );
}
