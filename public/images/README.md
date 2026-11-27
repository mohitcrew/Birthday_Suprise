# Personal photo assets

The supplied Cloudinary photographs are currently shown as the public-memory fallback. The private `/admin` page can replace them with protected Supabase Storage uploads.

For a fully local deployment, place replaceable images in this directory and update the `FALLBACKS` collection in `src/routes/index.tsx`.
