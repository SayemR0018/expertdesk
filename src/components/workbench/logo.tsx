export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect x="1" y="1" width="30" height="30" rx="8" className="fill-foreground" />
      <path d="M9 8h14v3.1H12.4v2.5h8.2v3H12.4v2.6h10.6V22H9V8Z" className="fill-background" />
    </svg>
  );
}
