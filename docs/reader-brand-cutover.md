# One-time reader migration to fundlix.net

**Not active yet.** This is a migration helper and compatibility contract, not a
deployment, DNS change, or automatic source update.

The permanent canonical reader is `https://fundlix.net/article/` after that
brand site is independently qualified and visibly serving the reviewed source.
The blog owns neither the current Article source pin nor a second Article build
after cutover. `fundlix-site/source-lock.json.article` remains the single current
publisher binding (commit + tree). Keep the personal blog and its independent
`/fundlix/` product documentation publication untouched.

## Prepare the compatibility snapshot, once

1. Merge/review the desired Article changes, bind the exact reviewed main commit
   and tree in Fundlix Site, build and publish its existing immutable candidate.
   Verify the public brand receipt and actual reader pages. Do not switch the
   old blog before this succeeds.
2. Obtain the current old blog's successful reader artifact and its live
   `reader-release.json`, plus the exact brand artifact that is now live.
   If the old artifact has expired, reconstruct the route inventory from its
   pinned source; verify existing old routes/resources and fetch the recorded
   old HTML bodies from the public clean URLs into that isolated inventory.
   Use the exact old live receipt, not a freshly minted replacement. The helper
   refuses any listed old or brand article body that disagrees with its receipt.
3. In the blog checkout, prepare a new directory (do not reuse an old snapshot):

   ```sh
   node scripts/reader-cutover.mjs prepare OLD_PUBLISHED_ARTICLE_DIR BRAND_PUBLISHED_OUT/article reader-compat REVIEWED_ARTICLE_COMMIT
   node --test scripts/reader-cutover.test.mjs
   ```

   Confirm the snapshot manifest covers every prior published HTML route except
   the generic 404, with no unmapped old path. Compare it to the previously
   preserved `eff-agent-article` aliases (including historical Chinese/English
   paths and visual pages). Inspect asset byte digests and total snapshot size.
   The compatibility snapshot includes old public image/PDF/diagram assets and
   public worksheet files, not old article HTML or runtime Javascript bundles;
   it is frozen, not another article source lock.

4. Activate only after externally verifying the brand is live: commit the
   compatibility snapshot, replace the old blogger workflow's reader pin,
   checkout/build/stamp/alias block with `node scripts/reader-cutover.mjs mount
reader-compat out` and its unit test. Remove the old reader sitemap entry
   from the blog's robots and replace old-domain links in blog navigation and
   migration canonicals as relevant without changing ordinary blog content.
   Remove `reader-source.json` as an active publisher input; keep Git history.
   Replace the former post-deploy Article hash verification with verification
   of the two old redirect roots against the frozen manifest and the live brand
   pages. Keep the product docs post-deploy verification unchanged.

## Compatibility contract

Both `/fundlix-article/` and `/eff-agent-article/` render direct brand-page
redirect documents with canonical brand URLs, noindex/follow, preservation of
query string and fragment in Javascript, and a no-Javascript meta refresh/link.
These are HTML redirects on static GitHub Pages, **not HTTP 301**. The
no-Javascript fallback cannot reliably preserve a browser query/fragment.
Historical article aliases that are missing at the brand same-name route may
use their old explicit canonical only if the target exists at the new brand
artifact. Unknown or unmappable paths are a migration error, not a redirect to
a generic homepage.

Old directly linked assets keep their historic bytes. Old compiled JS/CSS
bundles need not be maintained; their old HTML is no longer used. The old RSS
endpoints give a new subscription destination (not a server-side feed redirect);
the retired reader sitemaps are omitted from the export. Remove their old
Search Console submissions and keep the main blog sitemap. The old reader receipt explicitly says moved and points at the brand
receipt; it never claims the old source is still the current publication.

Before completing cutover verify both legacy roots in a real browser (query,
hash, and at least Chinese/English/historical/visual), direct PDF/SVG readback,
brand canonical/hreflang and sitemap, original blog homepage/articles and
product-docs publication. Keep the last verified pre-cutover blog commit for
rollback if necessary. The ordinary blog CI never rebuilds Article thereafter.
