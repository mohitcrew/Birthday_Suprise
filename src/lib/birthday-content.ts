export type BirthdaySettings = {
  id: number;
  recipient_name: string;
  sender_name: string;
  birthday_date: string | null;
  website_title: string;
  intro_message: string;
  final_message: string;
  theme_settings: Record<string, unknown>;
  animations_enabled: boolean;
  music_enabled: boolean;
  background_music_path: string | null;
  language: string;
};

export type BirthdayLetter = { id: number; letter_title: string; letter_content: string };
export type GalleryPhoto = {
  id: string;
  storage_path: string;
  caption: string;
  description: string;
  display_order: number;
  url?: string;
};

export const defaultSettings: BirthdaySettings = {
  id: 1,
  recipient_name: 'Jhansi',
  sender_name: '',
  birthday_date: null,
  website_title: 'A little surprise for you',
  intro_message: 'Today is not just another day. Today is a celebration of someone truly special.',
  final_message: 'May your life always be filled with happiness, love, laughter, and endless beautiful memories.',
  theme_settings: {},
  animations_enabled: true,
  music_enabled: false,
  background_music_path: null,
  language: 'en',
};

export const defaultLetter: BirthdayLetter = {
  id: 1,
  letter_title: 'Happy Birthday, my love!',
  letter_content: "Dear my love,\n\nYou are one of the most beautiful parts of my life, and I'm so grateful to have you by my side.\n\nI hope your special day is filled with happiness, love, laughter, and everything your heart wishes for. May you always keep smiling and may all your dreams come true.\n\nThank you for being you and for making my life so much more beautiful. Happy Birthday once again, my love! I love you more than words can ever explain.\n\nWith all my love,",
};
