# The Dog Expert: Chris Nelson

Website for Chris Nelson, dog show announcer and breed expert. Its main job is to help kennel clubs and show committees book Chris to announce their shows.

Plain HTML, CSS and JavaScript (ES modules). No build step, so it runs on GitHub Pages as is.

## Pages

| Page | What it does |
| --- | --- |
| `index.html` | Hero, booking request form, testimonials, About, Connect with me (with logo) |
| `seen-it-list.html` | Breeds Chris has seen, loaded from the `SeenItList` Firestore collection |
| `blog.html` | Blog posts, loaded from the `BlogPosts` Firestore collection |
| `blog-post.html` | One full post, chosen by `?id=` in the address |
| `subscription.html` | Where the links in blog subscription emails land: confirms or cancels a subscription |
| `videos.html` | Videos, loaded from the `Videos` Firestore collection |
| `dogs-seen.html` | Redirects old links to `seen-it-list.html` |

## Files

```
styles.css               Shared theme tokens, header, footer, buttons, blog/video pages
css/home.css             Home page
css/seen-it.css          Seen It List page
js/nav.js                Header menu (every page)
js/reveal.js             Slide-in effect for the About section
js/booking-form.js       Form validation, save to Firestore, email confirmation
js/firebase-config.js    Your Firebase project settings  <-- edit this
js/firebase.js           Loads the Firebase SDK on demand
js/seen-it-data.js       Reads and groups SeenItList rows
js/seen-it-list.js       Seen It List cards, search, filter, photo viewer
js/content-data.js       Reads blog posts and videos, shared display helpers
js/blog.js               Blog cards, search and category filter
js/blog-post.js          A single blog post
js/videos.js             Video cards, search and players
css/blog-post.css        Single blog post page
js/newsletter.js         "Stay Updated" sign-up form on the blog page
js/subscription.js       Confirm and unsubscribe links from blog emails
css/subscription.css     Subscription page
data/*.json              Starter data for each collection (also used for local preview)
firestore.rules          Database security rules
functions/               Cloud Functions that send booking and blog subscription emails (not part of the website)
tools/                   Local admin tool and seed script (kept out of Git, never published)
images/web/              Web-sized copies of photos used on the home page
```

## Firebase setup (one time)

Project: `thedogexpert-8b1a5` (already set in `js/firebase-config.js` and `.firebaserc`).

1. **Firestore database**: created in **us-west1** (Oregon), production mode. The email functions run in the same region (`REGION` in `functions/config.js`); keep them matched.
2. **Blaze plan**: enabled. Cloud Functions need it; a few booking emails a month stay within the free allowance. A budget alert (for example $5, under Usage and billing) is a good safety net.
3. **Create a Gmail App Password** for thedogexpert12@gmail.com: Google Account > Security > 2-Step Verification (turn it on if it isn't) > App passwords. Name it "Dog Expert website" and copy the 16-letter password.
4. **Install the Firebase CLI and sign in** (needs Node.js):
   ```
   npm install -g firebase-tools
   firebase login
   ```
5. **Store the App Password as a secret** (run from this folder, paste the password when asked):
   ```
   firebase functions:secrets:set GMAIL_APP_PASSWORD
   ```
6. **Deploy the email function and the security rules**:
   ```
   cd functions
   npm install
   cd ..
   firebase deploy --only functions,firestore:rules
   ```
   The first deploy can take a few minutes and may ask to enable some Google Cloud APIs; answer yes.
7. **Send a test request** from the booking form on the live site (or http://localhost:8080). You should see **Email Sent!** and get the email at thedogexpert12@gmail.com.
8. **Load the Seen It List**: see below.

If the email doesn't arrive, run `firebase functions:log` to see the error, or look at the `delivery.error` field on the request's document in the `mail` collection.

To change the App Password later, run step 5 again, then redeploy with `firebase deploy --only functions`.

### How a booking request flows

1. The form checks every required field in the browser (and `firestore.rules` checks again on the server).
2. The request is saved to `bookingInquiries`, and an email is queued in `mail`, in one write.
3. The `sendBookingEmail` function (`functions/index.js`) sends the email to thedogexpert12@gmail.com through Gmail, with Reply-To set to the requester's email, and writes the outcome (only `SUCCESS` or `ERROR`) to `mailStatus`.
4. The page waits for that outcome, then shows **Email Sent!** The website can't read `mail` or `bookingInquiries`, which hold the visitor's details.

If the email fails, the visitor sees a message telling them to email Chris directly. Every request is still kept in `bookingInquiries`.

### App Check

App Check makes the database accept requests only from this website, which blocks scripts that send fake booking requests. It uses a reCAPTCHA Enterprise site key, set as `APP_CHECK_SITE_KEY` in `js/firebase-config.js` (blank means off). Enforcement is switched on separately, under Firebase console > App Check > APIs > Cloud Firestore. Only enforce once the metrics there show verified requests, or the blog, videos and booking form will stop loading. The admin tool and Cloud Functions aren't affected.

With enforcement on, a local preview needs a debug token: copy it from the browser console and add it under App Check > Apps > Manage debug tokens. Keep debug tokens private.

## Seen It List

**Hidden for now.** The page, its data and the admin tool's breed page are all still here, but nothing links to them:

- `seen-it-list.html` sends visitors to the home page and is marked `noindex`.
- The header and footer links are commented out. (The home page's "Browse the Seen It List" link was removed along with its About section.)
- The admin tool opens on the Blog page. Its breed page is still at `http://localhost:<port>/seen-it`.

To bring it back, search the project for `Seen It List hidden for now` and undo each spot: uncomment the links, delete the two marked lines in `seen-it-list.html`, and point `'/'` back at `index.html` in `tools/admin/app.mjs`.

Collection `SeenItList`, one document per breed:

| Field | Example |
| --- | --- |
| `imageFilenames` | A list of files in `images/`, such as `seen-it/chinook-1.jpg` and `seen-it/chinook-2.jpg`. Leave it empty if there is no photo. The first photo is the one shown on the card. |
| `breed` | `Chinook` |
| `description` | Short caption shown on the card and in the photo viewer |
| `seenIt` | `Yes` or `No` |

The arrows in the photo viewer step through that breed's photos.

### Add breeds with the admin tool

`tools/start-admin.cmd` opens a tool that only runs on this computer, with pages for the Seen It List, Blog and Videos. Type the breed, description and Seen it choice, drag in photos, and select **Add to Seen It List**. Photos are resized and saved to `images/seen-it/`, and the breed's record in `SeenItList` lists them. Adding a breed that's already listed adds the photos to its existing record.

**One-time setup:** in the Firebase console, go to Project settings > Service accounts > **Generate new private key**. Move the downloaded file to `C:\Users\JonDN\.dog-expert\` and rename it `service-account.json`. This key has full access to the project, so treat it like a password and keep it out of the website folder.

**After adding photos**, publish `images/seen-it/` to GitHub. Records go live immediately, but the live site can't show a photo until it's published.

**Edit** loads a breed into the form with all its photos. You can change the text, drag in more photos, or remove any with the ×. Removed photos are deleted when you save.

**Delete** asks first, then removes the breed's record. A photo is deleted only if it's in `images/seen-it/` and no other record uses it. Photos elsewhere in `images/` are never touched.

To try the page without touching the database, run `tools\start-admin.cmd --practice` from a terminal.

### Other ways to change the list

To load many breeds at once, edit `data/seen-it-list.json` and run the seed script:

```
cd tools
npm install
node seed-seen-it-list.mjs "%USERPROFILE%\.dog-expert\service-account.json"
```

This uses the same private key as the admin page.

## Blog

Collection `BlogPosts`, one document per post. Add, edit and delete posts on the admin tool's **Blog** page.

| Field | Notes |
| --- | --- |
| `title` | Required |
| `category` | `events` or `breeds`. Older posts may still carry the retired `announcing` or `showing`. |
| `date` | `YYYY-MM-DD`. Posts show newest first. |
| `body` | The full post. Leave a blank line between paragraphs. |
| `excerpt` | Optional summary for the card. If blank, the card shows the start of the post. |
| `imageFilenames` | Photos in `images/blog/`. The first leads the post and appears on the card. |

A post with only a summary shows on the blog but has no link to open, because there's nothing more to read.

**Links in a post or a video description:** select the words in the admin tool and click **Link** (or press Ctrl+K), then enter the address. The text stores the link as `[words](https://address)`. The site shows only the words, as a link; links to other websites open in a new tab. Only web (`https://`, `http://`) and email (`mailto:`) addresses become links, and anything else stays as plain text (`js/links.js`). Click inside a link in the admin tool to change or remove it. The blog's summary field has no links, because each card is already a link to its post.

After adding photos, publish `images/blog/` to GitHub so the live site can show them.

## Blog subscriptions ("Stay Updated")

**Hidden for now.** The feature is built but switched off, and was never deployed, because mailing-list email needs a postal address at the bottom (US CAN-SPAM law; a PO box is fine). To bring it back, search the project for `Stay Updated hidden for now` and undo each of the five spots:

- `blog.html`: remove `hidden` from the newsletter section, and uncomment the `js/newsletter.js` script line.
- `firestore.rules`: uncomment the `subscribers` rule.
- `functions/index.js`: uncomment the line that exports the subscription functions.
- `tools/admin/public/blog.js`: set `NEWSLETTER_ENABLED` to `true`.

Then follow "Turn it on" below. The rest of this section describes how it works once it is on.

Visitors subscribe on the blog page, confirm by email, and then get an email whenever you choose to send them a post. Emails come from thedogexpert12@gmail.com, using the same Gmail App Password as booking requests.

### Turn it on (one time)

1. **Publish the website** so `blog.html` and `subscription.html` are live, and note its address (for example `https://<your-github-name>.github.io/ChrisTheDogExpert`).
2. **Deploy the functions and the security rules** from this folder:
   ```
   firebase deploy --only functions,firestore:rules
   ```
   The deploy asks for **SITE_URL**: enter the website's address from step 1, starting with `https://`. It is saved in `functions/.env.thedogexpert-8b1a5`; edit that file and deploy again if the address changes.
3. **Add a postal address**. US law (CAN-SPAM) requires one at the bottom of mailing-list email; a PO box is fine. Add this line to `functions/.env.thedogexpert-8b1a5` and deploy again:
   ```
   MAILING_ADDRESS=PO Box 123, Your City, WA 98000
   ```
4. **Test it**: subscribe on the live blog page with your own address, select the link in the confirmation email, then email yourself a post from the admin tool.

### How it works

1. The form saves the address to the `subscribers` collection. Nothing on the website can read that list.
2. The `startSubscription` function emails a confirmation link. The link opens `subscription.html`, which marks the address confirmed. An address that is never confirmed gets no further email and is removed after 30 days.
3. On the admin tool's **Blog** page, tick **Email this post to subscribers** when you publish a post (or when you edit an older one) and save. The `sendNewsletter` function sends each confirmed subscriber the post's summary and a link to read it.
4. Every email has an unsubscribe link. Unsubscribing takes effect immediately.

Good to know:

- **Each post is emailed once.** After that the tick box is switched off for that post, so an edit can't send it again.
- **Publish the post's photos first** if it has any, so the page subscribers land on is complete.
- **Limits**: Gmail allows about 500 recipients a day. One send reaches up to 400 subscribers, and at most 100 confirmation emails go out per day. Past a few hundred subscribers, move to a newsletter service.
- **See who is subscribed**: Firebase console > Firestore > `subscribers`. `status` is `pending`, `confirmed` or `unsubscribed`. Delete a record to remove someone by hand.
- **Check a send**: the post's record in `newsletterSends` shows `delivery.state` (`DONE` or `ERROR`) with `sent` and `failed` counts. `firebase functions:log` has the details.

## Videos

Collection `Videos`, one document per video. Add, edit and delete them on the admin tool's **Videos** page, using either a YouTube link or an MP4 file.

| Field | Notes |
| --- | --- |
| `title`, `show`, `description` | Title is required |
| `date` | `YYYY-MM`. Videos show newest first. |
| `sourceType` | `youtube` or `file` |
| `youtubeId`, `startSeconds` | Read from the pasted YouTube link |
| `videoFilename`, `posterFilename` | Paths inside `videos/`. The thumbnail is taken from the video automatically. |

Uploaded files go in `videos/uploads/`, and must be MP4.

The admin tool shrinks each uploaded video with FFmpeg before saving it, which usually takes under a minute:
- It sizes the video to fit 1280 × 1280: landscape becomes 1280 × 720 and portrait becomes 720 × 1280.
- It drops the phone's details, including where the video was filmed.
- A one-minute phone video usually ends up around 10–20 MB.

The tool looks for FFmpeg in this order:
- the `FFMPEG_PATH` setting;
- an `ffmpeg-*` folder in the website folder (the downloaded build, kept out of GitHub);
- an installed `ffmpeg`.

The tool's window says at startup whether it found FFmpeg. With FFmpeg, uploads can be up to 1 GB. Without it, videos are saved as uploaded, up to 100 MB. Either way, the saved file must be at most 100 MB because GitHub refuses larger files.

Publish `videos/uploads/` to GitHub so the live site can play them. For longer videos, use YouTube. A site on GitHub Pages also shouldn't carry too much video, so YouTube is the better home for anything you add often.

Deleting only removes files in `videos/uploads/`. Your own files directly in `videos/` are never touched.

## Analytics

Visits are counted by Cloudflare Web Analytics. See them in the Cloudflare dashboard under **Analytics & Logs → Web Analytics**. It uses no cookies, so the site needs no cookie banner.

The script sits just before `</body>` on `index.html`, `blog.html`, `blog-post.html`, `videos.html` and `subscription.html`. Copy the same line into any new page. The redirect pages (`seen-it-list.html`, `dogs-seen.html`) don't need it.

## Local preview

```
python -m http.server 8080
```

Then open http://localhost:8080. Until `js/firebase-config.js` is filled in, the Seen It List shows `data/seen-it-list.json`, and the booking form tells visitors to email Chris directly.
