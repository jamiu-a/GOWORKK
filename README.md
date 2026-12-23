# Go-Work — Skilled Trades Marketplace

A modern platform connecting clients with skilled tradespeople across Nigeria. Built with Node.js/Express backend and a responsive vanilla JavaScript frontend.

## 🌟 Features

- **Dual User Roles**: Clients (hiring) and Workers (tradespeople)
- **JWT Authentication**: Secure login/register with password reset via email
- **Worker Profiles**: Skills, hourly rates (₦/hr), bio, and portfolio
- **Search & Filter**: Find tradespeople by skill and max hourly rate
- **Responsive Design**: Works on mobile, tablet, and desktop
- **Interactive Globe**: Animated 3D globe highlighting Nigerian cities
- **Email Integration**: Password reset via Brevo/SMTP

## 📁 Project Structure

```
gowork-project/
├── server.js              # Express backend API
├── package.json           # Backend dependencies
├── vercel.json            # Vercel deployment config
├── .gitignore
├── index.html             # Landing page
├── app.html               # Main application (auth + dashboards)
├── css/
│   └── styles.css         # All styles
└── js/
    └── api.js             # API client
```

## 🚀 Quick Start (Local Development)

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- SMTP credentials (Brevo, SendGrid, Gmail, etc.)

### Setup

1. **Clone and install dependencies**
   ```bash
   cd gowork-project
   npm install
   ```

2. **Create environment file**
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   ```

3. **Required environment variables**
   ```env
   # Database
   MONGO_URI=mongodb://localhost:27017/gowork
   # Or MongoDB Atlas: mongodb+srv://user:pass@cluster.mongodb.net/gowork

   # JWT Secret (generate a strong random string)
   JWT_SECRET=your-super-secret-jwt-key-min-32-chars

   # Email (Brevo example)
   SMTP_HOST=smtp-relay.brevo.com
   SMTP_PORT=587
   SMTP_USER=your-brevo-login
   SMTP_PASS=your-brevo-smtp-key
   ```

4. **Start development server**
   ```bash
   npm start
   # Server runs on http://localhost:5000
   ```

5. **Open the frontend**
   - Open `index.html` directly in browser, OR
   - Serve with a static server: `npx serve .`

## ☁️ Deployment

### Backend: Render.com (Recommended)

1. **Create a new Web Service on Render**
   - Connect your GitHub repo
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance Type: Free (or paid for production)

2. **Add Environment Variables in Render Dashboard**
   - `MONGO_URI` — Your MongoDB Atlas connection string
   - `JWT_SECRET` — Strong random string (32+ chars)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — Email credentials
   - `PORT` — Render sets this automatically (don't set manually)

3. **Deploy** — Your API will be at `https://your-app.onrender.com`

### Frontend: Vercel

1. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/gowork.git
   git push -u origin main
   ```

2. **Import on Vercel**
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your GitHub repository
   - Framework Preset: **Other**
   - Build Command: `npm install` (or leave empty)
   - Output Directory: `.` (current directory)
   - Install Command: `npm install`

3. **Configure Environment Variables on Vercel** (optional, for frontend-only config)
   - No additional env vars needed for frontend — it calls the Render backend directly

4. **Deploy** — Your frontend will be at `https://your-app.vercel.app`

### Update API URL

After deploying the backend to Render, update the API base URL in:
- `js/api.js` — Change `API_BASE` to your Render URL
- `index.html` — Update the `API` constant in the script tag

```javascript
// js/api.js
const API_BASE = 'https://your-render-app.onrender.com/api';

// index.html (in script tag)
const API = 'https://your-render-app.onrender.com/api';
```

Then redeploy to Vercel.

## 🔧 Configuration

### MongoDB Atlas Setup

1. Create a free cluster at [mongodb.com/atlas](https://mongodb.com/atlas)
2. Create a database user with read/write permissions
3. Whitelist `0.0.0.0/0` (all IPs) for Render, or specific IPs
4. Get connection string: `mongodb+srv://user:pass@cluster.mongodb.net/gowork`

### Brevo (Sendinblue) SMTP Setup

1. Create account at [brevo.com](https://brevo.com)
2. Go to SMTP & API → SMTP
3. Use credentials:
   - Host: `smtp-relay.brevo.com`
   - Port: `587`
   - User: Your Brevo login email
   - Pass: Your SMTP key (from Brevo dashboard)

### Custom Domain (Optional)

**Vercel**: Settings → Domains → Add your domain
**Render**: Settings → Custom Domains → Add your domain

## 📱 App Screens

| Screen | Route | Description |
|--------|-------|-------------|
| Landing | `/` | Marketing page with animated globe |
| Auth | `/app.html#login` | Login/Register with role selection |
| Client Dashboard | `/app.html` (client role) | Search & filter tradespeople |
| Worker Dashboard | `/app.html` (worker role) | Manage profile, skills, rates |

## 🔐 API Endpoints

### Auth
- `POST /api/auth/register` — Register new user
- `POST /api/auth/login` — Login, returns JWT
- `POST /api/auth/forgot-password` — Request password reset email
- `POST /api/auth/reset-password` — Reset password with token
- `DELETE /api/auth/delete-account` — Delete account (auth required)

### Workers
- `GET /api/workers` — List workers (query: `skill`, `maxRate`)
- `GET /api/workers/me` — Get current user's profile (auth required)
- `POST /api/workers` — Create/update profile (auth required)

## 🎨 Customization

### Colors & Theme
Edit CSS variables in `css/styles.css`:
```css
:root {
    --primary: #2563eb;
    --cyan: #06b6d4;
    --success: #10b981;
    --danger: #ef4444;
    --bg: #0b1020;
    /* ... */
}
```

### Nigerian Cities (Globe)
Edit `CITIES` object in `index.html` and `app.html`:
```javascript
const CITIES = {
    Abuja: [7.49, 9.07],
    Lagos: [3.38, 6.52],
    // Add more cities...
};
```

## 📝 License

MIT License — Feel free to use for your own projects.

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch
3. Commit your changes
4. Open a Pull Request

---

**Built with ❤️ for Nigerian tradespeople and clients**