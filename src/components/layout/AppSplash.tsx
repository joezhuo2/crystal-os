/**
 * Full-window "Luma / Loading…" splash. index.html shows the same markup
 * (and holds the `boot-*` styles) before the bundle loads; this keeps it
 * on screen while the saved session is restored, so start-up goes from splash
 * straight to the app with no blank frame.
 */
export default function AppSplash({ status = "Loading…" }: { status?: string }) {
  return (
    <div className="boot-splash boot-scene" role="status" aria-label="Loading Luma">
      <div className="boot-splash-panel boot-glass">
        <LumaIcon />
        <h1 className="boot-splash-title">Luma</h1>
        <div className="boot-splash-bar" />
        <p className="boot-splash-status">{status}</p>
      </div>
    </div>
  );
}

/** The Luma star, for splash and sign-in screens. */
export function LumaIcon({ className = "boot-splash-gem" }: { className?: string }) {
  return <img src="/luma-icon.png" alt="" aria-hidden="true" draggable={false} className={className} />;
}
