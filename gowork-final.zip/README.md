# Go-Work — Premium Trades Marketplace

A production-ready, Apple/Nvidia-tier trades marketplace for Nigeria. Built with vanilla JS, Express, MongoDB, and premium motion design.

## 🌟 Features

### Core Functionality
- **Dual-role authentication** — Workers (tradespeople) and Clients (hirers)
- **JWT-based auth** with secure password reset via email (Brevo/SMTP)
- **Worker profiles** — name, title, skills, hourly rate (₦), bio, location
- **Marketplace directory** — filter by trade, location, max rate
- **Account deletion** — permanent, irreversible, with confirmation
- **Role switching** — seamless UX between client/worker views

### Premium Visual Experience
- **Interactive 3D World Globe** — rotates, draggable, zoom-to-location
  - Real continent polygons (Africa, Nigeria highlighted, Europe, Americas, Asia, Australia)
  - Trade-aware pulse regions (plumbing → Africa+Europe, generator → Africa only)
  - Geocoding search (Nominatim) — type "Abuja, Gwarinpa" → smooth camera flight
  - Click any continent to pulse it
- **Light/Dark mode** — system preference + manual toggle, persisted
- **Apple-tier animations** — spring physics, staggered reveals, page transitions
- **Glass morphism UI** — backdrop blur, layered depth, hover lift
- **Hero motion background** — animated wave bands + drifting particles
- **Toast notifications** — success/error/info/warning with animations
- **Modal system** — backdrop blur, spring entrance, focus trap
- **Skeleton loading states** — shimmer effect

### Design System
- **CSS Custom Properties** — complete token system (colors, spacing, typography, shadows, motion)
- **Spring curves** — `cubic-bezier(0.34, 1.56, 0.64, 1)` for that Apple feel
- **Responsive** — mobile-first, breakpoints at 640/768/1024/1280/1536px
- **Accessibility** — ARIA labels, focus-visible, reduced motion support, semantic HTML

---

## 📁 Project Structure

```
outputs/
├── index.html          # Landing page with 3D globe hero
├── app.html            # Authenticated app (login, marketplace, dashboard)
├── server.js           # Express + MongoDB API
├── package.json        # Dependencies
├── .env.example        # Environment template
├── css/
│   └── styles.css      # Complete design system (2000+ lines)
└── js/
    ├── app.js          # Core application (Globe, Auth, Theme, Marketplace, etc.)
    └── api.js          # API client wrapper
```

---

## 🚀 Deployment

### Backend (Render / Railway / Fly.io)

1. **Create MongoDB Atlas cluster**
   - Get connection string: `mongodb+srv://user:pass@cluster.mongodb.net/gowork`

2. **Set up Brevo (or Gmail) SMTP**
   - Get SMTP credentials from Brevo dashboard

3. **Generate JWT secret**
   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

4. **Deploy to Render**
   - Connect GitHub repo
   - Build command: `npm install`
   - Start command: `npm start`
   - Add environment variables (see `.env.example`)

5. **Required Environment Variables**
   ```env
   NODE_ENV=production
   PORT=5000
   FRONTEND_URL=https://your-frontend.vercel.app
   MONGO_URI=mongodb+srv://...
   JWT_SECRET=your-64-char-secret
   SMTP_HOST=smtp-relay.brevo.com
   SMTP_PORT=587
   SMTP_USER=your-brevo-login
   SMTP_PASS=your-brevo-smtp-key
   ```

### Frontend (Vercel / Netlify / Cloudflare Pages)

1. **Deploy `outputs/` folder** as static site
2. **Update API base** in `js/app.js` if needed:
   ```js
   const CONFIG = {
     apiBase: 'https://your-backend.onrender.com/api',
     // ...
   };
   ```
3. **Configure rewrites** for SPA routing (Vercel `vercel.json`):
   ```json
   {
     "rewrites": [
       { "source": "/app.html(.*)", "destination": "/app.html" }
     ]
   }
   ```

---

## 🔧 Local Development

```bash
# Backend
cd outputs
cp .env.example .env
# Edit .env with your values
npm install
npm run dev    # Uses node --watch (Node 18+)

# Frontend
# Serve with any static server:
npx serve outputs
# Or VS Code Live Server
```

---

## 🌍 Globe Features Deep Dive

### Zoom to Location
Type in the globe search: "Abuja", "Gwarinpa", "Lagos", "Port Harcourt" → smooth camera flight with spring animation.

### Trade-Aware Pulses
| Trade | Regions Pulsed |
|-------|----------------|
| plumbing, pipefitting | Africa, Nigeria, Europe |
| electrical, inverter, solar | Africa, Nigeria, Europe, Americas |
| generator | Africa, Nigeria |
| carpentry, roofing, masonry | Africa, Nigeria, Europe |
| welding, fabrication | Africa, Nigeria, Europe, S. America |
| hvac, ac, cooling | Africa, Nigeria, Europe, N. America |

### Interaction
- **Drag** to rotate (auto-rotation pauses, resumes on release)
- **Click** any continent to pulse it
- **Search** triggers geocoding + zoom
- **Respects** `prefers-reduced-motion`

---

## 🎨 Customization

### Colors (in `css/styles.css`)
```css
:root {
  --color-primary: #2563eb;      /* Main brand */
  --color-secondary: #0ea5e9;    /* Accent */
  --color-success: #16a34a;      /* Success states */
  --color-danger: #ef4444;       /* Danger states */
  --color-warning: #f59e0b;      /* Warning states */
}
```

### Animation Durations
```css
:root {
  --duration-fast: 120ms;
  --duration-base: 200ms;
  --duration-slow: 320ms;
  --duration-slower: 480ms;
  --duration-slowest: 700ms;
}
```

### Globe Configuration (in `js/app.js`)
```js
const CONFIG = {
  globe: {
    autoRotateSpeed: 0.08,
    dragSensitivity: 0.4,
    zoomDuration: 1200,
    minZoom: 0.42,
    maxZoom: 2.8
  }
};
```

---

## 📱 Progressive Enhancement

- Works without JS (basic HTML forms)
- Reduced motion → all animations disabled
- Offline-ready (service worker can be added)
- PWA manifest ready (add `manifest.json`)

---

## 🔒 Security

- Passwords: bcrypt (12 rounds)
- JWT: 24h expiry, HttpOnly cookies ready
- CORS: configured for frontend domain
- Rate limiting: add `express-rate-limit` middleware
- Helmet: add `helmet` for headers
- Input validation: all endpoints validate

---

## 📈 Performance

- **No frameworks** — vanilla JS, ~45KB gzipped
- **Code splitting** — globe only loads on pages that need it
- **IntersectionObserver** — scroll reveal only when visible
- **RequestAnimationFrame** — 60fps animations
- **Debounced resize** — ResizeObserver
- **Cached geocoding** — Map cache in memory

---

## 🧪 Testing Checklist

- [ ] Register as client → login → search trades → filter by rate/location
- [ ] Register as worker → login → complete profile → publish → appears in directory
- [ ] Forgot password → email sent → reset link works
- [ ] Delete account → permanent removal → cannot login
- [ ] Light/dark toggle → persists across reloads
- [ ] Globe drag/rotate/zoom → smooth on mobile/desktop
- [ ] Globe search "Abuja" → camera flies to Nigeria
- [ ] Mobile drawer → opens/closes, links work
- [ ] Toasts → appear/dismiss, all types
- [ ] Modals → open/close, focus trap, Escape key
- [ ] Reduced motion → no animations, instant transitions

---

## 📄 License

MIT — Build something amazing.

---

## 🙏 Credits

- **Fonts**: Inter, JetBrains Mono (Google Fonts)
- **Icons**: Custom SVG (Lucide-inspired)
- **Geocoding**: Nominatim (OpenStreetMap)
- **Inspiration**: Apple, Nvidia, Linear, Vercel design systems

---

**Built with ❤️ for Nigerian tradespeople and the people who hire them.**