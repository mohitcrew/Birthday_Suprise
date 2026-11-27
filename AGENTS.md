<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Lovable manages generated integrations and Cloud configuration; keep them intact.

<!-- LOVABLE:END -->

## Application architecture
- Keep public birthday content on the root route and admin editing on `/admin`; store live copy in Lovable Cloud and keep private image objects accessible only with short-lived signed links so workspace storage policy remains respected.
