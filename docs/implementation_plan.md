# Implementation Plan: Vitrine Araçatuba MVP

## Goal
Build a mobile-first, responsive web application MVP connecting clients to autonomous professionals in Araçatuba-SP. The app will feature a clean, modern, trusting design with soft neutral colors and highlight tones of blue/yellow.

## Technologies
- React (Vite)
- react-router-dom
- Vanilla CSS (CSS Modules or standard global CSS)
- lucide-react (for iconography)

## Proposed Changes

### 1. Setup
- Initialize Vite project in `scratch/vitrine-aracatuba`.
- Install `react-router-dom` and `lucide-react`.

### 2. Styling strategy
- **Global CSS**: We will use a `global.css` for CSS variables (colors, typography, spacing).
- **Responsive**: Mobile-first approach using media queries for larger screens. Flexbox and CSS Grid for layouts.
- **Palette**: Soft whites/grays for background, deep slate for text, bright yellow/blue for call-to-action buttons.

### 3. Architecture
The app will be routed using `react-router-dom`:
- `/`: Home Page
- `/profissionais`: Listing Page
- `/profissional/:id`: Profile Page
- `/solicitar/:id`: Quote Form (or handled via modal inside Profile Page)
- `/login`: Professional Login
- `/cadastro`: Professional Registration Setup
- `/checkout`: Subscription Payment Page (Mercado Pago)
- `/dashboard`: Professional Dashboard
- `/admin`: Platform Administrator Dashboard

### 4. Components

#### [NEW] `src/App.jsx`
Main router setup and layout wrapper.

#### [NEW] `src/mockData.js`
Contains simulated data for professionals, categories, neighborhoods, and testimonials.

#### [NEW] `src/pages/Home.jsx`
- Hero section with search inputs (service, category, neighborhood).
- "Sou profissional" CTA.
- "Como funciona" 3-step section.
- Featured professionals list.
- **[NEW]** Interactive Leaflet Map displaying pins dynamically based on Araçatuba neighborhood coordinates.

#### [MODIFIED] `src/pages/Home.jsx` & `Home.css`
- Redesign Hero section to be more modern, inspired by the structural impact of MaryHelp.
- Replace the split-layout with a **Full-Width Impact Banner** (similar to MaryHelp's wide promotional banners). The banner will use a strong background (either a high-quality darkened image or a solid brand color with a professional edge-to-edge photo) and prominently feature the Search Box (floating or overlaid) and the main "Encontre profissionais..." CTA.
- This creates an authoritative "First Fold" (primeira dobra) that immediately grounds the user and directs them to search or explore.

#### [NEW] `src/pages/Listing.jsx`
- Filters sidebar/topbar.
- Grid of `ProfessionalCard` components.

#### [NEW] `src/pages/Profile.jsx`
- Cover photo, profile picture, metadata.
- Services list.
- Image gallery.
- Testimonials list and "Solicitar Orçamento" CTA.

#### [NEW] `src/pages/Register.jsx`
- Registration form collecting robust information such as name, email, password, category, neighborhood, and WhatsApp.

#### [MODIFIED] `src/pages/Profile.jsx`
- Displays professional details, services, gallery, and approved testimonials.
- Includes a form to submit quote requests (which are saved locally and redirect to WhatsApp).
- **[NEW]** Includes a public form for clients to leave reviews/stars without needing to log in.

#### [NEW] `src/pages/Checkout.jsx`
- Displays the platform subscription plans.
- Integrates the Mercado Pago UI (Payment Bricks) for PIX or Credit Card payment.

#### [NEW] `src/pages/Dashboard.jsx`
- Detailed tabbed view (Profile, Services, Photos, Testimonials, Stats, Quotes, Agenda, Rejected).
- **Testimonials (Recomendações):** View incoming client reviews. Functionality to Approve (shows on `Profile`) or Hide/Reject.
- Quotes management: Accept/Decline quote requests submitted from the Profile page.
- Agenda: Interactive Calendar (Month/Week/Day) using `react-big-calendar` showing both pending and approved works. Allows approving/rejecting from the calendar view.
- Rejected: A list of declined quotes.
- Dynamic data loading based on logged-in user ID passed via React Router state or context.

#### [NEW] `src/pages/Admin.jsx`
- Main platform dashboard for the creator/manager.
- Features: View all registered professionals, approve/reject profiles, view platform-wide statistics (total visits, active pros).

#### [NEW] `src/components/ProfessionalCard.jsx`
- Reusable card displaying professional summary and rating.

#### [NEW] `src/components/QuoteModal.jsx`
- Form for requesting a quote from a professional.

## Phase 2: Backend & Security
When transitioning from this Frontend MVP to a fully functional application with a real database (e.g., Node.js + PostgreSQL, Firebase, or Supabase), the following security measures MUST be implemented:

1. **Password Cryptography**: Passwords (used during registration and login) must be hashed (e.g., using `bcrypt` or Argon2) before being stored in the database. Plain-text passwords must never be saved.
2. **Authentication & Authorization**: Implement secure session management using HTTP-only secure cookies or JWTs (JSON Web Tokens). Only authenticated users should access restricted read/write routes (e.g., `/dashboard` settings).
3. **Data Sanitization & Injection Prevention**: All user inputs (especially the bio, custom service names, and review comments) must be sanitized on the backend to prevent Cross-Site Scripting (XSS) and SQL/NoSQL injection attacks.
4. **CORS & Rate Limiting**: Configure strict CORS policies to only accept requests from the official production domains. Implement rate limiting on sensitive routes (like `/login` or `/api/quotes`) to prevent brute-force and DDoS attacks.
5. **Data Deletion (LGPD)**: Ensure the "Delete Account" button strictly cascades and physically removes (or provably anonymizes) all related database records (user profile, reviews, quotes) to comply with LGPD.

## Verification Plan
1. Local Development testing (using `npm run dev`)
2. Testing responsive layout using browser devtools (mobile dimensions).
3. Verifying mock data flow (search filters, dashboard stat simulation).
