import { useEffect, useMemo, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ArrowUp, ArrowDown, Check, ImagePlus, LoaderCircle, LockKeyhole, LogOut, Music2, Save, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getAdminContent, removePhoto, saveBirthdayLetter, saveBirthdaySettings, savePhotoDetails } from '@/lib/birthday.functions';
import { defaultLetter, defaultSettings, type BirthdayLetter, type BirthdaySettings, type GalleryPhoto } from '@/lib/birthday-content';
import { lovable } from '@/integrations/lovable';

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [
    { title: 'Private Birthday Settings' },
    { name: 'description', content: 'Sign in to personalize the birthday surprise, letter, and memories.' },
    { property: 'og:title', content: 'Private Birthday Settings' },
    { property: 'og:description', content: 'Personalize the birthday surprise, letter, and memories.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: AdminPage,
});

type AdminData = { isAdmin: boolean; settings: BirthdaySettings | null; letter: BirthdayLetter | null; photos: GalleryPhoto[] };
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxPhotoBytes = 20 * 1024 * 1024;

function AdminPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState<'checking' | 'signed-out' | 'admin' | 'not-admin'>('checking');
  const [settings, setSettings] = useState<BirthdaySettings>(defaultSettings);
  const [letter, setLetter] = useState<BirthdayLetter>(defaultLetter);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');

  async function loadAdmin() {
    setStatus('checking');
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) { setSignedIn(false); setStatus('signed-out'); return; }
    setSignedIn(true);
    setProfileName(String(userData.user.user_metadata?.full_name ?? ''));
    const result = await getAdminContent();
    if (!result.isAdmin) { setStatus('not-admin'); return; }
    setSettings({ ...defaultSettings, ...result.settings });
    setLetter({ ...defaultLetter, ...result.letter });
    setPhotos(result.photos);
    setStatus('admin');
  }

  useEffect(() => { void loadAdmin(); }, []);

  async function emailAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const result = emailMode === 'signup'
      ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { full_name: profileName.trim() || null } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) { toast.error(result.error.message); return; }
    if (emailMode === 'signup' && !result.data.session) { toast.success('Check your email to confirm your new account, then sign in.'); return; }
    await loadAdmin();
  }

  async function socialAuth(provider: 'google' | 'lovable') {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) toast.error(result.error.message);
  }

  async function signOut() {
    setBusy(true);
    await supabase.auth.signOut();
    setSignedIn(false); setStatus('signed-out');
    setBusy(false);
    await navigate({ to: '/', replace: true });
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      await saveBirthdaySettings({ data: {
        recipient_name: settings.recipient_name, sender_name: settings.sender_name,
        birthday_date: settings.birthday_date || null, website_title: settings.website_title,
        intro_message: settings.intro_message, final_message: settings.final_message,
        animations_enabled: settings.animations_enabled, music_enabled: settings.music_enabled,
        background_music_path: settings.background_music_path,
      } });
      toast.success('Your birthday details are saved.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save your birthday details.'); }
    setBusy(false);
  }

  async function saveLetter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try { await saveBirthdayLetter({ data: { letter_title: letter.letter_title, letter_content: letter.letter_content } }); toast.success('Your letter is saved.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save your letter.'); }
    setBusy(false);
  }

  async function uploadPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!files.length) return;
    if (files.some((file) => !photoTypes.includes(file.type) || file.size > maxPhotoBytes)) { toast.error('Choose JPG, PNG, or WebP photos up to 20 MB each.'); return; }
    setUploading(true);
    try {
      const added: GalleryPhoto[] = [];
      for (const file of files) {
        const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
        const storagePath = `${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('birthday-memories').upload(storagePath, file, { contentType: file.type, cacheControl: '3600' });
        if (uploadError) throw uploadError;
        const { data: record, error: insertError } = await supabase.from('gallery_photos').insert({ storage_path: storagePath, caption: '', description: '', display_order: photos.length + added.length }).select('*').single();
        if (insertError) { await supabase.storage.from('birthday-memories').remove([storagePath]); throw insertError; }
        const { data: signed } = await supabase.storage.from('birthday-memories').createSignedUrl(storagePath, 3600);
        added.push({ ...record, url: signed?.signedUrl });
      }
      setPhotos((current) => [...current, ...added]);
      toast.success(`${added.length} ${added.length === 1 ? 'photo' : 'photos'} added to your memories.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'The photos could not be uploaded.'); }
    setUploading(false);
  }

  async function replacePhoto(photo: GalleryPhoto, file?: File) {
    if (!file) return;
    if (!photoTypes.includes(file.type) || file.size > maxPhotoBytes) { toast.error('Choose a JPG, PNG, or WebP photo up to 20 MB.'); return; }
    setUploading(true);
    try {
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
      const path = `${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('birthday-memories').upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: updated, error: updateError } = await supabase.from('gallery_photos').update({ storage_path: path, updated_at: new Date().toISOString() }).eq('id', photo.id).select('*').single();
      if (updateError) { await supabase.storage.from('birthday-memories').remove([path]); throw updateError; }
      await supabase.storage.from('birthday-memories').remove([photo.storage_path]);
      const { data: signed } = await supabase.storage.from('birthday-memories').createSignedUrl(path, 3600);
      setPhotos((current) => current.map((entry) => entry.id === photo.id ? { ...updated, url: signed?.signedUrl } : entry));
      toast.success('Photo replaced.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'The photo could not be replaced.'); }
    setUploading(false);
  }

  async function savePhoto(photo: GalleryPhoto) {
    try { await savePhotoDetails({ data: { id: photo.id, caption: photo.caption, description: photo.description, display_order: photo.display_order } }); toast.success('Photo details saved.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Photo details could not be saved.'); }
  }

  async function movePhoto(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const reordered = [...photos];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const ordered = reordered.map((photo, order) => ({ ...photo, display_order: order }));
    setPhotos(ordered);
    try { await Promise.all(ordered.map((photo) => savePhotoDetails({ data: { id: photo.id, caption: photo.caption, description: photo.description, display_order: photo.display_order } }))); }
    catch { toast.error('The new photo order could not be saved.'); }
  }

  async function deletePhoto(photo: GalleryPhoto) {
    if (!window.confirm('Remove this photo from your birthday memories?')) return;
    try { await removePhoto({ data: { id: photo.id, storage_path: photo.storage_path } }); setPhotos((current) => current.filter((entry) => entry.id !== photo.id)); toast.success('Photo removed.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'The photo could not be removed.'); }
  }

  async function uploadMusic(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/') || file.size > 20 * 1024 * 1024) { toast.error('Choose an audio file up to 20 MB.'); return; }
    setUploading(true);
    const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
    const { error } = await supabase.storage.from('birthday-memories').upload(path, file, { contentType: file.type });
    if (error) toast.error('The music file could not be uploaded.');
    else { setSettings((current) => ({ ...current, background_music_path: path, music_enabled: true })); toast.success('Music added. Save your birthday details to use it.'); }
    setUploading(false);
  }

  const saved = useMemo(() => status === 'admin', [status]);
  return <main className="min-h-screen bg-dream px-5 py-6 sm:px-8 sm:py-10">
    <div className="mx-auto max-w-5xl">
      <Link to="/" className="mb-7 inline-flex items-center gap-2 text-sm font-bold text-foreground/60 transition hover:text-primary"><ArrowLeft className="h-4 w-4" /> Birthday surprise</Link>
      {status === 'checking' && <div className="flex min-h-[55vh] items-center justify-center"><LoaderCircle className="h-8 w-8 animate-spin text-primary" /></div>}
      {status === 'signed-out' && <section className="mx-auto mt-6 max-w-md rounded-lg border border-primary/15 bg-card/80 p-7 shadow-dream sm:p-9">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><LockKeyhole className="h-5 w-5" /></div>
        <p className="font-script text-2xl text-primary">Just for the gift maker</p>
        <h1 className="mt-1 text-3xl">Your private settings</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Sign in to shape the birthday story and add your favorite memories.</p>
        <form onSubmit={emailAuth} className="mt-6 space-y-4">
          {emailMode === 'signup' && <div className="space-y-2"><Label htmlFor="profile-name">Your name</Label><Input id="profile-name" value={profileName} onChange={(event) => setProfileName(event.target.value)} autoComplete="name" /></div>}
          <div className="space-y-2"><Label htmlFor="admin-email">Email address</Label><Input id="admin-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="admin-password">Password</Label><Input id="admin-password" type="password" autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
          <Button type="submit" disabled={busy} className="h-11 w-full gap-2">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{emailMode === 'signup' ? 'Create an account' : 'Sign in'}</Button>
        </form>
        <div className="relative my-5 flex items-center"><div className="h-px flex-1 bg-border" /><span className="px-3 text-xs text-muted-foreground">or continue with</span><div className="h-px flex-1 bg-border" /></div>
        <div className="grid gap-3">
          <Button type="button" variant="outline" onClick={() => void socialAuth('google')} className="h-11 w-full gap-2 border-input bg-card text-foreground hover:bg-muted">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg> Continue with Google
          </Button>
          <Button type="button" variant="outline" onClick={() => void socialAuth('lovable')} className="h-11 w-full">Continue with Lovable</Button>
        </div>
        <p className="mt-5 text-center text-sm text-muted-foreground">{emailMode === 'signup' ? 'Already have an account?' : 'New to the gift-making account?'} <button type="button" onClick={() => setEmailMode((mode) => mode === 'signup' ? 'signin' : 'signup')} className="font-bold text-primary underline-offset-4 hover:underline">{emailMode === 'signup' ? 'Sign in' : 'Create account'}</button></p>
        {emailMode === 'signup' && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">New accounts do not receive editing privileges automatically. An owner must assign the administrator role.</p>}
      </section>}
      {status === 'not-admin' && <section className="mx-auto mt-12 max-w-lg rounded-lg border border-primary/15 bg-card/80 p-8 text-center shadow-dream">
        <LockKeyhole className="mx-auto h-9 w-9 text-primary" /><h1 className="mt-4 text-3xl">This space is private</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">You’re signed in, but this account hasn’t been given birthday editor access. Ask the site owner to assign you the administrator role.</p>
        <div className="mt-6 flex justify-center gap-3"><Button variant="outline" onClick={() => void signOut()} disabled={busy}><LogOut className="mr-2 h-4 w-4" /> Sign out</Button><Button onClick={() => void navigate({ to: '/' })}>Back to the surprise</Button></div>
      </section>}
      {saved && <>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="font-script text-2xl text-primary">A little made just for you</p><h1 className="text-4xl sm:text-5xl">Birthday settings</h1></div>
          <Button variant="outline" onClick={() => void signOut()} disabled={busy} className="gap-2"><LogOut className="h-4 w-4" /> Sign out</Button>
        </div>
        <section className="mb-10 border-y border-primary/15 py-7">
          <div className="mb-6"><p className="text-xs font-extrabold tracking-[0.16em] text-primary">01 — THE CELEBRATION</p><h2 className="mt-1 text-2xl">The important details</h2></div>
          <form onSubmit={saveSettings} className="grid gap-5 sm:grid-cols-2">
            <Field label="Birthday person's name"><Input value={settings.recipient_name} onChange={(event) => setSettings({ ...settings, recipient_name: event.target.value })} placeholder="Leave blank until you're ready" /></Field>
            <Field label="From"><Input value={settings.sender_name} onChange={(event) => setSettings({ ...settings, sender_name: event.target.value })} placeholder="Your name" /></Field>
            <Field label="Birthday date"><Input type="date" value={settings.birthday_date ?? ''} onChange={(event) => setSettings({ ...settings, birthday_date: event.target.value || null })} /></Field>
            <Field label="Website title"><Input value={settings.website_title} onChange={(event) => setSettings({ ...settings, website_title: event.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Introductory message"><Textarea value={settings.intro_message} onChange={(event) => setSettings({ ...settings, intro_message: event.target.value })} rows={2} /></Field></div>
            <div className="sm:col-span-2"><Field label="Final birthday message"><Textarea value={settings.final_message} onChange={(event) => setSettings({ ...settings, final_message: event.target.value })} rows={3} /></Field></div>
            <div className="sm:col-span-2 flex flex-wrap gap-6">
              <div className="flex items-center gap-3"><Switch id="animations" checked={settings.animations_enabled} onCheckedChange={(checked) => setSettings({ ...settings, animations_enabled: checked })} /><Label htmlFor="animations">Gentle animations</Label></div>
              <div className="flex items-center gap-3"><Switch id="music-enabled" checked={settings.music_enabled} onCheckedChange={(checked) => setSettings({ ...settings, music_enabled: checked })} /><Label htmlFor="music-enabled">Allow birthday music</Label></div>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3"><label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-primary"><Music2 className="h-4 w-4" />{uploading ? 'Adding…' : 'Add background music'}<input type="file" accept="audio/*" className="sr-only" onChange={(event) => void uploadMusic(event)} /></label>{settings.background_music_path && <span className="text-xs text-muted-foreground">Music is ready; save details to apply.</span>}</div>
            <div className="sm:col-span-2"><Button type="submit" disabled={busy} className="gap-2"><Save className="h-4 w-4" /> Save birthday details</Button></div>
          </form>
        </section>
        <section className="mb-10 border-b border-primary/15 pb-8">
          <div className="mb-6"><p className="text-xs font-extrabold tracking-[0.16em] text-primary">02 — THE LETTER</p><h2 className="mt-1 text-2xl">A few words from the heart</h2></div>
          <form onSubmit={saveLetter} className="grid gap-5">
            <Field label="Letter heading"><Input value={letter.letter_title} onChange={(event) => setLetter({ ...letter, letter_title: event.target.value })} /></Field>
            <Field label="Your letter"><Textarea value={letter.letter_content} onChange={(event) => setLetter({ ...letter, letter_content: event.target.value })} rows={10} /></Field>
            <div><Button type="submit" disabled={busy} className="gap-2"><Save className="h-4 w-4" /> Save letter</Button></div>
          </form>
        </section>
        <section className="pb-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-extrabold tracking-[0.16em] text-primary">03 — THE MEMORIES</p><h2 className="mt-1 text-2xl">Photo keepsakes <span className="text-base font-semibold text-muted-foreground">({photos.length})</span></h2><p className="mt-2 text-sm text-muted-foreground">JPG, PNG, or WebP · up to 20 MB each</p></div>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90"><ImagePlus className="h-4 w-4" />{uploading ? 'Adding…' : 'Add photos'}<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => void uploadPhotos(event)} /></label>
          </div>
          {photos.length ? <div className="divide-y divide-primary/15">{photos.map((photo, index) => <article key={photo.id} className="grid gap-4 py-5 sm:grid-cols-[160px_1fr_auto] sm:items-start">
            <div className="relative"><img src={photo.url} alt={photo.description || photo.caption || 'Birthday memory'} className="aspect-[4/3] w-full rounded-md object-cover shadow-dream" loading="lazy" /><label title="Replace this photo" className="absolute bottom-2 right-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-card text-foreground shadow"><Upload className="h-4 w-4" /><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void replacePhoto(photo, event.currentTarget.files?.[0])} /></label></div>
            <div className="grid gap-3"><Field label="Caption"><Input value={photo.caption} onChange={(event) => setPhotos((current) => current.map((entry) => entry.id === photo.id ? { ...entry, caption: event.target.value } : entry))} /></Field><Field label="Description"><Textarea rows={2} value={photo.description} onChange={(event) => setPhotos((current) => current.map((entry) => entry.id === photo.id ? { ...entry, description: event.target.value } : entry))} /></Field><Button type="button" variant="outline" size="sm" onClick={() => void savePhoto(photo)} className="w-fit gap-2"><Check className="h-4 w-4" /> Save caption</Button></div>
            <div className="flex items-center gap-1 sm:flex-col"><Button variant="ghost" size="icon" aria-label="Move photo up" title="Move earlier" disabled={index === 0} onClick={() => void movePhoto(index, -1)}><ArrowUp className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label="Move photo down" title="Move later" disabled={index === photos.length - 1} onClick={() => void movePhoto(index, 1)}><ArrowDown className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label="Delete photo" title="Delete photo" onClick={() => void deletePhoto(photo)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></div>
          </article>)}</div> : <div className="border-y border-dashed border-primary/25 py-12 text-center"><ImagePlus className="mx-auto h-8 w-8 text-primary/70" /><p className="mt-3 font-script text-2xl text-primary">A little room for your favorite moments</p><p className="mt-1 text-sm text-muted-foreground">Your own photographs will appear here and in the birthday story.</p></div>}
        </section>
        <footer className="flex items-center justify-between border-t border-primary/15 py-5 text-xs text-muted-foreground"><span>Changes appear in the birthday surprise when saved.</span><Link to="/" className="font-bold text-primary">View surprise</Link></footer>
      </>}
    </div>
  </main>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label>{label}</Label>{children}</div>;
}
