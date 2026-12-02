# VistaQR — Full-Stack Restaurant Smart AR Menu Cards

A production-ready full-stack WebAR platform built with **two completely separate interfaces** (inspired by **AR Code** & **app-ar-viewer**):

1. **Interface 1 — Restaurant Owner / Admin Portal (`/admin`)**
   - PIN-protected login (default PIN: **`2026`**, override with `ADMIN_PIN` env variable).
   - Upload **3D `.glb` dish scans** *OR* normal **2D `.jpg`/`.png` dish photos** (our server automatically converts any 2D dish photo into a real **3D Gold-Framed AR Tabletop Standee `.glb`**!).
   - Manage dishes (edit PKR price, delete, view live cross-device **QR Scan** & **AR Tap** counters, export CSV for Power BI / SPSS).
   - Print physical **A5 Acrylic Table-Tent Cards** *AND* **4-Up Square AR Coaster Cards** + download 600px QR PNGs.

2. **Interface 2 — Customer AR Viewer (`/` & `/c/:dish-id`)**
   - Zero admin clutter—opens directly to the scanned dish in 3D/AR on iPhone (AR Quick Look) and Android (Scene Viewer / WebXR).
   - Includes **Dark / Light Mode** toggle, **English / اردو** bilingual switch, 1:1 portion scale badge, PWA offline caching, and compact restaurant menu strip.

---

## Option A: Deploy Free 24/7 Cloud HTTPS on Render.com (No Credit Card!)
1. Push this `vistaqr-fullstack/` folder to a free GitHub repository.
2. Go to [render.com](https://render.com) → Sign in with GitHub *(no credit card required)*.
3. Click **New → Web Service** → Select your repo → Render auto-reads `render.yaml`:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: **Free**
4. Wait ~60 seconds for your live HTTPS link: `https://vistaqr-restaurant-ar.onrender.com`
   - Customer AR Menu: `https://vistaqr-restaurant-ar.onrender.com/`
   - Owner Portal: `https://vistaqr-restaurant-ar.onrender.com/admin` (PIN: `2026`)

---

## Option B: Instant Free HTTPS From Your Own Laptop (Best for Classroom Live Demo!)
*(Zero cloud sign-up, 100% permanent local uploads on your laptop!)*

1. Open Terminal 1 inside `vistaqr-fullstack/` and start the server:
   ```bash
   npm install
   npm start
   ```
2. Open Terminal 2 inside `vistaqr-fullstack/` and start a free public HTTPS tunnel:
   ```bash
   npm run tunnel
   ```
   *(Or use `npx cloudflared tunnel --url http://localhost:5000` for an instant `https://...trycloudflare.com` URL!)*
3. Copy the public `https://...` URL into **Owner Portal → `/admin`**, upload any dish photo or `.glb`, print your A5 Table Tent / Coaster Cards, and scan live with any iPhone or Android!
