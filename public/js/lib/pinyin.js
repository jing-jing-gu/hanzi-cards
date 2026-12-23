// Helpers for comparing pinyin syllables written with tone marks ("nǐ") or tone numbers ("ni3").

const COMBINING_TONES = {
  '\u0304': 1, // macron: ā
  '\u0301': 2, // acute: á
  '\u030C': 3, // caron: ǎ
  '\u0300': 4, // grave: à
};
const COMBINING_DIAERESIS = '\u0308'; // ü

/**
 * Parse one pinyin syllable into its toneless base and tone.
 *
 * - Tone marks and trailing tone numbers are both understood ("nǐ", "ni3").
 * - "ü" may be written as "ü", "v" or "u:"; it is normalised to "v",
 *   except after j/q/x/y where standard pinyin writes a plain "u".
 * - Tone 0 means neutral. A syllable without any tone information gets
 *   `tone: 0` when `bareIsNeutral` is true (dictionary data), otherwise
 *   `tone: null` (user input where the tone was simply omitted).
 */
export function parseSyllable(input, { bareIsNeutral = false } = {}) {
  if (typeof input !== 'string') return null;
  const text = input.trim().toLowerCase().normalize('NFD').replace(/u:/g, 'v');
  let base = '';
  let tone = null;
  for (const ch of text) {
    if (ch in COMBINING_TONES) {
      tone = COMBINING_TONES[ch];
    } else if (ch === COMBINING_DIAERESIS) {
      if (base.endsWith('u')) base = `${base.slice(0, -1)}v`;
    } else if (ch >= 'a' && ch <= 'z') {
      base += ch;
    } else if (ch >= '0' && ch <= '5') {
      tone = ch === '5' ? 0 : Number(ch);
    } else {
      return null;
    }
  }
  if (!base) return null;
  base = base.replace(/^([jqxy])v/, '$1u');
  if (tone === null && bareIsNeutral) tone = 0;
  return { base, tone };
}

/**
 * Does a candidate syllable match the target syllable?
 * A candidate with unknown tone (null) only matches a neutral-tone target,
 * unless tones are ignored entirely.
 */
export function syllablesMatch(target, candidate, { ignoreTones = false } = {}) {
  if (!target || !candidate || target.base !== candidate.base) return false;
  if (ignoreTones) return true;
  if (candidate.tone === null) return target.tone === 0;
  return candidate.tone === target.tone;
}

/**
 * Collapse sounds that regional accents commonly merge, so that two bases with
 * the same key count as "close enough":
 *   initials zh/z, ch/c, sh/s, n/l, r/l, f/h
 *   finals   ang/an, eng/en, ing/in, iang/ian, uang/uan
 */
export function accentKey(base) {
  return base
    .replace(/^([zcs])h/, '$1')
    .replace(/^[nr]/, 'l')
    .replace(/^f/, 'h')
    .replace(/([aei])ng$/, '$1n');
}

/**
 * Collapse broader learner/child confusions on top of accentKey:
 *   - aspiration pairs: b/p, d/t, g/k, z/c (and zh/ch via accentKey)
 *   - palatal vs sibilant/retroflex: j/q -> z, x -> s
 *   - ü -> u (e.g. nv/nu, lv/lu), uo -> o, er -> e
 */
export function forgivingKey(base) {
  return accentKey(base)
    .replace(/^p/, 'b')
    .replace(/^t/, 'd')
    .replace(/^k/, 'g')
    .replace(/^[cjq]/, 'z')
    .replace(/^x/, 's')
    .replace(/v/g, 'u')
    .replace(/uo$/, 'o')
    .replace(/^er$/, 'e');
}
