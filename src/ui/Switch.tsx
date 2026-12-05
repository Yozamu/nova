export function Switch({ on, label }: { on: boolean; label?: string }) {
  return <span className={`switch${on ? ' on' : ''}`} role="switch" aria-checked={on} aria-label={label} />;
}
