# <img src="public/Hsa.png" width="40" align="center" /> HSA — Handsya Management System

A full-stack **Electron desktop application** for managing contractor operations, invoicing, and financial reporting — built for [Handsya](https://github.com/Slizty/Hsa), an engineering and general contracting company. The system supports **bilingual interfaces** (English & Arabic) and is deployed as a native Windows installer.

---

## Features

### 📋 Contractor & Equipment Management
- Full CRUD for contractors with embedded equipment and resource catalogs
- Equipment types distinguished between **daily-rate equipment** and **unit-price resources**, with automatic price normalization via Mongoose middleware

### 🧾 Invoice System
- Line-item invoicing linked to contractors and work sites
- Auto-incrementing invoice numbers scoped per contractor–site pair
- Real-time total recalculation on item changes
- Status lifecycle tracking: `pending` → `paid` / `cancelled`
- Paginated queries with full-text search and compound database indexing

### 💰 Receipt & Financial Tracking
- Receipt generation that aggregates invoices over custom date ranges
- Automatic **contractor dues computation** — tracks outstanding balances across all invoices and payments
- Dues adjustment with rollback-safe update logic on payment modifications

### 📊 Automated Excel Reporting
- **Invoice export** — branded Arabic-formatted Excel sheets with company logo, merged header cells, signature blocks, and Excel formula-based deduction calculations
- **Contractor obligations report** — styled summary with alternating row colors, totals, and print-ready A4 page setup
- Arabic-Indic numeral conversion (`0–9` → `٠–٩`) for localized formatting

### 🔐 Authentication & Security
- **JWT-based authentication** with HTTP-only cookie transport
- Password hashing with **bcrypt** (12 salt rounds)
- Role-based access control (`manager` / `standard user`)
- Route protection middleware for both REST API and server-rendered views
- Custom **Ed25519-signed license validation** system for production builds

### 🌍 Bilingual Interface
- Full English and Arabic language support
- Right-to-left (RTL) layout handling
- Localized number formatting throughout reports and views

### 🖥️ Desktop Integration
- Native Windows app via **Electron** with auto-hidden menu bar
- User-agent gating restricts access to the Electron client only
- **NSIS installer** for Windows (x64) with configurable install directory

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│                   Electron (main.js)                 │
│          BrowserWindow  ←→  localhost:9000            │
├──────────────────────────────────────────────────────┤
│                   Express.js (app.js)                │
│  ┌────────┐  ┌────────────┐  ┌─────────────────┐    │
│  │ Routes │→ │ Controllers│→ │ Mongoose Models  │    │
│  └────────┘  └────────────┘  └────────┬────────┘    │
│                                       │              │
│  ┌──────────────┐  ┌──────────────┐   │              │
│  │  Pug Views   │  │ Static Files │   │              │
│  │ (SSR + AJAX) │  │  (CSS / JS)  │   │              │
│  └──────────────┘  └──────────────┘   │              │
├───────────────────────────────────────┼──────────────┤
│                              MongoDB Atlas           │
└──────────────────────────────────────────────────────┘
```

**Hybrid rendering approach:**
- **Server-side rendering** with Pug templates for page structure
- **Client-side AJAX** for dynamic CRUD operations without full page reloads
- **RESTful API** layer serving both rendered views and JSON responses

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Desktop Shell** | Electron |
| **Backend** | Express.js, Node.js |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **View Engine** | Pug (server-side rendering) |
| **Authentication** | JSON Web Tokens, bcryptjs |
| **Reports** | ExcelJS |
| **Build & Packaging** | electron-builder (NSIS) |

---

## License

ISC © [Slizty](https://github.com/Slizty)
