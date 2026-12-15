/**
 * One colour per evidence source, used wherever a source is named
 * (globals.css: --color-record / people / satellite).
 * Full class names, so Tailwind finds them.
 */
export type Source = 'record' | 'people' | 'satellite';

export const SOURCE_TONE: Record<Source, { rule: string; ink: string; tint: string }> = {
  record: { rule: 'border-t-record', ink: 'text-record-ink', tint: 'bg-record-50' },
  people: { rule: 'border-t-people', ink: 'text-people-ink', tint: 'bg-people-50' },
  satellite: { rule: 'border-t-satellite', ink: 'text-satellite-ink', tint: 'bg-satellite-50' },
};
