import { describe, expect, it } from 'vitest';
import { defaultLetter, defaultSettings } from '@/lib/birthday-content';

describe('birthday surprise defaults', () => {
  it('does not invent a recipient name or birthday date', () => {
    expect(defaultSettings.recipient_name).toBe('');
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
