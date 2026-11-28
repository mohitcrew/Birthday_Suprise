import { describe, expect, it } from 'vitest';
import { defaultLetter, defaultSettings } from '@/lib/birthday-content';

describe('birthday surprise defaults', () => {
  it('uses the provided recipient name without inventing a birthday date', () => {
    expect(defaultSettings.recipient_name).toBe('Jhansi');
    expect(defaultSettings.birthday_date).toBeNull();
  });
  it('starts with music disabled until a visitor chooses to play', () => {
    expect(defaultSettings.music_enabled).toBe(false);
  });
  it('uses a replaceable letter instead of invented personal history', () => {
    expect(defaultLetter.letter_content).toContain('Dear my love');
    expect(defaultLetter.letter_content).not.toContain('Our Beautiful Moments');
  });
});
