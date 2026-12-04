// Which festival the winter brings: the midwinter festival (strings of coloured bulbs, wreaths, a fir
// with a star) or, for Chinese-speaking players, the Spring Festival (red lanterns, door couplets with
// 福, strings of firecrackers that go off at dusk, a lantern tree on the main square).
//
// It is the reader's, not the town's: D35 places the same festival things in every town whatever the
// language, so a saved or shared town is the same town for everyone; only how they are drawn and what
// life does with them follows the player's language. Chosen once per page (the language is fixed for
// the life of the page, src/i18n), before anything is drawn.
//
// ?festival=spring|midwinter in the address holds one (previews, shots, the guide's picture).

export type FestivalStyle = 'midwinter' | 'spring';

let style: FestivalStyle = fromAddress() ?? 'midwinter';

function fromAddress(): FestivalStyle | null {
  if (typeof location === 'undefined') return null;
  const v = new URLSearchParams(location.search).get('festival');
  return v === 'spring' || v === 'midwinter' ? v : null;
}

/** The style a language gets: Chinese speakers keep the Spring Festival, everyone else midwinter. Pure. */
export function festivalStyleFor(lang: string): FestivalStyle {
  return lang === 'zh' ? 'spring' : 'midwinter';
}

/** Sets the page's festival (main.ts, once the language is known). ?festival= in the address wins. */
export function setFestivalStyle(s: FestivalStyle): void {
  style = fromAddress() ?? s;
}

export function festivalStyle(): FestivalStyle {
  return style;
}
