# <img src="public/Hsa.png" width="40" align="center" /> HSA — Handsya Management System

A full-stack **desktop application** built with **Electron**, **Express.js**, and **MongoDB** for managing contractor operations, invoicing, and financial reporting. The application features bilingual support (English / Arabic), role-based access control, automated Excel report generation, and a custom software licensing system.

> Built as a production tool for [Handsya](https://github.com/Slizty/Hsa) — an engineering and general contracting company.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [License](#license)

---

## Features

### Contractor & Equipment Management
- Full CRUD operations for contractors and their equipment/resource catalogs
- Equipment types distinguished between **daily-rate equipment** and **unit-price resources**
- Automatic price normalization via Mongoose pre-save middleware

### Invoice System
- Create, edit, and delete invoices linked to contractors and work sites
- Automatic invoice numbering per contractor–site combination
- Line-item management with real-time total recalculation
- Invoice status tracking (`pending` → `paid` / `cancelled`)
- Paginated queries with search filtering and optimized database indexes

### Receipt & Financial Tracking
- Generate receipts that aggregate invoices over a custom date range
- Automatic contractor **dues computation** — tracks outstanding balances across invoices and payments
- Dues adjustment on payment, with rollback-safe update logic

### Excel Report Generation
- Automated **Excel (.xlsx) export** for both invoices and contractor reports using [ExcelJS](https://github.com/exceljs/exceljs)
- Arabic-formatted invoice sheets with company branding, merged cells, signature blocks, and formula-based deduction calculations
- Contractor obligations report with styled headers, alternating row colors, and print-ready A4 page setup
- Arabic-Indic numeral conversion for localized number formatting

### Authentication & Authorization
- JWT-based authentication with HTTP-only cookie transport
- Password hashing with **bcrypt** (salt rounds: 12)
- Role-based access control (`mo` — manager / `user` — standard)
- Route protection middleware for both API endpoints and server-rendered views
- Automatic admin account provisioning on first launch (credentials via environment variables)

### Bilingual Interface
- Full English and Arabic language support
- Right-to-left (RTL) layout handling for Arabic content
- Arabic-Indic numeral rendering in reports and views

### Desktop Integration
- Packaged as a native desktop app via **Electron**
- User-agent gating — restricts access to the Electron client only
- NSIS installer for Windows (x64) with configurable install directory

### Software Licensing
- Custom license validation system using **AES-256-CBC** encryption
- Validates encrypted license keys at startup in production builds
- Development mode bypass for local testing

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│                   Electron (main.js)                 │
│         BrowserWindow  ←→  localhost:9000             │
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

The application uses a **hybrid rendering** approach:
- **Server-side rendering** with Pug templates for page layouts
- **Client-side AJAX** for dynamic CRUD operations without full page reloads
- **RESTful API** layer that supports both view-rendered and JSON responses

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Desktop Shell** | Electron 36 |
| **Backend** | Express.js 5, Node.js |
| **Database** | MongoDB Atlas (Mongoose 8 ODM) |
| **View Engine** | Pug 3 (server-side rendering) |
| **Authentication** | JSON Web Tokens, bcryptjs |
| **Reports** | ExcelJS (Excel generation) |
| **Build** | electron-builder (NSIS installer) |

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **MongoDB** instance (local or [MongoDB Atlas](https://www.mongodb.com/atlas))

### Installation

```bash
# Clone the repository
git clone https://github.com/Slizty/Hsa.git
cd Hsa

# Install dependencies
npm install
```

### Configuration

Create a `config.env` file in the project root:

```env
JWT_SECRET=your-jwt-secret-here
JWT_EXPIRES=3h
JWT_COOKIE_EXPIRES_IN=3
DATABASE_URL=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your-secure-password
```

### Run

```bash
# Development (Electron desktop app)
npm run dev

# Server only (without Electron shell)
npm start

# Build installer (Windows x64)
npm run build
```

---

## Project Structure

```
Hsa/
├── main.js                  # Electron entry — window creation & server bootstrap
├── server.js                # Express server setup & MongoDB connection
├── app.js                   # Express app configuration, middleware & routing
├── config.env               # Environment variables (git-ignored)
│
├── models/
│   ├── contractorModel.js   # Contractor schema with equipment sub-documents
│   ├── invoiceModel.js      # Invoice schema with line items & auto-numbering
│   ├── receiptModel.js      # Receipt schema with date-range invoice aggregation
│   ├── locationModel.js     # Work site / location schema
│   └── userModel.js         # User schema with bcrypt password hashing
│
├── controllers/
│   ├── authController.js    # JWT auth, login/signup, license validation
│   ├── contractorController.js
│   ├── invoiceController.js # Invoice CRUD + Excel generation
│   ├── receiptController.js # Receipt CRUD + Excel report generation
│   ├── locationController.js
│   ├── userController.js
│   ├── viewsController.js   # Server-side rendered page controllers
│   ├── errorHandler.js      # Global error handling middleware
│   └── factory.js           # Generic CRUD handler factory
│
├── Routes/
│   ├── contractorRoutes.js
│   ├── invoiceRoutes.js
│   ├── receiptRoutes.js
│   ├── locationRoutes.js
│   ├── userRoutes.js
│   └── viewRoutes.js
│
├── views/                   # Pug templates (SSR)
│   ├── layout.pug
│   ├── login.pug
│   ├── contractor.pug
│   ├── invoice.pug
│   ├── receipt.pug
│   └── user.pug
│
├── public/                  # Static assets (CSS, JS, images)
│   ├── css/
│   ├── js/
│   └── Hsa.png
│
└── utils/
    ├── appError.js          # Custom AppError class
    ├── catchAsync.js        # Async error wrapper
    └── createAdmin.js       # Default admin provisioning
```

---

## Environment Variables

| Variable | Description |
|---|---|
| `JWT_SECRET` | Secret key for signing JSON Web Tokens |
| `JWT_EXPIRES` | Token expiration duration (e.g., `3h`) |
| `JWT_COOKIE_EXPIRES_IN` | Cookie expiration in days |
| `DATABASE_URL` | MongoDB connection string |
| `ADMIN_USERNAME` | Default admin username (created on first launch) |
| `ADMIN_PASSWORD` | Default admin password |

---

## License

ISC © [Slizty](https://github.com/Slizty)
