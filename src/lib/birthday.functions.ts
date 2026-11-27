import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

export const getBirthdayContent = createServerFn({ method: 'GET' }).handler(async () => {
  if (!process.env['SUPABASE_URL'] || !process.env['SUPABASE_PUBLISHABLE_KEY']) return { settings: null, letter: null, photos: [], musicUrl: null };
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
  const supabase = createClient<Database>(process.env['SUPABASE_URL']!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const [{ data: settings }, { data: letter }, { data: photos }] = await Promise.all([
    supabase.from('birthday_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('birthday_letter').select('*').eq('id', 1).maybeSingle(),
    supabase.from('gallery_photos').select('*').order('display_order', { ascending: true }),
  ]);
  const gallery = await Promise.all(
    (photos ?? []).map(async (photo) => {
      const { data } = await supabase.storage.from('birthday-memories').createSignedUrl(photo.storage_path, 60 * 60 * 24);
      return { ...photo, url: data?.signedUrl?.replace(process.env['SUPABASE_URL']!, process.env['VITE_SUPABASE_URL'] ?? process.env['SUPABASE_URL']!) };
    }),
  );
  return { settings, letter, photos: gallery };
});

export const getAdminContent = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', {
      _user_id: context.userId,
      _role: 'admin',
    });
    if (roleError) throw new Error('Unable to verify administrator access.');
    if (!isAdmin) return { isAdmin: false, settings: null, letter: null, photos: [] };
    const [{ data: settings }, { data: letter }, { data: photos }] = await Promise.all([
      context.supabase.from('birthday_settings').select('*').eq('id', 1).maybeSingle(),
      context.supabase.from('birthday_letter').select('*').eq('id', 1).maybeSingle(),
      context.supabase.from('gallery_photos').select('*').order('display_order', { ascending: true }),
    ]);
    const gallery = await Promise.all(
      (photos ?? []).map(async (photo) => {
        const { data } = await context.supabase.storage.from('birthday-memories').createSignedUrl(photo.storage_path, 60 * 60);
        return { ...photo, url: data?.signedUrl };
      }),
    );
    return { isAdmin: true, settings, letter, photos: gallery };
  });

export const saveBirthdaySettings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { recipient_name: string; sender_name: string; birthday_date: string | null; website_title: string; intro_message: string; final_message: string; animations_enabled: boolean; music_enabled: boolean; background_music_path: string | null }) => data)
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError || !isAdmin) throw new Error('Administrator access is required.');
    const { error } = await context.supabase.from('birthday_settings').upsert({ id: 1, ...data, language: 'en', theme_settings: {}, updated_at: new Date().toISOString() });
    if (error) throw new Error('Your celebration details could not be saved.');
    return { ok: true };
  });

export const saveBirthdayLetter = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { letter_title: string; letter_content: string }) => data)
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError || !isAdmin) throw new Error('Administrator access is required.');
    const { error } = await context.supabase.from('birthday_letter').upsert({ id: 1, ...data, updated_at: new Date().toISOString() });
    if (error) throw new Error('Your letter could not be saved.');
    return { ok: true };
  });

export const savePhotoDetails = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string; caption: string; description: string; display_order: number }) => data)
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError || !isAdmin) throw new Error('Administrator access is required.');
    const { error } = await context.supabase.from('gallery_photos').update({ caption: data.caption, description: data.description, display_order: data.display_order, updated_at: new Date().toISOString() }).eq('id', data.id);
    if (error) throw new Error('The photo details could not be saved.');
    return { ok: true };
  });

export const removePhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string; storage_path: string }) => data)
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError || !isAdmin) throw new Error('Administrator access is required.');
    const { error: rowError } = await context.supabase.from('gallery_photos').delete().eq('id', data.id);
    if (rowError) throw new Error('The photo could not be removed.');
    const { error: fileError } = await context.supabase.storage.from('birthday-memories').remove([data.storage_path]);
    if (fileError) throw new Error('The photo record was removed, but its stored file could not be removed.');
    return { ok: true };
  });
