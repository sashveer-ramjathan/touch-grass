// The few numbers the status bar shows. The meadow reports them each time it saves, so the level
// rules live in one place (the Rust core) and are not repeated here.

export interface Summary {
  level: number;
  streak: number;
  brushed: number;
}

/** Reads a summary sent by the meadow, or remembered from last time. Undefined if it is not one. */
export function readSummary(raw: unknown): Summary | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { level, streak, brushed } = raw as Record<string, unknown>;
  const whole = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (!whole(level) || !whole(streak) || !whole(brushed)) return undefined;
  return { level: Math.floor(level), streak: Math.floor(streak), brushed: Math.floor(brushed) };
}

/** The status bar text and its tooltip. */
export function statusText(summary: Summary | undefined): { text: string; tooltip: string } {
  if (!summary) return { text: '$(sparkle) Touch grass', tooltip: 'Open the meadow' };
  const days = summary.streak === 1 ? '1 day' : `${summary.streak} days`;
  return {
    text: `$(sparkle) Lv ${summary.level} · ${days}`,
    tooltip: `Touch Grass: level ${summary.level}, ${days} in a row, ${summary.brushed.toLocaleString('en-US')} blades brushed. Click to open the meadow.`,
  };
}
