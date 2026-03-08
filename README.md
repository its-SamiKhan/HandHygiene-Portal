# Hand Hygiene Clinical Observation Portal

A deeply native, Progressive Web App (PWA) designed to modernize clinical hand hygiene auditing. The system provides a seamless mobile-first experience for clinical observers to log observations both digitally and via paper form scanning, coupled with a powerful real-time administrative verification dashboard.

## 🌟 Core Features (MVP)

### 1. Offline-First PWA (Progressive Web App)
- Clinicians can install the portal directly to their iOS/Android home screens as a native-feeling app.
- **Offline Reliability:** Built with robust IndexedDB (`idb`) caching. If a clinician enters a ward with no Wi-Fi/Cell service, forms and high-res photos are securely stored locally.
- **Background Sync:** The moment the device regains internet connection, a background provider instantly flushes the local cache to the live database seamlessly.

### 2. Dual Submission Modes
To ease the transition from legacy systems, the portal offers two fully supported workflows:
- **Scan Paper Form (Photo Mode):** Clinicians quickly snap a photo of a filled paper form. The app captures high-accuracy GPS coordinates (± meters) and timestamps to prevent fraudulent submissions.
- **Fill Digital Form:** A powerful, deeply interactive digital representation of the official **WHO Hand Hygiene Observation Grid**.
  - Renders true to the official 4-column printed PDF layout natively in the browser.
  - Features real-time, client-side compliance percentage calculations across nested arrays of opportunities.

### 3. Real-Time Admin Verification Dashboard
- A protected `/admin` portal secured by strictly enforced Google OAuth Role-Based Access Control (RBAC). 
- **Live Updates:** Uses Supabase Realtime WebSockets to instantly stream new submissions into the dashboard the moment an observer's app syncs.
- **Intelligent Rendering:** The dashboard dynamically identifies whether a submission is a flat legacy form or a complex multidimensional digital grid and renders structured summary tables accordingly.
- **Analytics Ready:** Admins can filter by date, facility, and status, and export flattened `.csv` reports natively housing raw `JSON.stringify` logic for deep data analysis.

---

## 🤖 Agentic AI Integration Plan (Activepieces)

To maintain a sustainable infrastructure and remain entirely within Supabase's generous free-tier limits, this project is designed to integrate with **Activepieces**, an open-source Agentic Automation platform.

### Future Implementation Pipeline
We will deploy an Activepieces Worker to execute a scheduled, recurring maintenance cycle:

1. **Secure Data Export:** The Agent will hit an authenticated `GET /api/agent-export` endpoint. The Next.js Edge runtime will bypass standard RLS, pull all raw DB rows, download all associated high-res S3 observation photos, and dynamically compile them into a unified `.zip` file using `JSZip`.
2. **Automated Delivery:** The Agent will pipe the generated `.zip` file directly into an SMTP/Email node and send it to the Chief Administrator for permanent archiving.
3. **Database Purge:** The Agent will then calculate a successful transmission and hit a `POST /api/agent-clear` endpoint. This will execute a cascading delete across the Supabase PostgreSQL database and Storage Buckets, permanently wiping the processed records and entirely resetting the free-tier usage gauges.

---

## 🚀 Technical Stack

- **Framework:** Next.js 15 (App Router)
- **Styling:** Tailwind CSS + shadcn/ui components
- **Database & Auth:** Supabase (PostgreSQL + Auth + Storage)
- **Offline Storage:** `idb` (IndexedDB) + `next-pwa`
- **Location:** Geolocation API + Nominatim Reverse Geocoding

## Getting Started Locally

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Configure your environment variables in `.env.local`:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   AGENT_SECRET=your_custom_agent_secret
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```
