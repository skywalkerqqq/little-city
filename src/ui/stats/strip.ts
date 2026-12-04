// The strip at the top right: how many live here. Plain DOM, one chip in a card; it never takes a tap.
// (The number comes from watch.ts.)

import { num, t } from '@/i18n';
import { el } from '@/ui/dom';
import type { StatsView } from './watch';
import './stats.css';

const PEOPLE =
  `<svg class="lc-stat-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" ` +
  `stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><g filter="url(#lc-wobble)">` +
  '<circle cx="17" cy="16" r="6"/><path d="M6 40c0-9 5-14 11-14s11 5 11 14"/>' +
  '<circle cx="34" cy="19" r="5"/><path d="M30 28c6-2 12 2 12 12"/></g></svg>';

/** Plain digits where there is nothing to group: the first toLocaleString loads the browser's number tables (10 ms, 60 on a slow phone, in the first frame). */
const grouped = (n: number): string => (n > -1000 && n < 1000 ? String(n) : num(n));

export function createStatsStrip(root: HTMLElement) {
  const people = el('span', { class: 'lc-stat-n' });
  const strip = el('div', { class: 'lc-stats lc-card' }, [
    el('span', { class: 'lc-stat' }, [
      el('span', { class: 'lc-stat-glyph', html: PEOPLE }),
      el('span', { class: 'lc-stat-sr', text: `${t('Residents')} ` }),
      people,
    ]),
  ]);
  root.append(strip);

  return {
    hide(hidden: boolean): void {
      strip.hidden = hidden;
    },
    show(v: StatsView): void {
      const text = v.population === null ? '—' : grouped(v.population);
      // Written only when it changes: shown four times a second, it would repaint the strip four times a second.
      if (people.textContent !== text) people.textContent = text;
    },
  };
}
