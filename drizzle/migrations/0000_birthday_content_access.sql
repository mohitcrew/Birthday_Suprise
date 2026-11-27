CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_select_self ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY profiles_insert_self ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_roles_select_self ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

CREATE TABLE public.birthday_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  recipient_name text NOT NULL DEFAULT '',
  sender_name text NOT NULL DEFAULT '',
  birthday_date date,
  website_title text NOT NULL DEFAULT 'A little surprise for you',
  intro_message text NOT NULL DEFAULT 'Someone has prepared something special.',
  final_message text NOT NULL DEFAULT 'May your life always be filled with happiness, love, laughter, and endless beautiful memories.',
  theme_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  animations_enabled boolean NOT NULL DEFAULT true,
  music_enabled boolean NOT NULL DEFAULT false,
  language text NOT NULL DEFAULT 'en',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.birthday_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.birthday_settings TO authenticated;
GRANT ALL ON public.birthday_settings TO service_role;
ALTER TABLE public.birthday_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY birthday_settings_public_read ON public.birthday_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY birthday_settings_admin_write ON public.birthday_settings FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.birthday_letter (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  letter_title text NOT NULL DEFAULT 'A letter for you',
  letter_content text NOT NULL DEFAULT 'Dear you,\n\nHappy birthday! I hope your day is filled with warmth, laughter, and all the little things that make you smile. You deserve a beautiful year ahead.\n\nWith love,\nSomeone who cares',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.birthday_letter TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.birthday_letter TO authenticated;
GRANT ALL ON public.birthday_letter TO service_role;
ALTER TABLE public.birthday_letter ENABLE ROW LEVEL SECURITY;
CREATE POLICY birthday_letter_public_read ON public.birthday_letter FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY birthday_letter_admin_write ON public.birthday_letter FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.gallery_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path text NOT NULL UNIQUE,
  caption text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.gallery_photos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.gallery_photos TO authenticated;
GRANT ALL ON public.gallery_photos TO service_role;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY gallery_photos_public_read ON public.gallery_photos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY gallery_photos_admin_write ON public.gallery_photos FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY birthday_memory_read ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'birthday-memories');
CREATE POLICY birthday_memory_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'birthday-memories' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY birthday_memory_admin_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'birthday-memories' AND public.has_role(auth.uid(), 'admin')) WITH CHECK (bucket_id = 'birthday-memories' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY birthday_memory_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'birthday-memories' AND public.has_role(auth.uid(), 'admin'));