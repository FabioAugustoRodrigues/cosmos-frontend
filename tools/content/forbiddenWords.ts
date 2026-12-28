/**
 * Measures of time from Earth, in Portuguese (RN52, pending: P-09).
 *
 * "Segunda", "quarta", "quinta" and "sexta" alone are allowed, because they are also ordinal
 * numbers. So "volto na segunda" is not caught.
 */
const FORBIDDEN = [
  'semanas?',
  'horas?',
  'minutos?',
  'sábados?',
  'domingos?',
  '(?:segunda|terça|quarta|quinta|sexta)s?[- ]feiras?',
];

const FORBIDDEN_WORD = new RegExp(`(?<!\\p{L})(?:${FORBIDDEN.join('|')})(?!\\p{L})`, 'iu');

/** The first forbidden word in the text, or null. */
export function forbiddenTimeWord(text: string): string | null {
  return FORBIDDEN_WORD.exec(text.normalize('NFC'))?.[0] ?? null;
}
