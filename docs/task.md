# Vitrine Araçatuba - MVP Checklist

## 1. Project Setup
- [x] Initial project setup (Vite + React)
- [x] Install dependencies (react-router-dom, lucide-react, etc.)
- [x] Create project structure
- [x] **BugFix**: Fix `localStorage` flow for new professional registrations and admin approval (components, pages, mock data, styles)
- [x] Setup global CSS variables (modern, soft colors, mobile-first)

## 2. Mock Data & Global State
- [x] Create mock data for professionals (manicures, trancistas, etc)
- [x] Create mock data for testimonials
- [x] Create mock data structure for neighborhoods in Araçatuba

## 3. UI Components (Shared)
- [x] Navbar / Header
- [x] Footer
- [x] Professional Card
- [x] Button / Input components
- [x] Star Rating component

## 4. Pages
- [x] Home Page (Search, How it works, Featured professionals, Leaflet Map)
- [x] Listing Page (Filters, List of professional cards)
- [x] Profile Page (Cover, info, description, services, gallery, testimonials)
- [x] Quote Request Modal/Page (Form for client to request quote)
- [x] Professional Login Page
- [x] Professional Register Page (Robust form with valid fields)
- [x] Professional Dashboard (Edit profile, manage services/photos, manage testimonials, view stats)
- [x] Platform Admin Dashboard (Manage professionals and platform stats)
- [x] Modify Admin so removals only toggle an 'Inactive' status instead of permanently deleting

## 5. Design & Polish
- [x] Refine mobile responsiveness
- [x] Soft color palette implementation (neutrals + blue/yellow)
- [x] Add transitions/micro-animations
- [x] Verify UX and clean UI

## 6. Payment Integration (Mercado Pago)
- [x] Create `Checkout` page with subscription plans
- [x] Update `Register` page to redirect to Checkout instead of Dashboard
- [x] Integrate Mercado Pago UI (Payment Brick or Mocked Flow)
- [x] Add selectable Monthly, Semi-Annual, and Annual plans in Checkout

## 7. Dynamic Authentication & Quotes Management
- [x] Update `Login` to authenticate dynamically based on mock email and pass user ID to dashboard
- [x] Store Quote Requests in `localStorage` from `Profile` page
- [x] Add "Pedidos de Orçamento" tab in `Dashboard` to view and approve quotes
- [x] Add "Agenda" tab in `Dashboard` for approved quotes
## 8. Client Reviews & Testimonials
- [x] Add "Deixar Avaliação" form to the `Profile` page (public)
- [x] Save new reviews to `localStorage` with `status: pending`
- [x] Update `Dashboard` > Recommendations tab to load dynamic reviews from `localStorage`
- [x] Add "Aprovar" and "Ocultar" buttons logic in `Dashboard` to update review status
- [x] Only display `status: approved` reviews on the public `Profile` page

## 9. Bug Fixes & Refinements
- [x] Fixed Map Popup Navigation crash (Missing URL Parameter destructing `useParams`)
- [x] Fixed Search Form Navigation crash (Malformed route path with spaces)
- [x] Fixed "Galeria de Fotos" Image Upload in Professional Dashboard using Base64 FileReader
- [x] **BugFix**: Allowed mock user modifications (including base64 image uploads) to be locally saved and properly synchronize across Dashboard, Profile, Listing, and Favorites pages.
- [x] **BugFix**: Fixed simulated login logic so that registering users with emails containing the mock name "ana" (e.g., mariana@) doesn't log into the mock profile "Ana Silva".

## 10. Client Features
- [x] Implement "Favorites" (❤️) system using localStorage
- [x] Add toggleable Heart icon to `ProfessionalCard`
- [x] Create `/favoritos` page to list saved professionals
- [x] Add direct link to Favorites in the Navbar
- [x] Add floating global WhatsApp support button
- [x] Fixed "Galeria de Fotos" Image Upload in Professional Dashboard using Base64 FileReader

## 11. LGPD Compliance
- [x] Add terms and privacy policy consent checkboxes to Professional Registration
- [x] Add data consent checkboxes to Client Quote and Review forms
- [x] Implement global Cookie Banner for first-time visitors
- [x] Create static Terms of Use and Privacy Policy mock pages
- [x] Add "Delete Account and Data" functionality to the Professional Dashboard
