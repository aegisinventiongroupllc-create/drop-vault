import { describe, expect, it } from 'vitest';
import {
  INTRO_CAPTIONS,
  INTRO_TAGLINES,
  INTRO_ADULT,
  introCaptions,
  introTaglines,
  introAdultLabels,
} from '@/components/LaunchIntro';
import { EXTRA_LANGUAGES } from '@/lib/siteTranslate';

const LANGS = Object.keys(INTRO_CAPTIONS);

describe('intro tagline and 18+ label in every offered language', () => {
  it('tagline and 18+ label cover the same languages as the tap caption', () => {
    expect(Object.keys(INTRO_TAGLINES).sort()).toEqual([...LANGS].sort());
    expect(Object.keys(INTRO_ADULT).sort()).toEqual([...LANGS].sort());
  });

  for (const lang of LANGS) {
    it(`explains the no-subscription Bit-Token model in ${lang}`, () => {
      const tagline = introTaglines(lang);
      // Brand name stays "Bit-Tokens" in Latin script where readable; ko/hi use native script.
      expect(tagline).toMatch(/token|토큰|टोकन/i);
      expect(tagline.length).toBeGreaterThan(10);
    });

    it(`labels the content 18+ adult in ${lang}`, () => {
      expect(introAdultLabels(lang)).toMatch(/^18+/);
      expect(introAdultLabels(lang).length).toBeGreaterThan(4);
    });
  }

  it('gives every language in the language menu its own opening wording, never English', () => {
    for (const code of ['es', 'pt', 'fr', ...Object.keys(EXTRA_LANGUAGES)]) {
      expect(introCaptions(code), code).not.toBe(INTRO_CAPTIONS.en);
      expect(introTaglines(code), code).not.toBe(INTRO_TAGLINES.en);
      expect(introAdultLabels(code), code).not.toBe(INTRO_ADULT.en);
    }
  });

  it('falls back to English for unknown languages', () => {
    expect(introTaglines('xx-XX')).toBe(INTRO_TAGLINES.en);
    expect(introAdultLabels('xx-XX')).toBe(INTRO_ADULT.en);
    expect(introCaptions('xx-XX')).toBe(INTRO_CAPTIONS.en);
  });
});
