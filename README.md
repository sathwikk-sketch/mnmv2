# Midnight Monk — Static Website

Production-ready static website for **Midnight Monk**, a hyperlocal late-night food delivery business operating from **10 PM – 6 AM**.

This repository is completely independent from any existing backend, database, or full-stack deployment. All ordering works client-side and routes directly through WhatsApp click-to-chat (`https://wa.me/...`).

---

## Key Features

- **Brand-Consistent Dark Editorial Design**: `#0D0D0E` primary canvas, `#171719` secondary surfaces, `#202023` cards, and `#FFB21C` amber accents.
- **Home, Menu, About, Contact & Checkout Pages**: Responsive across iPhone, Android, tablets, laptops, and desktops.
- **Editable Sample Menu (`src/data/menu.js`)**: Category filtering (`Meals`, `Rice & Bowls`, `Snacks`, `Fast Food`, `Beverages`), search, availability indicators, and optimized `.webp` food photography.
- **Persistent Client-Side Cart**: Saved in `localStorage` (`midnight_monk_cart_v1`) with slide-over cart drawer and mobile bottom cart bar.
- **WhatsApp Click-to-Chat Checkout**:
  - Validates required customer details and Indian 10-digit mobile numbers.
  - Prevents empty-cart submissions.
  - Generates a unique client-side reference (`MM-XXXXXX`).
  - Formats and URL-encodes the complete order message via `encodeURIComponent`.
  - Opens WhatsApp in a new tab with honest confirmation instructions (orders are confirmed only after the Midnight Monk team replies).

---

## Project Structure

```text
midnight-monk-static/
├── public/
│   ├── favicon/
│   │   └── favicon.svg
│   └── images/
│       └── *.webp
├── src/
│   ├── components/
│   │   ├── BrandLogo.jsx
│   │   ├── CartDrawer.jsx
│   │   ├── Footer.jsx
│   │   ├── MenuCard.jsx
│   │   ├── MobileCartBar.jsx
│   │   └── Navbar.jsx
│   ├── config/
│   │   └── business.js
│   ├── context/
│   │   └── CartContext.jsx
│   ├── data/
│   │   └── menu.js
│   ├── pages/
│   │   ├── AboutPage.jsx
│   │   ├── CheckoutPage.jsx
│   │   ├── ContactPage.jsx
│   │   ├── HomePage.jsx
│   │   └── MenuPage.jsx
│   ├── styles/
│   │   ├── global.css
│   │   └── tokens.css
│   ├── utils/
│   │   ├── usePageTitle.js
│   │   └── whatsapp.js
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
├── vercel.json
└── README.md
```

---

## Local Setup

Prerequisites: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

---

## Configuration Before Going Live

### 1. Set Your WhatsApp Number & Business Settings

Edit `src/config/business.js`:

```js
export const BUSINESS = {
  name: "Midnight Monk",
  tagline: "Good Food. After Hours.",
  whatsappNumber: "919876543210", // Country code + 10-digit number, digits only
  operatingHours: "10 PM - 6 AM",
  operatingHoursDisplay: "10 PM – 6 AM",
  currency: "INR",
  currencySymbol: "₹",
  serviceArea: "Your Confirmed Neighbourhood Zones",
  enableCashOnDelivery: true,
};
```

- Do **not** include `+`, spaces, or dashes in `whatsappNumber`.
- Every WhatsApp CTA (Hero, Checkout, Contact, Footer) reads from this single configuration file.
- Set `enableCashOnDelivery: false` if you only want to offer UPI confirmation via WhatsApp.

### 2. Replace Sample Menu Items

Edit `src/data/menu.js`:

- Set `MENU_IS_SAMPLE = false` once you replace the placeholder dishes with confirmed kitchen items.
- Place your dish images (`.webp` recommended) in `public/images/` and reference them as `/images/your-dish.webp`.
- Set `available: false` on any dish temporarily out of stock.

---

## Production Build

```bash
npm run build
npm run preview
```

The static production bundle is emitted to `dist/`.

---

## Deploying to a New Vercel Project

> **Important:** Deploy this as a **brand-new, separate Vercel project**. Do not link it to or overwrite any existing `midnight-monk.vercel.app` deployment.

1. Push this repository (`midnight-monk-static`) to a new GitHub repository.
2. In the Vercel dashboard, click **Add New... → Project** and import `midnight-monk-static`.
3. Keep the framework preset as **Vite**:
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. `vercel.json` is already configured with SPA fallback rewrites so direct visits to `/menu`, `/about`, `/contact`, and `/checkout` resolve cleanly.
5. Deploy!
