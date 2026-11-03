export function Skeleton({ className }: { className?: string }) {
    return (
      <div
        className={`animate-pulse rounded-sm bg-fog/60 dark:bg-fog/30 ${className ?? ""}`}
        aria-hidden="true"
      />
    );
  }