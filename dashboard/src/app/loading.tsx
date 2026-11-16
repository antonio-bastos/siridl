export default function Loading() {
  return (
    <div className="flex h-full min-h-[60vh] w-full items-center justify-center p-6">
      <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card px-4 py-3 text-sm text-muted-foreground shadow-xs">
        <span className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span>A carregar página...</span>
      </div>
    </div>
  );
}
