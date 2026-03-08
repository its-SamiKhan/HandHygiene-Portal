# Hand Hygiene PhotoLog MVP - Task Plan

## 1. Project Initialization & Setup
- [ ] Initialize Next.js 15 (App Router) project
- [ ] Configure Tailwind CSS & shadcn/ui
- [ ] Set up Supabase Client & environment variables
- [ ] Initialize Supabase project (DB schema, RLS, Storage)
- [ ] Configure PWA manifest and service workers

## 2. Supabase Backend Setup
- [ ] Create `observations` table (id, user_id, created_at, lat, lng, acc, location_display, facility, notes, image_path, status)
- [ ] Setup `observations` storage bucket (Year/Month path structure)
- [ ] Configure Row Level Security (RLS) policies for Users and Admins
- [ ] Setup Supabase Authentication (Email)

## 3. Frontend Implementation - Core
- [ ] Implement `Layout` component
- [ ] Setup Supabase Auth Provider context
- [ ] Create simple `/login` page

## 4. Observer Flow (Home Page `/`)
- [ ] Build Photo Upload interface
- [ ] Implement Geolocation capture (HTML5 Geolocation API with `enableHighAccuracy: true`)
- [ ] Implement Nominatim inverse geocoding API proxy (`/reverse?lat=&lon=&format=json`)
- [ ] Create submission summary view (Image preview, location text, notes field)
- [ ] Add offline support/fallback handling

## 5. Admin Portal (`/admin`)
- [ ] Create protected route wrapper
- [ ] Build interactive data table for submissions
- [ ] Implement verification actions (Approve/Reject)
- [ ] Build detailed view modal with high-res photo and Leaflet Map 

## 6. Verification and Polish
- [ ] Run `npm run lint` and `npm run build`
- [ ] Manual full-flow testing (Login -> Submit -> Admin Verify)
- [ ] Network mockup test for Geolocation & Nominatim
- [ ] PWA offline check

