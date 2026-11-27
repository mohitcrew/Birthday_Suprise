import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

/** Public content deliberately works without Cloud credentials for local/Vercel previews. */
export const getPublicBirthdayContent = createServerFn({ method: 'GET' }).handler(async () => {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return { settings: null, letter: null, photos: [], musicUrl: null };

  const supabase = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: { headers: { apikey: key } },
  });
  const [{ data: settings }, { data: letter }, { data: photos }] = await Promise.all([
    supabase.from('birthday_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('birthday_letter').select('*').eq('id', 1).maybeSingle(),
    supabase.from('gallery_photos').select('*').order('display_order', { ascending: true }),
  ]);
  const gallery = await Promise.all((photos ?? []).map(async (photo) => {
    const { data } = await supabase.storage.from('birthday-memories').createSignedUrl(photo.storage_path, 60 * 60 * 24);
    return { ...photo, url: data?.signedUrl };
  }));
  return { settings, letter, photos: gallery, musicUrl: null };
});
