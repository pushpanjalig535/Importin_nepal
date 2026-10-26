# Import in Nepal — Enterprise Web Application 🇳🇵

> Production-ready, secure, and mobile-friendly cross-border procurement and fulfillment platform connecting Nepalese consumers with top Indian e-commerce marketplaces (Amazon India, Flipkart, Meesho, Myntra, Ajio, Nykaa).

---

## 🌟 Key Features

1. **Smart Product-Link Importer**:
   - Automated metadata extraction (OpenGraph, Schema.org JSON-LD microdata, price in INR, product image).
   - Interactive **Manual Entry Fallback Modal** for platforms deploying anti-bot/CAPTCHA shields, guaranteeing zero order drop-off.
2. **Dynamic Math & Pricing Engine**:
   - Configurable INR-to-NPR operational exchange rate with live official peg display.
   - Tiered customs duty and service charge percentages based on Indian price ranges.
   - Cross-border freight and weight-based domestic delivery calculations (Kathmandu Valley vs Outside Valley).
   - Minimum order threshold enforcement and prohibited items filter (drones, vape, gold, etc.).
3. **Anti-Fraud Payment Verification Gate**:
   - Strictly enforces the security rule: **Never treat an uploaded screenshot as proof of payment**.
   - Admin verification screen requires staff to confirm receipt in their actual bank / eSewa statement before approving.
   - Recalculates remaining Cash on Delivery (COD) balance upon payment approval.
4. **Customer Portal & Live Tracking**:
   - User registration, login, profile, and multi-address management across Nepal's 7 Provinces.
   - Multi-item shopping cart with persistent Zustand state.
   - Visual timeline tracking with timestamped courier updates, Indian merchant IDs, and Nepal courier links (Nepal Can Move, Pathao, etc.).
5. **Admin Operations Command Center**:
   - Role-Based Access Control (`SUPER_ADMIN`, `ADMIN`, `SUPPORT`, `CUSTOMER`).
   - Payment proof review workbench with 1-click approve/reject and customer notification.
   - Order fulfillment manager (update stages, assign courier tracking codes).
   - Dynamic business settings editor (exchange rate, price range tiers, weight delivery rates, eSewa QR, and bank accounts).
6. **Financial Reporting & 1:1 Excel Tracker**:
   - One-click `.xlsx` workbook generation adhering 1:1 to the Import in Nepal internal order-tracker spreadsheet with automated formulas and status highlights.
7. **Customer Support Virtual Assistant**:
   - 24/7 chatbot with instant answers to FAQs (exchange rates, shipping durations, customs, payment instructions).
   - Authenticated order lookup (e.g., *"Where is my order ION-2026-00101?"*).

---

## 🛠️ Technology Stack

- **Framework**: Next.js 14+ (App Router, Server Actions, API Route Handlers)
- **Language**: TypeScript
- **Styling**: Tailwind CSS, Lucide Icons, Shadcn-style responsive UI
- **Database & ORM**: Prisma ORM with SQLite (Development) / PostgreSQL (Production ready)
- **Authentication**: Supabase Auth email OTP with secure HTTP-only session cookies; Prisma user IDs remain the application relationship keys
- **Spreadsheet Generation**: ExcelJS
- **Scraper**: Cheerio & OpenGraph parser
- **Testing**: Node.js built-in test runner (`node:test`, `node:assert`)

---

## 🚀 Getting Started (Simple Step-by-Step)

### Prerequisites
- Node.js v18+ (tested on Node.js v24 LTS)
- npm v9+

### 1. Clone or Open the Project
```bash
cd C:\Users\dell\.gemini\antigravity\scratch\import-in-nepal
```

### 2. Environment Configuration
Create or inspect `.env`:
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="import_in_nepal_super_secret_jwt_key_2026_secured"
NEXT_PUBLIC_APP_NAME="Import in Nepal"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-key"
SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-key"
NODE_ENV="development"
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Initialize Database & Seed Demo Data
```bash
# Push Prisma schema to SQLite
npx prisma db push

# Seed initial admin, demo customer, platforms, price tiers, and sample orders
node prisma/seed.js
```

### 5. Run the Automated Tests
```bash
npm test
```
All unit tests for the pricing engine, customs calculation, advance/COD split, and platform detection should pass.

### 6. Run the Application
- **Development Mode**:
  ```bash
  npm run dev
  ```
- **Production Mode**:
  ```bash
  npm run build
  npm start
  ```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🛡️ Security & Anti-Fraud Workflow

1. When a customer checks out, the order is initialized in `PENDING_PAYMENT_PROOF`.
2. The customer uploads an eSewa or Bank transaction reference number and receipt screenshot.
3. The order transitions to `PAYMENT_UNDER_VERIFICATION`. **No goods are purchased in India at this stage.**
4. Staff visits the **Admin Portal $\rightarrow$ Payment Proof Verification Gate**.
5. Staff checks their actual bank / eSewa statement to verify receipt of funds.
6. Upon clicking **Confirm & Approve**, the order transitions to `PAYMENT_VERIFIED`, the remaining COD balance is updated, and an audit log is stored.

---

## 🚢 Production Deployment Guide

### Option 1: Vercel + Managed PostgreSQL (Recommended)
1. Push this repository to GitHub.
2. In `prisma/schema.prisma`, update the datasource:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Set your production `DATABASE_URL` (Supabase, Neon, AWS RDS, or Render).
4. Connect the repository to Vercel and set `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_APP_URL`. Configure the Supabase Email OTP template to use `{{ .Token }}` and configure production SMTP before enabling customer login.
5. Run `npx prisma db push && node prisma/seed.js` to seed your production database.

### Option 2: Linux VPS / Docker (DigitalOcean, Linode, AWS EC2)
1. Install Node.js, PM2, and Nginx/Caddy.
2. Clone repository and run:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run build
   pm2 start npm --name "import-in-nepal" -- start
   ```
3. Setup an SSL certificate via Let's Encrypt / Certbot for your custom domain `importinnepal.com`.

---

## 📄 License
Proprietary software developed for **Import in Nepal Pvt. Ltd.** All rights reserved.
