# Community Blood Donor Registry & Emergency Request System

A complete, responsive, full-stack web application that connects voluntary blood donors with patients and hospitals in urgent need—featuring real-time emergency request updates, role-based access control, consent-first privacy protection, and an Admin Verification Dashboard.

---

## Key Features

1. **Home Page**
   - Clean white & light-red healthcare design with custom hero backdrop, navigation bar, welcome message, prominent **Emergency Blood Request** button, live registry statistics, and active urgent requests feed.
2. **Donor Registration (`/register-donor`)**
   - Collects Full Name, Age (18–65), Gender (optional), Mobile Number, Email (optional), Blood Group (`A+` to `O-`), State, District, City & Pincode, Address/Area, Last Donation Date (with automatic 90-day recovery check), Availability Status, and mandatory Privacy Consent.
   - Logged-in donors can update their availability status anytime.
3. **Find Blood Donors (`/find-donors`)**
   - Multi-criteria filtering by Blood Group (with optional **Compatible Blood Groups** toggle), State, District, City, Pincode, Availability, and Verified-only status.
   - **Privacy & Security**: Phone numbers, emails, and street addresses are **never** exposed in public listings. Only signed-in authorized users can unlock donor contact information. Unverified donors are clearly marked `Pending Verification` and never displayed as verified.
4. **Emergency Blood Request (`/emergency-request`) & Live Dashboard (`/emergency-dashboard`)**
   - Create emergency requests with patient name, hospital name, blood group, units needed, location, contact coordinator, required date/time, urgency (`Critical`, `Urgent`, `Standard`), and description.
   - Real-time updates via Server-Sent Events (`/api/events`) or Supabase Realtime.
   - Donors can respond with ETA and notes; request owners and admins can adjust units, mark requests `Fulfilled`, or close/reopen them.
5. **Admin Dashboard (`/admin`)**
   - Protected by `admin` role-based access control.
   - Summary metrics: Total Registered Donors, Total Emergency Requests, Active Requests, Completed Requests.
   - Verify / Unverify donor registrations, flag potential duplicate donor records, update or close emergency requests, remove fake/duplicate records, and review Contact form messages.
6. **About Us (`/about`) & Contact (`/contact`)**
   - Donation eligibility guidelines, ABO/Rh blood compatibility reference chart, and a database-backed contact support form.

---

## Demo Testing Accounts & Sample Data

Pre-seeded sample donors and emergency requests are clearly labeled **`DEMO DATA`** in the UI.

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@bloodregistry.demo` | `Admin@123` |
| **Donor** | `donor@bloodregistry.demo` | `Donor@123` |
| **Requester** | `requester@bloodregistry.demo` | `Requester@123` |

---

## Running Locally (Zero-Config Full-Stack Mode)

The project works immediately out of the box using the built-in Node.js + Express + `node:sqlite` backend (`server/index.js`) and React + Vite frontend.

### Prerequisites
- **Node.js v22.5+** (tested on Node v26.13.1 — uses built-in `node:sqlite`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Servers (Backend API + Frontend)
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend API & SSE: `http://localhost:5000`

### 3. Build & Run Production Bundle (Single Server)
```bash
npm run build
npm start
```
The Express server serves both `/api/*` and the built React app at `http://localhost:5000`.

---

## Using Supabase (Cloud PostgreSQL + Auth + Realtime)

To switch from the local SQLite backend to a live **Supabase** project:

1. Create a free project at [https://supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run:
   - [`supabase/schema.sql`](./supabase/schema.sql) (creates tables, RLS policies, public safe view, and enables Realtime)
   - [`supabase/seed.sql`](./supabase/seed.sql) (optional demo records)
3. Copy `.env.example` to `.env` and add your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
4. Restart the dev server (`npm run dev`) or rebuild (`npm run build`). The app automatically detects the Supabase keys and switches to Supabase Auth, PostgreSQL, and Realtime.

---

## Hosting Instructions

### Option A: Deploy Full-Stack (Local SQLite / Express) on Render or Railway
1. Push this repository to GitHub.
2. Create a new **Web Service** on Render or Railway.
3. Set Build Command: `npm install && npm run build`
4. Set Start Command: `npm start`
5. Add environment variable `JWT_SECRET` with a strong random string.

### Option B: Deploy Frontend on Vercel / Netlify + Supabase Backend
1. Set up Supabase using `supabase/schema.sql`.
2. Connect the GitHub repository to Vercel or Netlify.
3. Set Build Command: `npm run build` and Output Directory: `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the platform's Environment Variables settings.
