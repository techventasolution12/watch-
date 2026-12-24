# Setup & Deployment Guide — Nepal Luxury Watch Store

This guide covers configuring your private Admin Dashboard (Firebase Free Tier), **secure server-signed media uploads** (Netlify Function + Cloudinary Free Tier), receiving real Cash on Delivery orders (Netlify Forms), and deploying for free on Netlify.

---

## 1. Fix Your WhatsApp Number (Important)

Check **`VITE_WHATSAPP_NUMBER`** in AI Studio Secrets and in Netlify (**Site configuration → Environment variables**).  
Make sure it is set to `9779717947443` (digits only, with Nepal country code `977`, no spaces or `+`).

---

## 2. Enable Admin Email/Password Login (Firebase Console — Free Spark Plan)

Do **not** enable Blaze billing or Firebase Storage. Cloud Firestore is used strictly for lightweight product data (free tier).

1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project **`disco-skill-rc43l`**.
2. Go to **Build → Authentication → Sign-in method**.
3. Click **Email/Password**, toggle **Enable**, and click **Save**. *(Google Sign-In is also configured as an optional fallback.)*
4. Go to **Build → Authentication → Users → Add user**.
5. Add your private admin email (`techventasolution12@gmail.com`) and choose a strong password.
6. After deploying to Netlify, go to **Authentication → Settings → Authorized domains** and add your `*.netlify.app` domain.
7. Visit your site footer → **Admin Portal** (or `/#/admin`), sign in, click **Send Verification Email**, open the link in your inbox, and click **Refresh Verification Status**. *(Firestore rules and the upload signing function both require a verified email address.)*

---

## 3. Secure Signed Photo & Video Uploads (No Unsigned Presets, Secret Stays Server-Side)

Uploads go through the Netlify Function at `/.netlify/functions/sign-cloudinary-upload`. The browser never receives your Cloudinary API Secret and no unsigned upload preset is used.

### Step A — Create a Free Cloudinary Account
1. Sign up for a free account at [cloudinary.com](https://cloudinary.com/).
2. Open **Console → Programmable Media → Dashboard** (or **Settings → API Keys**).
3. Copy these three values (do **not** create an unsigned upload preset):
   - **Cloud name**
   - **API Key**
   - **API Secret** *(keep this private — never paste it into frontend code or any `VITE_` variable)*

### Step B — Set the 4 Server-Side Environment Variables in Netlify
In Netlify, go to **Site configuration → Environment variables** and add:

| Variable Name | Where to Get It | Exposed to Browser? |
| :--- | :--- | :--- |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary Dashboard → Cloud name | No (server only) |
| `CLOUDINARY_API_KEY` | Cloudinary Settings → API Keys → API Key | No (server only) |
| `CLOUDINARY_API_SECRET` | Cloudinary Settings → API Keys → API Secret | **Never** (server only) |
| `ADMIN_EMAIL` | Your verified Firebase admin login email (`techventasolution12@gmail.com`) | No (server only) |

*(Optional: you can also set `FIREBASE_PROJECT_ID=disco-skill-rc43l`, though the Netlify Function already defaults to your provisioned project.)*

### Step C — Optional Storefront Variables
- `VITE_STORE_NAME` — Public store display name
- `VITE_WHATSAPP_NUMBER` — `9779717947443`
- `VITE_META_PIXEL_ID` — Optional (leave blank until running Meta ads)
- `VITE_ORDER_ENDPOINT` — Optional (leave blank to use built-in Netlify Forms `cod-order`)

*(Note: Direct signed file uploads activate once deployed to Netlify. In local preview without Netlify Functions running, you can still paste direct `https://` photo or MP4/WebM links.)*

---

## 4. Customer COD Orders & Notifications (Netlify Forms)

Customer personal details (`name`, `phone`, `address`) are **never** stored in Firestore and **never** exposed publicly. All Cash on Delivery submissions post securely to **Netlify Forms (`cod-order`)** including order reference, date, product ID/name/price at time of order, quantity, total, and delivery details.

1. Submit **one real test order** on your deployed `https://your-store.netlify.app` URL.
2. Check **Netlify Dashboard → Forms → cod-order** to confirm it arrived.
3. Go to **Site configuration → Notifications → Emails and webhooks → Add notification → Email notification**.
4. Choose **New form submission**, select **`cod-order`**, enter your email address, and save.

---

## 5. Free Netlify Deployment Checklist

1. Push this project to GitHub and import it into [Netlify](https://app.netlify.com/).
2. Netlify reads `netlify.toml` automatically (`npm run build`, publish `dist`, functions `netlify/functions`).
3. Add the environment variables above and redeploy.
4. Test **one real COD order** and **one admin signed photo upload** on the live URL before launching ads.
5. Review `firestore.rules` carefully before scaling traffic widely.
