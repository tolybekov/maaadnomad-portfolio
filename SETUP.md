# Maaadnomad Design Portfolio

This is a minimal static portfolio for `maaadnomad.design`.

## Local Preview

Serve the folder over HTTP:

```bash
cd "/Users/azizbektolibekov/Documents/Maaadnomad"
python3 -m http.server 4173
```

Open:

```text
http://localhost:4173
```

## Edit Local Placeholder Items

Before Supabase is connected, the page uses placeholders from [`script.js`](/Users/azizbektolibekov/Documents/Maaadnomad/script.js).

The local item shape is:

```js
{
  label: "TH-01",
  kind: "designs",
  title: "TH-01",
  media: [
    {
      type: "image",
      src: "./assets/designs/th-01-01.png",
      alt: "TH-01 front",
    },
  ],
}
```

For videos:

```js
{
  label: "VD-01",
  kind: "videos",
  title: "VD-01",
  media: [
    {
      type: "video",
      src: "./assets/videos/vd-01.mp4",
      poster: "./assets/videos/vd-01-poster.jpg",
    },
  ],
}
```

## Connect Supabase

1. Create a free Supabase project.
2. Open the Supabase SQL Editor.
3. Run [`supabase-schema.sql`](/Users/azizbektolibekov/Documents/Maaadnomad/supabase-schema.sql).
4. Copy [`supabase-config.example.js`](/Users/azizbektolibekov/Documents/Maaadnomad/supabase-config.example.js) to `supabase-config.js`.
5. Put your project URL and anon key in `supabase-config.js`.

The browser only uses the public anon key. Do not put your service role key in frontend files.

Use the project base URL only, like `https://your-project-id.supabase.co`. Do not paste the REST API URL ending in `/rest/v1`.

For production, make sure `supabase-config.js` is included in your deployed site. You can commit it after adding only the public anon key, or add the same file directly in your hosting provider.

## Admin Upload Page

The site includes an admin page:

```text
http://localhost:4173/admin.html
```

After deployment, it will be:

```text
https://maaadnomad.design/admin.html
```

### Create Your Admin Login

1. In Supabase, open `Authentication`.
2. Add a user with your email and password.
3. In Supabase SQL Editor, allow that email to manage the portfolio:

```sql
insert into public.admin_users (email)
values ('your-email@example.com')
on conflict (email) do nothing;
```

Only emails in `admin_users` can create items, upload files, or delete media.

### Upload From Admin

1. Open `/admin.html`.
2. Sign in with your Supabase Auth email and password.
3. Choose an existing item like `TH-01`, or type a new label.
4. Pick `Design` for PNG/JPG/WebP/GIF image items, or `Video` for MP4/WebM/QuickTime video items.
5. Select files in `Upload Photos or Videos`.
6. For video items, optionally upload a poster image.
7. Click `Save Item and Upload`.

The admin page uploads files to the `portfolio-media` Storage bucket and writes the public URLs into `portfolio_item_media`. The main site reads those rows automatically.

## Upload Portfolio Media

Use Supabase Storage for the actual files and the database for the item order.

1. In Supabase, open `Storage`.
2. Open the `portfolio-media` bucket created by the schema.
3. Upload design images or video files.
4. Copy each uploaded file's public URL.
5. In `Table Editor`, open `portfolio_items` and find the item, like `TH-01`.
6. In `portfolio_item_media`, add one row per photo or video:

```text
item_id: the matching portfolio_items.id
media_type: image or video
url: public file URL from Storage
poster_url: optional poster image URL for video
alt_text: short description
sort_order: 1, 2, 3...
```

Design items can have many image rows. The item view scrolls sideways through them in `sort_order`.

Video items should have one video row. The item view renders it with native browser playback controls.

## Publish With Your Domain

Recommended free path: Netlify + Porkbun DNS.

1. Push this folder to a GitHub repository.
2. In Netlify, choose `Add new site -> Import an existing project`.
3. Connect the GitHub repository.
4. Use these build settings:
   - Build command: leave empty
   - Publish directory: `.`
5. Deploy the site.
6. In Netlify, open `Site configuration -> Domain management`.
7. Add `maaadnomad.design` as a custom domain.
8. Netlify will also add `www.maaadnomad.design`.
9. In Porkbun DNS, add:

```text
Type: ALIAS
Host: @
Answer/Value: apex-loadbalancer.netlify.com
TTL: Auto
```

```text
Type: CNAME
Host: www
Answer/Value: YOUR-SITE-NAME.netlify.app
TTL: Auto
```

Replace `YOUR-SITE-NAME.netlify.app` with the Netlify URL for your site.

If Porkbun does not allow `ALIAS`, use this fallback for the root domain:

```text
Type: A
Host: @
Answer/Value: 75.2.60.5
TTL: Auto
```

10. Wait for Netlify to provision SSL. DNS can take minutes, but sometimes takes up to 24-48 hours.

The static site needs `index.html`, `styles.css`, `script.js`, `admin.html`, `admin.css`, `admin.js`, `supabase-config.js`, `netlify.toml`, and any local assets you choose to deploy.
