# SRIMAAN SOLAR SOLUTIONS — PRE-INTEGRATION TECHNICAL DISCOVERY AUDIT (`AI_OCR_PRE_INTEGRATION_AUDIT.md`)

**Prepared For:** System Architect / Integration Engineering  
**Target Feature:** AI-Powered Document Scanning & Automatic Quotation Form-Filling  
**Inspection Scope:** Complete static and runtime verification of repository `/Users/a.s.naidu/Desktop/ss bank quota` (`HEAD` at commit `41e7761`, 2026-12-02)  
**Discovery Mode:** Read-only inspection. No source files, dependencies, configurations, or UI components were altered.

---

## SECTION 1 — Existing Application Architecture

### 1. Actual Technology Stack & Dependency Versions
Verified from `package.json:1-27`:

| Layer | Package / Tool | Version Spec (`package.json`) | Role |
| :--- | :--- | :--- | :--- |
| **UI Runtime** | `react` | `^19.3.1` | Core React UI component engine |
| **DOM Renderer** | `react-dom` | `^19.3.1` | Client-side DOM mounting (`createRoot`) |
| **Cloud Backend SDK** | `firebase` | `^13.4.0` | Cloud Firestore client SDK (`firebase/app`, `firebase/firestore`) |
| **Icons** | `lucide-react` | `^1.73.0` | Vector UI & document icons |
| **Bundler / Dev Server** | `vite` | `^8.3.8` | ESM dev server & production bundler (Rolldown/Vite 8) |
| **React Compiler/Plugin** | `@vitejs/plugin-react` | `^6.3.0` | JSX transform & Fast Refresh |
| **Styling** | `tailwindcss` | `^3.4.19` | Utility-first styling & custom design tokens |
| **CSS Post-Processing** | `postcss`, `autoprefixer` | `^8.5.33`, `^10.6.2` | CSS transformation pipeline |
| **Python Utility (Offline Script)** | `openpyxl` (external Python 3) | Not in `package.json` | Used only by standalone helper `scripts/generate-discom-report.py` |

No backend server framework (Express, Fastify, Next.js API routes, Firebase Cloud Functions), routing library (`react-router-dom`), state management library (Redux, Zustand), validation library (Zod, Yup), or OCR SDK is currently installed.

---

### 2. Complete Relevant Project Directory Structure
Verified via repository filesystem inspection (excluding `node_modules/`, `.git/`, and `dist/` build artifacts):

```text
/Users/a.s.naidu/Desktop/ss bank quota/
├── index.html                              # Vite SPA root HTML shell (loads Inter & Tinos fonts)
├── package.json                            # Dependencies & npm scripts (dev, build, preview)
├── vite.config.js                          # Vite config (base: './', port: 5173, host: true)
├── tailwind.config.js                      # Custom brand/navy/sky/eco/solar color palette & fontFamily
├── postcss.config.js                       # PostCSS Tailwind + Autoprefixer config
├── firebase.json                           # Firebase Hosting (public: "dist") & Firestore pointers
├── firestore.rules                         # Open Firestore rules (allow read, write: if true)
├── firestore.indexes.json                  # Firestore composite indexes config
├── .firebaserc                             # Default Firebase project alias: "srimaanquotationgen"
├── DISCOM_REPORT.xlsx                      # Source 3-sheet DISCOM Excel workbook
├── RECEIPT_3KW.xlsx                        # Reference Excel template for Advance Receipt layout
├── PROJECT_DOCUMENTATION.md                # Legacy architecture documentation (partially stale)
├── README.md                               # Project documentation (partially stale)
├── public/
│   ├── DISCOM_REPORT.xlsx                  # Served statically for download in DiscomReportView.jsx
│   ├── favicon.ico / favicon.svg / logo.png
│   └── assets/                             # Static JPEG/PNG/SVG/AVIF/WEBP images served at /assets/...
│       ├── brands/                         # Panel/Inverter/Cable brand logos
│       ├── emblems/                        # MNRE, PM Surya Ghar, BIS, ISO, Make in India
│       ├── generated/                      # Banner, structure, grid diagram JPGs
│       ├── hardware/                       # Hardware showcase JPGs and SVGs
│       ├── portfolio/                      # 4 completed installation photos
│       └── qr/                             # 4 QR portal JPEGs
├── scripts/
│   ├── run-audits.js                       # 201-assertion Node verification script
│   ├── audit-e2e.js                        # 12-section E2E calculation & compliance verification script
│   ├── bundle-standalone.js                # Post-build script inlining CSS/JS into single HTML file
│   └── generate-discom-report.py           # Python script generating DISCOM_REPORT.xlsx
├── src/
│   ├── main.jsx                            # ReactDOM.createRoot mount point
│   ├── App.jsx                             # Root ErrorBoundary, AppContent state store & view router
│   ├── index.css                           # Tailwind directives, screen A4 styling & @media print rules
│   ├── assets/
│   │   └── assetsData.js                   # Base64 data URIs embedded directly in JS bundle
│   ├── data/
│   │   └── defaultData.js                  # Presets, BOM generator, terms, company/bank/quote defaults
│   ├── services/
│   │   └── firebase.js                     # Firebase initialization & Cloud Firestore CRUD/listeners
│   ├── utils/
│   │   ├── calculations.js                 # Master ref/USC helpers, subsidy, energy, GST 70:30, INR words
│   │   ├── formatters.js                   # Intl INR/date formatters & unused quotation number helper
│   │   ├── brandLogos.js                   # Brand logo/emblem path resolvers
│   │   └── quotationAdapter.js             # Transforms master quote state -> 5-page Customer schema
│   └── components/
│       ├── Navbar.jsx                      # Top bar: logo, Firestore sync badge, Dashboard/+New/Settings
│       ├── DashboardView.jsx               # Active dashboard: KPI cards, search/filter, quote table
│       ├── QuotationFormView.jsx           # Active 4-tab quotation editor + right live metrics sidebar
│       ├── ProposalPreviewModal.jsx        # Multi-document preview, zoom, WhatsApp copy, PDF print
│       ├── SettingsModal.jsx               # 8-tab master configuration & Firebase Cloud sync modal
│       ├── AdvanceReceiptView.jsx          # 1-Page Advance Payment Receipt (+ inline/modal edit)
│       ├── GstInvoiceView.jsx              # 1-Page GST Tax Invoice (+ inline edit)
│       ├── DiscomReportView.jsx            # 3-Page DISCOM Report (+ inline edit & .xlsx download)
│       ├── PageHeader.jsx                  # Exports PageHeader & PageFooter for 7-page Bank PDF
│       ├── Page1.jsx ... Page7.jsx         # 7-Page Official Bank Proposal pages
│       ├── common/
│       │   └── Watermark.jsx               # SVG watermark overlay for Customer Proposal sheets
│       ├── customerPages/                  # 5-Page Customer Proposal pages + header/footer
│       │   ├── CustomerPageHeader.jsx
│       │   ├── CustomerPageFooter.jsx
│       │   ├── CustomerPage1Cover.jsx
│       │   ├── CustomerPage2SystemSpec.jsx
│       │   ├── CustomerPage3Financials.jsx
│       │   ├── CustomerPage4Portfolio.jsx
│       │   └── CustomerPage5CompanyProfile.jsx
│       ├── Dashboard.jsx                   # LEGACY / UNUSED component (never imported)
│       ├── QuotationViewer.jsx             # LEGACY / UNUSED component (never imported)
│       └── CustomerQuotationViewer.jsx     # UNUSED wrapper component (never imported)
└── quotation generator 2 2/                # ARCHIVED unrelated/earlier prototype directory (inactive)
```

---

### 3. Application Entry Point
1. `index.html:15-16` mounts `<div id="root"></div>` and loads `/src/main.jsx` as an ES module.
2. `src/main.jsx:6-10` renders `<React.StrictMode><App /></React.StrictMode>`.
3. `src/App.jsx:501-507` exports `App`, which wraps `<AppContent />` inside a class-based `<ErrorBoundary>` (`src/App.jsx:27-64`).

---

### 4. Component Hierarchy

```text
App (src/App.jsx)
└── ErrorBoundary
    └── AppContent
        ├── Navbar (hidden when currentView === 'preview')
        ├── <main>
        │   ├── [currentView === 'dashboard']
        │   │   └── DashboardView
        │   ├── [currentView === 'form']
        │   │   └── QuotationFormView
        │   └── [currentView === 'preview']
        │       └── ProposalPreviewModal
        │           ├── [formatMode === 'bank']     -> Page1 .. Page7 (each renders PageHeader & PageFooter)
        │           ├── [formatMode === 'customer'] -> CustomerPage1Cover .. CustomerPage5CompanyProfile
        │           ├── [formatMode === 'receipt']  -> AdvanceReceiptView
        │           ├── [formatMode === 'invoice']  -> GstInvoiceView
        │           └── [formatMode === 'discom']   -> DiscomReportView
        └── SettingsModal (overlay modal controlled by isSettingsOpen)
```

Note: `Dashboard.jsx`, `QuotationViewer.jsx`, and `CustomerQuotationViewer.jsx` exist in `src/components/` and pass `scripts/run-audits.js` JSX checks, but **none of them are imported or rendered** anywhere in `App.jsx`.

---

### 5. Navigation and Routing Mechanism
- **Pure React State Routing (`src/App.jsx:68-69`)**:
  - `currentView`: `'dashboard' | 'form' | 'preview'`
  - `previewFormat`: `'bank' | 'customer' | 'receipt' | 'invoice' | 'discom'`
- There is **no URL routing** (`window.history`, hash routing, or `react-router-dom`). Reloading the page always returns to `'dashboard'`.
- Clicking `+ New Quotation` in `Navbar` (`view === 'create'`) triggers `handleStartNewQuotation()` (`src/App.jsx:434-435`), which constructs a fresh quotation object, assigns `setActiveQuotation(newQuote)`, and switches `setCurrentView('form')`.
- `firebase.json:13-18` contains a standard SPA fallback rewrite (`** -> /index.html`), though the app never alters URL paths.

---

### 6. State Management Architecture
- **Root State Store (`AppContent` in `src/App.jsx:66-135`)**:
  - `quotations`: Array of master quotation objects (initialized from `localStorage` key `srimaan_solar_proposals_db` or `INITIAL_SAVED_QUOTATIONS`).
  - `activeQuotation`: Currently selected quotation object passed to `QuotationFormView` or `ProposalPreviewModal`.
  - `companySettings`, `bankSettings`, `bank2Settings`: Master business settings hydrated from `localStorage` and Cloud Firestore.
  - `cloudStatus` (`'connecting' | 'connected' | 'offline'`), `lastSyncedAt`, `isCloudSyncing`: Cloud sync telemetry.
- **Form Editor Local Copy (`QuotationFormView.jsx:21-35`)**:
  - `formData`: Initialized once on mount via `useState(() => ({ ...quotation, bank: ..., bank2: ... }))`.
  - `activeTab`: `'client' | 'system' | 'pricing' | 'milestones'`.
- **Preview & Sub-Document Local States**:
  - `ProposalPreviewModal.jsx:31-40`: Maintains `currentQuotation` state synchronized with incoming `quotation` prop via `useEffect`.
  - `AdvanceReceiptView.jsx:58-73`, `GstInvoiceView.jsx:58-76`, and `DiscomReportView.jsx:107-112`: Each maintains its own local editable state (`receiptData`, `invoiceData`, `discomData`) and propagates field changes upward via `onUpdateReceipt`, `onUpdateInvoice`, and `onUpdateDiscom`.

---

### 7. Data Flow Between Components
1. **Dashboard -> Form**: `DashboardView` calls `onEditQuotation(quote)` or `onNewQuotation()` -> `AppContent` sets `activeQuotation` and `currentView = 'form'`.
2. **Form -> Master Store**: User edits `formData` inside `QuotationFormView`. Changes remain **local to `QuotationFormView`** until the user clicks:
   - `Save & View` (`handleSaveAndGenerate` -> calls `onSave(formData)` -> updates `quotations`, `activeQuotation`, `localStorage`, and Firestore -> opens `'preview'`).
   - Direct preview buttons (`Bank (7P)`, `Customer (5P)`, `Receipt (1P)`, `Invoice (1P)`, `DISCOM (3P)`) -> call `onLivePreview(formData, format)` (`src/App.jsx:465-469`), which updates `activeQuotation` and opens `'preview'` **without persisting to `quotations`, `localStorage`, or Firestore**.
3. **Preview -> Sub-Documents**:
   - Bank Proposal receives transformed `bankQuotation` (`ProposalPreviewModal.jsx:105-127`).
   - Customer Proposal receives `{ quotation: customerQuotation, settings: customerSettings }` from `convertToCustomerFormat(quotation)` (`ProposalPreviewModal.jsx:98`).
   - Receipt / GST Invoice / DISCOM receive `currentQuotation` and push edits back up via `onUpdateQuotation(updated)` -> `handleUpdateActiveQuotation(updated)` (`src/App.jsx:411-425`), which saves immediately to `activeQuotation`, `quotations`, `localStorage`, and Cloud Firestore.

---

### 8. Persistence Mechanism
- **Dual Layer**:
  1. **Browser `localStorage`** (always active, synchronous): Stores quotation array under `srimaan_solar_proposals_db` via `useEffect` on `quotations` (`src/App.jsx:138-144`) and settings under 5 separate settings keys.
  2. **Firebase Cloud Firestore** (`src/services/firebase.js`):
     - `subscribeQuotations` (`src/services/firebase.js:43-71`) attaches a real-time `onSnapshot` listener to collection `'quotations'` on app mount (`src/App.jsx:149-166`).
     - `subscribeSettings` (`src/services/firebase.js:128-148`) listens to document `'settings/master'`.
     - If Firestore collection `'quotations'` is empty on initial mount, `seedInitialQuotationsIfEmpty(quotations)` (`src/App.jsx:156`, `src/services/firebase.js:153-173`) writes the local quotations to Firestore in a `writeBatch`.
     - Saves/updates use `setDoc(doc(db, 'quotations', String(quotation.id)), sanitized, { merge: true })`.

---

### 9. Existing Backend, API, or Network Integrations
- **No custom backend server** (no REST endpoints, no Node/Express server, no Firebase Functions, no Cloud Run).
- **Network calls in production**:
  1. Google Cloud Firestore (`srimaanquotationgen` project) over Firebase JS SDK (`src/services/firebase.js`).
  2. Google Fonts CDN (`https://fonts.googleapis.com/...`) loaded in `index.html:10-12`.
- **No existing OCR, AI, or Cloud Storage upload integration** (`storageBucket` is configured in `firebaseConfig`, but `firebase/storage` is neither imported nor used).

---

### 10. Build and Deployment Architecture
- **Build Command (`package.json:8`)**: `vite build && node scripts/bundle-standalone.js`
- **Vite Config (`vite.config.js:1-11`)**: Uses relative asset base `base: './'`, dev server on port `5173` (`host: true`).
- **Deployment Targets**:
  - **Vercel**: Active production deployment referenced in user workflow (`ssquotabankgen.vercel.app`, linked to GitHub `raambow-co/ssquotabankgen.git`). Builds using `npm run build` / `dist/`.
  - **Firebase Hosting (`firebase.json:6-19`)**: Configured with `public: "dist"` and rewrite rule `** -> /index.html`.
- **Verified Build Characteristics**: Running `vite build` produces a ~5.9 MB unsplit main JS chunk (`dist/assets/index-*.js`) because `src/assets/assetsData.js` embeds large Base64 images directly in JS.

---

### 11. Standalone HTML Bundling Mechanism
- `scripts/bundle-standalone.js:1-31` reads `dist/index.html`, extracts the built CSS file (`<link rel="stylesheet" href="./assets/...">`) and JS bundle (`<script type="module" src="./assets/..."></script>`), and injects their raw contents inline into `<style>...</style>` and `<script type="module">...</script>` tags, writing `dist/Srimaan_Solar_Quotation_Generator.html`.
- **CRITICAL LIMITATION DISCOVERED**: Only Base64 images imported via `src/assets/assetsData.js` (used in `Navbar`, `PageHeader`, `Page1`, `Page2`, `Page4`) are embedded inside the single HTML file. Static images referenced via absolute root paths `/assets/...` (used across `CustomerPage1..5`, `AdvanceReceiptView`, `GstInvoiceView`, `SettingsModal`, `brandLogos.js`) and `/DISCOM_REPORT.xlsx` (`DiscomReportView.jsx:239`) reside in `public/` and **fail to load when `dist/Srimaan_Solar_Quotation_Generator.html` is opened standalone via `file://`**.

---

### 12. Existing Environment Variable Configuration
- **No `.env`, `.env.local`, or `.env.production` files exist** in the workspace (`.env*` returned zero matches).
- **No `import.meta.env.*` or `process.env.*` variables** are read anywhere in `src/`.
- Firebase client configuration is **hardcoded** inside `src/services/firebase.js:16-24` (`projectId`, `appId`, `storageBucket`, `apiKey`, `authDomain`, `messagingSenderId`, `measurementId` — **all credential strings redacted in this report**).

---

### Documentation Discrepancies (`README.md` & `PROJECT_DOCUMENTATION.md` vs. Actual Implementation)

| Documentation Claim | Actual Verified Implementation | Source Reference |
| :--- | :--- | :--- |
| Claims "3 documents" (`PROJECT_DOCUMENTATION.md:62` Tri-Document) or describes 5 documents (`README.md:10`) | Actually generates **5 distinct documents**: Bank (7P), Customer (5P), Advance Receipt (1P), GST Invoice (1P), and DISCOM Package (3P) | `ProposalPreviewModal.jsx:305-406`, `526-602` |
| Claims `QuotationFormView.jsx` is a "Master 5-step interactive proposal editor" (`README.md:323`) | Actually has **4 tabs** (`client`, `system`, `pricing`, `milestones`) | `QuotationFormView.jsx:36, 548-595` |
| Claims `SettingsModal` has "7-tab master company & hardware settings" (`README.md:233-246, 328`) and is saved only in `localStorage` (`README.md:231`) | Actually has **8 tabs** (includes Tab 2: `Firebase Cloud DB`) and syncs to Cloud Firestore `settings/master` | `SettingsModal.jsx:606-615`, `App.jsx:367` |
| `README.md` / `PROJECT_DOCUMENTATION.md` omit Firebase Firestore integration completely | Active real-time Cloud Firestore (`srimaanquotationgen`) syncs all quotations & settings on startup and every mutation | `src/services/firebase.js`, `App.jsx:147-187` |
| `README.md:299` claims "167-assertion core system audit harness" (`PROJECT_DOCUMENTATION.md:171` says 161 Tests) | `scripts/run-audits.js` actually executes **201 assertions** (+ 12 sections in `scripts/audit-e2e.js`) | `scripts/run-audits.js` runtime output |
| `README.md:377` claims "The root directory includes `Srimaan_Solar_Quotation_Generator.html`" | Root directory does **not** contain this HTML file; it is written only to `dist/Srimaan_Solar_Quotation_Generator.html` | Root directory listing & `scripts/bundle-standalone.js:27` |
| `README.md:329-330` lists `PageHeader.jsx` and `PageFooter.jsx` as separate files | `PageFooter` is a named export inside `src/components/PageHeader.jsx:43` (no `PageFooter.jsx` exists) | `src/components/PageHeader.jsx:4, 43` |
| `README.md` omits `Dashboard.jsx`, `QuotationViewer.jsx`, `CustomerQuotationViewer.jsx`, `Watermark.jsx`, and `quotation generator 2 2/` | Unreferenced legacy/wrapper files still exist in `src/components/` alongside inactive archive `quotation generator 2 2/` | Filesystem audit & `grep` on `src/` |
| `README.md:25` lists Khammam branch for SBI; `defaultData.js:181-186` omits branch field | `DEFAULT_BANK2` only stores `accountName`, `accountNo`, `ifscCode`, `bankName` | `src/data/defaultData.js:181-186` |
| `README.md:242-246` & `CustomerPage4` mention "10-year inverter warranty" / "920+ plants" while Bank P7 says "7 Years Inverter" | Customer defaults (`quotationAdapter.js:250`) and `Page7.jsx:90` specify **7-Year** inverter warranty (`SettingsModal.jsx` has configurable warranty strings) | `quotationAdapter.js:250`, `Page7.jsx:90` |

---

## SECTION 2 — Master Quotation State Analysis

### Complete Actual Master Quotation Schema (Anonymized JSON Sample)

Verified from `src/data/defaultData.js:188-264`, `src/App.jsx:206-276`, `src/components/QuotationFormView.jsx`, `src/components/AdvanceReceiptView.jsx`, `src/components/GstInvoiceView.jsx`, `src/components/DiscomReportView.jsx`, and `src/services/firebase.js`:

```json
{
  "id": "quote-1764640000000",
  "sequenceNumber": 1,
  "masterRefNo": "SSS-2026-27-001",
  "refNo": "TSNPDCL-0000001",
  "date": "02-DEC-2026",
  "status": "Draft",
  "proposalTitle": "DETAILED TECHNO OFFER FOR THE SUPPLY OF 3KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM",
  "updatedAt": "2026-12-02T03:00:00.000Z",

  "customer": {
    "salutation": "Mr.",
    "name": "Sample Customer Name",
    "company": "Residential Project",
    "addressLine1": "Plot 12, Sample Colony, Main Road",
    "district": "Nizamabad",
    "state": "TELANGANA",
    "pinCode": "503001",
    "phone": "9000000000",
    "email": "customer@example.com",
    "consumerNo": "TSNPDCL-0000001",
    "connectedLoad": "0",
    "phase": "Single Phase (1-Phase 230V)",
    "rooftopType": "RCC Flat Concrete Terrace",
    "category": "Domestic Category"
  },

  "company": {
    "name": "M/s. SRIMAAN SOLAR SOLUTIONS",
    "tagline": "GET YOUR OWN POWER STATION ON YOUR ROOFTOP",
    "registeredOffice": "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
    "addressLine1": "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
    "phone1": "9347416140",
    "phone2": "9912416140",
    "email": "srimaansolarsolutions@gmail.com",
    "gstNo": "36ADPPT2441N1ZW",
    "panNo": "ADPPT2441N",
    "vendorRegNo": "TSRE250511",
    "officeAddress": "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
    "branches": "Hyderabad HQ | Khammam | Suryapet | Warangal"
  },

  "bank": {
    "accountName": "SRIMAAN SOLAR SOLUTIONS",
    "accountNo": "50200095253784",
    "ifscCode": "HDFC0001631",
    "bankName": "HDFC BANK"
  },

  "bank2": {
    "accountName": "SRIMAAN SOLAR SOLUTIONS",
    "accountNo": "44813579950",
    "ifscCode": "SBIN0065049",
    "bankName": "STATE BANK OF INDIA"
  },

  "system": {
    "capacityKw": 3,
    "panelsCount": 5,
    "panelWattage": 600,
    "moduleBrand": "Waaree Energies",
    "phase": "Single Phase (1-Phase 230V)",
    "rooftopType": "RCC Flat Concrete Terrace",
    "inverterBrand": "3 KW inverter (Polycab Solar inverter)",
    "structureType": "GI Module 7FT/6FT Mounting structure Designed Wind Load Resistance: 180Kmph, Hotdip Legs And G.I Rafter/Periling (AS PER SITE REQUIRMENT…BASIC AND HEIGHT )",
    "energyPerDay": "12",
    "energyPerMonth": "360",
    "energyPerYear": "3600",
    "areaRequired": "240 TO 300 sq ft area free of shade",
    "areaSystemKw": "3kW"
  },

  "pricing": {
    "totalCost": 260000,
    "customerCost": 260000,
    "bankCost": 295000,
    "subsidyAmount": 78000,
    "afterSubsidyCost": 182000,
    "bankNetCost": 217000,
    "electricityTariff": 8,
    "annualSavings": 28800,
    "paybackYears": "6.3"
  },

  "receipt": {
    "receiptNo": "SSS-2026-27-001",
    "receiptDate": "02-DEC-2026",
    "customerName": "Sample Customer Name",
    "addressLine1": "Plot 12, Sample Colony, Main Road",
    "district": "Nizamabad",
    "state": "TELANGANA",
    "pinCode": "503001",
    "mobile": "9000000000",
    "email": "customer@example.com",
    "consumerNo": "TSNPDCL-0000001",
    "capacityKw": 3,
    "projectCost": 295000,
    "advanceAmount": 26000,
    "balanceAmount": 269000,
    "amountInWords": "TWENTY SIX THOUSAND ONLY",
    "paymentMode": "Bank Transfer / RTGS / NEFT / UPI",
    "txnReference": "",
    "reasonForPayment": "Start the work of Enhancement of contract load and Feasibility permission.",
    "receiverName": "T.RAVINDRA CHARY",
    "receiverPhone": "9347416140",
    "receivedOnBehalfOf": "Srimaan Solar Solutions"
  },

  "invoice": {
    "invoiceNo": "SSS-2026-27-001",
    "invoiceDate": "02-DEC-2026",
    "customerName": "Sample Customer Name",
    "addressLine1": "Plot 12, Sample Colony, Main Road",
    "district": "Nizamabad",
    "state": "TELANGANA",
    "pinCode": "503001",
    "mobile": "9000000000",
    "consumerNo": "TSNPDCL-0000001",
    "capacityKw": 3,
    "panelsCount": 5,
    "moduleBrand": "Waaree Energies",
    "inverterBrand": "3 KW inverter (Polycab Solar inverter)",
    "totalCost": 295000,
    "hsnGoods": "8504",
    "sacServices": "9954",
    "signatoryName": "T.RAVINDRA CHARY"
  },

  "discom": {
    "regNo": "",
    "regDate": "02-DEC-2026",
    "applicantName": "Sample Customer Name",
    "uscNo": "TSNPDCL-0000001",
    "category": "LT-I Domestic",
    "subCategory": "Individual Residential",
    "loadKw": "3 kW",
    "distributionSection": "Nizamabad Section",
    "poleNumber": "",
    "address": "Plot 12, Sample Colony, Main Road",
    "mobile": "9000000000",
    "email": "customer@example.com",
    "district": "Nizamabad",
    "state": "TELANGANA",
    "pinCode": "503001",
    "projectModel": "CAPEX",
    "commDate": "02-DEC-2026",
    "totalCost": 295000,
    "installationType": "ROOFTOP ONLY",
    "capacityRooftop": "3.00 kWp",
    "capacityGround": "0 kWp",
    "totalPlantCapacity": "3.00 kWp",
    "latitude": "",
    "longitude": "",
    "oldMeterMake": "",
    "oldMeterSerial": "",
    "oldMeterCapacity": "",
    "oldMeterMf": "",
    "oldMeterKwh": "",
    "oldMeterKvah": "",
    "oldMeterDate": "",
    "newMeterMake": "",
    "newMeterSerial": "",
    "newMeterCapacity": "",
    "newMeterConstant": "",
    "newMeterImportKwh": "",
    "newMeterImportKvah": "",
    "newMeterExportKwh": "",
    "newMeterExportKvah": "",
    "protectiveSystem": "YES",
    "moduleMake": "Waaree Energies",
    "moduleType": "Mono PERC / N-Type TOPCon Bi-facial",
    "moduleWattage": "600 Wp",
    "moduleCount": "5 Nos",
    "moduleCapacityTotal": "3.00 kWp",
    "moduleSerials": ["", "", "", "", "", "", "", ""],
    "inverterMake": "3 KW inverter (Polycab Solar inverter)",
    "inverterSerial": "",
    "inverterCapacity": "550 VDC",
    "inverterInputVolt": "",
    "inverterOutputVolt": "240 V",
    "antiIslanding": "YES",
    "ceigApproval": "N/A (Exempted - Capacity <= 75 kW)",
    "vendorName": "SRIMAAN SOLAR SOLUTIONS",
    "vendorDoorNo": "# 6-210,SRIRAM NAGAR,",
    "vendorStreet": "BEHIND AUTO NAGAR",
    "vendorCity": "WARANAGAL X ROAD ,KHAMMAM",
    "vendorMandal": "KHAMMAM RURAL",
    "vendorPin": "507003",
    "vendorPhone": "",
    "vendorMobile": "9347416140",
    "vendorEmail": "Ravindrachary1972@gmail.com",
    "signatoryName": "T. Ravindra Chary"
  },

  "bom": [
    { "id": 1, "sr": 1, "description": "Solar PV module: 600Wp TOPCon / Mono PERC DCR (Waaree Energies)", "qty": "1SET" }
  ],

  "terms": [
    { "term": "Validity of Offer", "detail": "Proposal is valid for 10 days from the date of quotation." }
  ]
}
```

---

### Complete Field-by-Field Master Quotation State Matrix

#### A. Root Metadata Fields
| Exact Field | Nested Path | Type | Default | Req/Opt | Source | Read By | Updated By | Documents | Validation | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `string` | `` `quote-${Date.now()}` `` | Req | Auto | `App`, `DashboardView`, `QuotationFormView`, sub-views | `App.handleStartNewQuotation`, `handleDuplicateQuotation` | Firestore doc ID | Unique string | Triggers `useEffect` resets in `Receipt`, `Invoice`, `Discom` |
| `sequenceNumber` | `sequenceNumber` | `number` | `quotations.length + 1` | Req | Auto | `calculations.extractSequenceNumber` | `App` create/duplicate | Indirect (`masterRefNo`) | Integer >= 1 | Drives `masterRefNo` |
| `masterRefNo` | `masterRefNo` | `string` | `SSS-YYYY-YY-NNN` | Req | Auto | `DashboardView`, `Page1`, `ProposalPreviewModal`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView` | `App` create/duplicate | Bank P1, Customer Header/Cover, Receipt No, Invoice No | `SSS-FY-NNN` | Derived from `sequenceNumber` & Indian FY |
| `refNo` | `refNo` | `string` | `` `TSNPDCL-${7 digits}` `` | Req | Auto / Manual | `DashboardView`, `QuotationFormView`, `ProposalPreviewModal`, `GstInvoiceView`, `AdvanceReceiptView`, `quotationAdapter` | `QuotationFormView.updateField` | Fallback ref & filename if `consumerNo` missing | Non-empty string | Bidirectional sync with `customer.consumerNo` in `QuotationFormView.updateField` |
| `date` | `date` | `string` | `DD-MMM-YYYY` | Req | Auto / Manual | `DashboardView`, `Page1`, `ProposalPreviewModal`, sub-views, `quotationAdapter` | `QuotationFormView.updateField(null, 'date', ...)` | Bank P1, Customer Header, Receipt/Invoice/DISCOM default dates | None | Triggers `useEffect` in `Receipt`, `Invoice`, `Discom` |
| `status` | `status` | `string` | `"Draft"` (new) / `"Approved"` | Req | Auto | `DashboardView` | `App` (no UI dropdown in active form!) | Dashboard badge only | `"Draft" \| "Approved" \| "Sent"` | None |
| `proposalTitle` | `proposalTitle` | `string` | `DETAILED TECHNO OFFER FOR THE SUPPLY OF 3KW...` | Req | Auto / Manual | `QuotationFormView` | `QuotationFormView.updateField`, `handleApplyPreset`, `handleCapacityChange` | Form input only (Bank `Page1.jsx:45` renders its own dynamic JSX heading using `{capacity}`) | Non-empty string | Auto-rewritten when `capacityKw` changes via handlers |
| `updatedAt` | `updatedAt` | `string` | ISO timestamp | Opt | Auto | `firebase.js` | `saveQuotationToCloud` | None | ISO-8601 | Set only on Firestore write |

#### B. Customer Information (`customer.*`)
| Exact Field | Nested Path | Type | Default | Req/Opt | Source | Read By | Updated By | Documents | Validation | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `salutation` | `customer.salutation` | `string` | `undefined` (UI shows `"Mr."`) | Opt | Manual | `Page1`, `CustomerPage1Cover`, `CustomerPage2SystemSpec`, `QuotationFormView` | `QuotationFormView.updateField('customer', 'salutation', v)` | Bank P1, Customer P1 & P2 | Option list (`Mr.`, `Ms.`, `Mrs.`, `Dr.`, `M/s.`) | Prepended to `customer.name` if not already prefixed |
| `name` | `customer.name` | `string` | `""` | Req (UI `*`) | Manual | `DashboardView`, `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`, `ProposalPreviewModal` | `QuotationFormView`, sub-view inline editors (local only!) | Bank P1, Customer P1/P2, Receipt, GST Invoice, DISCOM (all 3 sheets) | None enforced in code | Updates `DiscomReportView` `useEffect` |
| `company` | `customer.company` | `string` | `""` | Opt | Manual | `Page1` | `QuotationFormView.updateField` | Bank P1 (`Page1.jsx:69`). Note: `quotationAdapter.js:196` ignores `customer.company` and formats `fatherName`! | None | None |
| `phone` | `customer.phone` | `string` | `""` | Req (UI `*`) | Manual | `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`, `ProposalPreviewModal` | `QuotationFormView.updateField` | Bank P1, Customer P1/P2, Receipt, GST Invoice, DISCOM, WhatsApp | None enforced in code | Note: `quotationAdapter.js:197` also checks `customer.mobile` |
| `email` | `customer.email` | `string` | `""` | Opt | Manual | `quotationAdapter`, `AdvanceReceiptView`, `DiscomReportView`, `ProposalPreviewModal` | `QuotationFormView.updateField` | Customer P1/P2, Receipt, DISCOM Part B | HTML `<input type="email">` (not blocked on Save) | None |
| `addressLine1` | `customer.addressLine1` | `string` | `""` | Req (UI `*`) | Manual | `DashboardView`, `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`, `ProposalPreviewModal` | `QuotationFormView.updateField` | Bank P1, Customer P1/P2 (via `adapter.location`), Receipt, GST Invoice, DISCOM | None | `quotationAdapter.js:154` reads `customer.address` (bug: ignores `addressLine1`! See Section 5/6) |
| `consumerNo` | `customer.consumerNo` | `string` | `` `TSNPDCL-${7 digits}` `` | Req (UI `*`) | Auto / Manual | `calculations.extractUscNo`, `DashboardView`, `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`, `ProposalPreviewModal` | `QuotationFormView.updateField('customer', 'consumerNo', v)` | PDF/Excel export filenames (`po-<uscno>`, etc.), Bank P1, Customer P1/P2, Receipt UNC line, GST Invoice UNC strip, DISCOM Service No | None enforced | Synced 1:1 with `refNo` in `QuotationFormView`; drives `extractUscNo()` |
| `connectedLoad` | `customer.connectedLoad` | `string` | `"0"` | Opt | Manual | `QuotationFormView` ONLY | `QuotationFormView.updateField` | **Currently NOT consumed by any generated document** (neither Bank, Customer, Receipt, GST Invoice, nor DISCOM!) | None | Independent |
| `phase` | `customer.phase` | `string` | `"Single Phase (1-Phase 230V)"` | Opt | Manual | `QuotationFormView` | `QuotationFormView` (`onChange` updates **both** `customer.phase` and `system.phase`) | Customer P1 (`phase`), Customer P4 (via `system.phase`) | `"Single Phase (1-Phase 230V)" \| "Three Phase (3-Phase 415V)"` | Dual write to `system.phase` in UI |
| `rooftopType` | `customer.rooftopType` | `string` | `"RCC Flat Concrete Terrace"` | Opt | Manual | `QuotationFormView` | `QuotationFormView` (`onChange` updates **both** `customer.rooftopType` and `system.rooftopType`) | `quotationAdapter` checks `customer.roofType` (note naming mismatch!) | 4 options | Dual write to `system.rooftopType` in UI |
| `district` | `customer.district` | `string` | `"Nizamabad"` | Opt | Manual | `DashboardView`, `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView` | `QuotationFormView.updateField` | Bank P1, Customer Location, Receipt, GST Invoice, DISCOM | 33 TS + 15 AP districts | `DiscomReportView` computes `distributionSection: "${district} Section"` |
| `state` | `customer.state` | `string` | `"TELANGANA"` | Opt | Manual | `DashboardView`, `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView` | `QuotationFormView.updateField` | Bank P1, Customer Location, Receipt, GST Invoice, DISCOM | 7 states | None |
| `pinCode` | `customer.pinCode` | `string` | `""` | Opt | Manual | `Page1`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView` | `QuotationFormView.updateField` | Bank P1, Customer Location, Receipt, GST Invoice, DISCOM Part B | None | `quotationAdapter.js:157` reads `customer.pincode` (lowercase c!) |
| `category` | `customer.category` | `string` | `"Domestic Category"` | Opt | Manual | `Page5`, `Page6`, `QuotationFormView`, `quotationAdapter`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`, `CustomerPage3Financials` | `QuotationFormView.updateField('customer', 'category', v)` | Subsidy rows & notes across Bank P5/P6, Customer P3, GST Invoice footer, DISCOM (`LT-I Domestic` / `LT-II Commercial` / `LT-III Industrial`) | 3 options | Recomputes `pricing.subsidyAmount`, `afterSubsidyCost`, `bankNetCost`, `annualSavings`, `paybackYears` |

#### C. Company, Bank 1 & Bank 2 (`company.*`, `bank.*`, `bank2.*`)
| Nested Path | Type | Default | Source | Read By | Updated By | Documents |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `company.{name, tagline, registeredOffice, addressLine1, phone1, phone2, email, gstNo, panNo, vendorRegNo, officeAddress, branches}` | `object` | `DEFAULT_COMPANY` | Global settings snapshot (`AppContent`) | `Page1`, `PageFooter`, `quotationAdapter` | `SettingsModal` -> `handleSaveSettings` | Bank P1, Footers (Bank), Customer settings merge |
| `bank.{accountName, accountNo, ifscCode, bankName}` | `object` | `DEFAULT_BANK` (HDFC) | Global settings / Form | `Page6`, `QuotationFormView` | `SettingsModal`, `QuotationFormView` Tab 4 | Bank P6 (`HDFC Bank`) |
| `bank2.{accountName, accountNo, ifscCode, bankName}` | `object` | `DEFAULT_BANK2` (SBI) | Global settings / Form | `Page6`, `QuotationFormView` | `SettingsModal`, `QuotationFormView` Tab 4 | Bank P6 (`State Bank of India`) |

#### D. System & Hardware Specifications (`system.*`)
| Exact Field | Nested Path | Type | Default | Req/Opt | Source | Read By | Updated By | Documents | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `capacityKw` | `system.capacityKw` | `number \| string` | `3` | Req | Manual / Preset | Almost all views | `handleCapacityChange`, `handleApplyPreset` | All 5 docs | Recalculates `panelsCount`, `energy*`, `area*`, `subsidyAmount`, `afterSubsidyCost`, `bankNetCost`, `proposalTitle`, `bom` |
| `panelsCount` | `system.panelsCount` | `number \| string` | `5` | Opt | Auto / Manual | `DashboardView`, `QuotationFormView`, `quotationAdapter`, `GstInvoiceView`, `DiscomReportView` | `handlePanelsCountChange`, `handleCapacityChange`, `handleApplyPreset` | Customer P1/P2, GST Invoice, DISCOM Part B / Annex IV | Updates `bom[0].qty`; button can sync back to `capacityKw` |
| `panelWattage` | `system.panelWattage` | `number \| string` | `600` | Req (UI `*`) | Manual / Preset chip | `QuotationFormView`, `quotationAdapter`, `DiscomReportView` | `handlePanelWattageChange`, `handlePanelWattageBlur` | Customer P1/P2, DISCOM Annex IV, `bom[0].description` | Updates `bom[0].description`; used in `Sync Capacity` |
| `moduleBrand` | `system.moduleBrand` | `string` | `"Waaree Energies"` | Req (UI `*`) | Manual dropdown | `DashboardView`, `QuotationFormView`, `quotationAdapter`, `GstInvoiceView`, `DiscomReportView` | `handleModuleBrandChange` | Customer P1/P2, GST Invoice, DISCOM Annex IV, `bom[0].description` | Updates `bom[0].description` |
| `phase` | `system.phase` | `string` | `"Single Phase (1-Phase 230V)"` | Opt | Synced / Preset | `quotationAdapter` | `handleApplyPreset`, `QuotationFormView` customer phase dropdown | Customer P1 & P4 (`gridPhase`) | Mirror of `customer.phase` |
| `rooftopType` | `system.rooftopType` | `string` | `"RCC Flat Concrete Terrace"` | Opt | Synced | Not read by downstream docs! | `QuotationFormView` customer rooftop dropdown | None (`quotationAdapter` reads `customer.roofType`) | Mirror of `customer.rooftopType` |
| `inverterBrand` | `system.inverterBrand` | `string` | `"3 KW inverter (Polycab Solar inverter)"` | Opt | Manual dropdown | `DashboardView`, `QuotationFormView`, `quotationAdapter`, `GstInvoiceView`, `DiscomReportView` | `QuotationFormView` Tab 2 `<select>` | Customer P1/P2, GST Invoice, DISCOM Annex IV, `bom[4].description` | Updates `bom[4].description`; contains `{capacity}` template resolved at selection |
| `structureType` | `system.structureType` | `string` | `"GI Module 7FT/6FT..."` | Opt | Manual dropdown | `QuotationFormView`, `quotationAdapter` | `QuotationFormView` Tab 2 `<select>` | Customer P1/P2, `bom[1].description` | Updates `bom[1].description` |
| `energyPerDay` | `system.energyPerDay` | `string` | `"12"` | Auto | Auto | `Page4`, `Page6`, `QuotationFormView`, `quotationAdapter` | `handleCapacityChange`, `handleApplyPreset` | Bank P4, P6, Customer P1/P4 | `capacityKw * 4` |
| `energyPerMonth` | `system.energyPerMonth` | `string` | `"360"` | Auto | Auto | `Page4`, `QuotationFormView`, `quotationAdapter` | `handleCapacityChange`, `handleApplyPreset` | Bank P4, Customer P1/P4 | `energyPerDay * 30` |
| `energyPerYear` | `system.energyPerYear` | `string` | `"3600"` | Auto | Auto | `Page4`, `Page6`, `QuotationFormView`, `quotationAdapter`, `handlePriceChange` | `handleCapacityChange`, `handleApplyPreset` | Bank P4, P6, Customer P1/P3/P4 | `capacityKw * 1200`; feeds `calculatePayback()` |
| `areaRequired` | `system.areaRequired` | `string` | `"240 TO 300 sq ft area free of shade"` | Opt | Auto / Manual | `Page4`, `QuotationFormView` | `handleCapacityChange`, `handleApplyPreset`, direct input | Bank P4 | `${kw*80} TO ${kw*100} sq ft...` |
| `areaSystemKw` | `system.areaSystemKw` | `string` | `"3kW"` | Auto | Auto | `Page4` | `handleCapacityChange`, `handleApplyPreset` | Bank P4 table label | `${kw}kW` |

#### E. Pricing & Subsidy (`pricing.*`)
| Exact Field | Nested Path | Type | Default | Req/Opt | Source | Read By | Updated By | Documents | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `totalCost` | `pricing.totalCost` | `number \| string` | `260000` | Auto | Synced with `customerCost` | Legacy fallbacks across all docs | `handlePriceChange('customerCost')`, `handleApplyPreset` | Customer P3/P4 (via `customerCost`), fallback if `bankCost` omitted | Equal to `customerCost` |
| `customerCost` | `pricing.customerCost` | `number \| string` | `260000` | Req (UI `*`) | Manual / Preset | `QuotationFormView`, `quotationAdapter`, `ProposalPreviewModal`, `GstInvoiceView` fallback | `handlePriceChange('customerCost')`, `handleApplyPreset` | Customer 5-Page Proposal only | Updates `totalCost`, `afterSubsidyCost`, `annualSavings`, `paybackYears` |
| `bankCost` | `pricing.bankCost` | `number \| string` | `295000` | Req (UI `*`) | Manual / Preset | `QuotationFormView`, `ProposalPreviewModal`, `Page5`, `Page6`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`, `quotationAdapter` | `handlePriceChange('bankCost')`, `handleApplyPreset` | Bank P5/P6, Advance Receipt, GST Invoice, DISCOM Part B, Customer `bankGrossCost` | Updates `bankNetCost`; drives GST 70:30 on Bank P6, Receipt, GST Invoice |
| `subsidyAmount` | `pricing.subsidyAmount` | `number \| string` | `78000` | Opt | Auto / Manual (Domestic only) | `DashboardView`, `QuotationFormView`, `Page5`, `Page6`, `quotationAdapter` | `handlePriceChange('subsidyAmount')`, `handleCapacityChange`, `handleApplyPreset`, `category` change | Bank P5/P6, Customer P3/P4 | Locked to `0` if non-domestic (`!isDomesticCategory`); updates `afterSubsidyCost`, `bankNetCost`, `paybackYears` |
| `afterSubsidyCost` | `pricing.afterSubsidyCost` | `number` | `182000` | Auto | Calculated | `DashboardView`, `QuotationFormView`, `quotationAdapter`, `ProposalPreviewModal` | `handlePriceChange`, `handleCapacityChange`, `handleApplyPreset`, `category` change | Dashboard Net Value, Customer P3/P4 | `Math.max(0, customerCost - subsidyAmount)` |
| `bankNetCost` | `pricing.bankNetCost` | `number` | `217000` | Auto | Calculated | `QuotationFormView`, `ProposalPreviewModal` | Same handlers as above | Bank P5/P6 (`Page5` & `Page6` recompute `bankCost - subsidyVal`) | `Math.max(0, bankCost - subsidyAmount)` |
| `electricityTariff` | `pricing.electricityTariff` | `number \| string` | `8` | Opt | Manual | `QuotationFormView` | `handlePriceChange('electricityTariff')` | **Not mapped by `quotationAdapter`!** (`quotationAdapter.js:135` reads `pricing.tariffPerUnit` which doesn't exist, falling back to `8.0`) | Recalculates `annualSavings` & `paybackYears` |
| `annualSavings` | `pricing.annualSavings` | `number` | `28800` | Auto | Calculated | `DashboardView`, `QuotationFormView`, `Page6`, `quotationAdapter` | `handlePriceChange`, `handleApplyPreset`, `category` change | Dashboard, Bank P6, Customer P3 | `annualUnits * tariff` |
| `paybackYears` | `pricing.paybackYears` | `string` | `"6.3"` | Auto | Auto / Manual | `QuotationFormView`, `Page6`, `quotationAdapter` | `handlePriceChange`, `updateField('pricing', 'paybackYears', v)` | Bank P6, Customer P3 | `afterSubsidyCost / annualSavings` |

#### F. Receipt, Invoice, DISCOM, BOM & Terms Sub-Objects
- **`receipt.*`**: `receiptNo` (`"SSS-2026-27-001"`), `receiptDate`, `advanceAmount` (`Math.round(customerCost * 0.1)` on new quotes, `26000` default), `paymentMode` (`"Bank Transfer / RTGS / NEFT / UPI"`), `txnReference`, `reasonForPayment`, `receiverName`, `receiverPhone`, `receivedOnBehalfOf`; plus when edited in `AdvanceReceiptView`, it also saves overridden copies `customerName`, `addressLine1`, `district`, `state`, `pinCode`, `mobile`, `email`, `consumerNo`, `capacityKw`, `projectCost`, `balanceAmount`, `amountInWords`.
- **`invoice.*`**: `invoiceNo` (`"SSS-2026-27-001"`), `invoiceDate`, `hsnGoods` (`"8504"`), `sacServices` (`"9954"`); plus when edited in `GstInvoiceView`, stores overridden `customerName`, `addressLine1`, `district`, `state`, `pinCode`, `mobile`, `consumerNo`, `capacityKw`, `panelsCount`, `moduleBrand`, `inverterBrand`, `totalCost`, `signatoryName`.
- **`discom.*`**: Undefined on new quotes until edited inside `DiscomReportView`, after which `onUpdateDiscom` persists the full ~48-key DISCOM state object (`regNo`, `regDate`, `applicantName`, `uscNo`, `category`, `subCategory`, `loadKw`, `distributionSection`, `poleNumber`, `address`, `mobile`, `email`, `district`, `state`, `pinCode`, `projectModel`, `commDate`, `totalCost`, `installationType`, `capacityRooftop`, `capacityGround`, `totalPlantCapacity`, `latitude`, `longitude`, `oldMeter*` [7 fields], `newMeter*` [8 fields], `protectiveSystem`, `moduleMake`, `moduleType`, `moduleWattage`, `moduleCount`, `moduleCapacityTotal`, `moduleSerials` [array of 8 strings], `inverterMake`, `inverterSerial`, `inverterCapacity`, `inverterInputVolt`, `inverterOutputVolt`, `antiIslanding`, `ceigApproval`, `vendor*` [8 fields], `signatoryName`).
- **`bom[]`**: Array of `{ id: number, sr: number, description: string, qty: string }`, initialized to 12 items via `DEFAULT_BOM()`. Read by `Page5.jsx` & `QuotationFormView.jsx` (`quotationAdapter.js` builds Customer P2 hardware lines from `system.*` instead of `bom[]`).
- **`terms[]`**: Array of `{ term: string, detail: string }`, initialized to 13 items via `DEFAULT_TERMS`. Read by `Page7.jsx` and `quotationAdapter.js` (`notes: data.terms[0]`). Notice `terms` has no UI editor in `QuotationFormView`.

---

### State Setter Functions, Update Handlers & Safe Atomic Multi-Field Updates
1. **`AppContent` (`src/App.jsx`)**:
   - `setQuotations`, `setActiveQuotation`
   - `handleSaveQuotation(savedQuote)` (`src/App.jsx:295-309`): Inserts/replaces in `quotations` array, sets `activeQuotation`, triggers `saveQuotationToCloud(savedQuote)`.
   - `handleUpdateActiveQuotation(updated)` (`src/App.jsx:411-425`): Functional update `setQuotations(prevQuotes => ...)` + `setActiveQuotation(updated)` + `saveQuotationToCloud(updated)`.
2. **`QuotationFormView` (`src/components/QuotationFormView.jsx`)**:
   - `setFormData` (local form copy!)
   - `updateField(section, field, value)` (`lines 40-96`): Handles `consumerNo <-> refNo` dual sync, `category` subsidy recalculation, or shallow-merges `prev[section]`.
   - `updateReceiptField(field, value)` (`lines 99-107`): Shallow-merges `prev.receipt`.
   - Complex handlers: `handleApplyPreset`, `handleCapacityChange`, `handleModuleBrandChange`, `handlePanelWattageChange`, `handlePanelsCountChange`, `handlePriceChange`, `handleAddBomItem`, `handleDeleteBomItem`, `handleUpdateBomItem`.
3. **`ProposalPreviewModal` (`src/components/ProposalPreviewModal.jsx`)**:
   - `setCurrentQuotation`, `handleUpdateReceipt`, `handleUpdateInvoice`, `handleUpdateDiscom`.
4. **How to Update Multiple Fields Safely & Atomically**:
   - **Rule 1 (Single Functional `setFormData` Transition):** When applying approved OCR fields inside `QuotationFormView`, perform a **single functional state update** `setFormData(prev => ({ ...prev, refNo: ..., customer: { ...prev.customer, ... }, system: { ...prev.system, ... }, discom: { ...(prev.discom || {}), ... } }))` rather than calling `updateField(...)` in a loop. Loop calls work under React 19 batching, **except** handlers that read closure `formData` directly (`updateField` line 55 reads `formData.system.capacityKw`, `handleModuleBrandChange` reads `formData.bom`, `handlePriceChange` reads `formData.pricing`) — calling those sequentially in one event handler would cause **stale closure overwrites**!
   - **Rule 2 (Sync `refNo` & `customer.consumerNo` Together):** Any update to `customer.consumerNo` MUST also set `refNo` (and clear stale `receipt.consumerNo` / `invoice.consumerNo` / `discom.uscNo` ONLY if they haven't been customized, or sync them cleanly so sub-documents stay consistent).
   - **Rule 3 (Sync Dual Phase Fields Together):** Updating `customer.phase` should also update `system.phase` in the same object merge.
   - **Rule 4 (Never Trigger Sub-Document Reset Traps):** `AdvanceReceiptView`, `GstInvoiceView`, and `DiscomReportView` reset local state via `useEffect` whenever `[quotation?.id, quotation?.date, pricing.bankCost, pricing.totalCost, ...]` change. Inside `QuotationFormView` (which mounts **before** `'preview'`), updating `formData` does not conflict with those `useEffect`s unless `quotation.invoice` / `quotation.discom` / `quotation.receipt` already contain stale snapshots of `customerName` or `addressLine1` — see Section 5.

---

## SECTION 3 — Complete Quotation Form Field Inventory

Inspected across `src/components/QuotationFormView.jsx:1-2044` (the active 4-tab quotation editor):

| Form Section | Visible Field Label | Actual State Path | Input Type | Required | Default Value (New Quote) | Validation | Update Handler |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tab 1: Client & Site (`client`)** | Salutation (unnamed `<select>`) | `customer.salutation` | Dropdown (`Mr.`, `Ms.`, `Mrs.`, `Dr.`, `M/s.`) | No | `undefined` (displays `"Mr."`) | Option list | `updateField('customer', 'salutation', v)` |
| **Tab 1: Client & Site (`client`)** | Customer Full Name | `customer.name` | Text | Yes (`*` visual) | `""` | None enforced | `updateField('customer', 'name', v)` |
| **Tab 1: Client & Site (`client`)** | Company / Organization Name (Optional) | `customer.company` | Text | No | `""` | None | `updateField('customer', 'company', v)` |
| **Tab 1: Client & Site (`client`)** | Mobile / WhatsApp Number | `customer.phone` | Text | Yes (`*` visual) | `""` | None | `updateField('customer', 'phone', v)` |
| **Tab 1: Client & Site (`client`)** | Email Address | `customer.email` | Email (`type="email"`) | No | `""` | Browser email syntax hint only | `updateField('customer', 'email', v)` |
| **Tab 1: Client & Site (`client`)** | Full Installation Site Address | `customer.addressLine1` | Text | Yes (`*` visual) | `""` | None | `updateField('customer', 'addressLine1', v)` |
| **Tab 1: Client & Site (`client`)** | Electricity Consumer Service No. (UNC / USC) | `customer.consumerNo` (and `refNo`) | Text | Yes (`*` visual) | `TSNPDCL-<7 digits>` | None | `updateField('customer', 'consumerNo', v)` |
| **Tab 1: Client & Site (`client`)** | Sanctioned Connected Load | `customer.connectedLoad` | Text | No | `"0"` | None | `updateField('customer', 'connectedLoad', v)` |
| **Tab 1: Client & Site (`client`)** | Grid Connection Phase | `customer.phase` & `system.phase` | Dropdown (2 phases) | No | `"Single Phase (1-Phase 230V)"` | Option list | Dual `updateField` (`customer.phase`, `system.phase`) |
| **Tab 1: Client & Site (`client`)** | Terrace / Rooftop Type | `customer.rooftopType` & `system.rooftopType` | Dropdown (4 types) | No | `"RCC Flat Concrete Terrace"` | Option list | Dual `updateField` (`customer.rooftopType`, `system.rooftopType`) |
| **Tab 1: Client & Site (`client`)** | District | `customer.district` | Dropdown (`optgroup`: TS & AP) | No | `"Nizamabad"` | 48 districts | `updateField('customer', 'district', v)` |
| **Tab 1: Client & Site (`client`)** | State | `customer.state` | Dropdown (7 states) | No | `"TELANGANA"` | `STATES_LIST` | `updateField('customer', 'state', v)` |
| **Tab 1: Client & Site (`client`)** | PIN Code | `customer.pinCode` | Text | No | `""` | None | `updateField('customer', 'pinCode', v)` |
| **Tab 1: Client & Site (`client`)** | Tariff Category | `customer.category` | Dropdown (3 categories) | No | `"Domestic Category"` | Option list | `updateField('customer', 'category', v)` |
| **Tab 2: Solar System (`system`)** | Select Standard Capacity Presets (1..20 kWp) | Mutates `system.*`, `pricing.*`, `bom`, `proposalTitle` | Button Preset Chips (10 buttons) | No | `3` kWp | N/A | `handleApplyPreset(preset)` |
| **Tab 2: Solar System (`system`)** | System Capacity (kWp) | `system.capacityKw` | Number (`step="0.1"`, `min="0.5"`) | No | `3` | `onBlur` resets `<=0` to `'1'` | `handleCapacityChange(v)` + `handleCapacityBlur()` |
| **Tab 2: Solar System (`system`)** | Number of Solar Modules | `system.panelsCount` | Number (`min="1"`, `step="1"`) | No | `5` | `onBlur` restores `kw*1000/watt` | `handlePanelsCountChange(v)` + `handlePanelsCountBlur()` |
| **Tab 2: Solar System (`system`)** | Sync Capacity (inline button) | Mutates `system.capacityKw` etc. | Button (Conditional: when `panelsCount` truthy) | No | N/A | N/A | Calls `handleCapacityChange` |
| **Tab 2: Solar System (`system`)** | Solar PV Module Brand | `system.moduleBrand` | Dropdown (`MODULE_BRANDS` - 10) | Yes (`*` visual) | `"Waaree Energies"` | Option list | `handleModuleBrandChange(brand)` |
| **Tab 2: Solar System (`system`)** | Single Solar Panel Wattage (Wp) | `system.panelWattage` | Number (`step="5"`, `min="0"`) + 8 Preset Buttons | Yes (`*` visual) | `600` | `onBlur` resets `<=0` to `'600'` | `handlePanelWattageChange(v)` + `handlePanelWattageBlur()` |
| **Tab 2: Solar System (`system`)** | Solar Inverter Brand / Make | `system.inverterBrand` (+ `bom[4]`) | Dropdown (`INVERTER_BRANDS` - 7, `{capacity}` interpolated) | No | `"3 KW inverter (Polycab Solar inverter)"` | Option list | Inline handler updates `system.inverterBrand` & `bom[4]` |
| **Tab 2: Solar System (`system`)** | Mounting Structure Type (Basic vs Height) | `system.structureType` (+ `bom[1]`) | Dropdown (`STRUCTURE_OPTIONS` - 4) | No | `"GI Module 7FT/6FT..."` | Option list | Inline handler updates `system.structureType` & `bom[1]` |
| **Tab 2: Solar System (`system`)** | Shade-Free Roof Area Required (Page 4) | `system.areaRequired` | Text | No | `"240 TO 300 sq ft area free of shade"` | None | `updateField('system', 'areaRequired', v)` |
| **Tab 2: Solar System (`system`)** | Daily / Monthly / Annual Generation | `system.energyPerDay/Month/Year` | Read-only display box | Auto | `12 / 360 / 3600` | N/A | Derived via `calculateEnergyMetrics` |
| **Tab 3: Pricing (`pricing`)** | Cost / Price for Bank PO (₹) | `pricing.bankCost` | Number (`step="1000"`, `min="0"`) | Yes (`*` visual) | `295000` | Numeric | `handlePriceChange('bankCost', v)` |
| **Tab 3: Pricing (`pricing`)** | Cost / Price for Solar Customer (₹) | `pricing.customerCost` (& `totalCost`) | Number (`step="1000"`, `min="0"`) | Yes (`*` visual) | `260000` | Numeric | `handlePriceChange('customerCost', v)` |
| **Tab 3: Pricing (`pricing`)** | Government Subsidy (₹) (+ Quick Apply button) | `pricing.subsidyAmount` | Number (`disabled` when non-domestic) + Conditional button | No | `78000` (Domestic) / `0` (Commercial/Industrial) | Locked `0` if `!isDomestic` | `handlePriceChange('subsidyAmount', v)` |
| **Tab 3: Pricing (`pricing`)** | DISCOM Tariff (₹ / Unit) | `pricing.electricityTariff` | Number (`step="0.5"`) | No | `8` | Numeric | `handlePriceChange('electricityTariff', v)` |
| **Tab 3: Pricing (`pricing`)** | Capital Payback Period (Years) | `pricing.paybackYears` | Text | No | `"6.3"` | None | `updateField('pricing', 'paybackYears', v)` |
| **Tab 3: Pricing (`pricing`)** | PRICE OFFER (Bank PO GST Bifurcation Table) | Derived from `pricing.bankCost` | Read-only calculated table | Auto | Derived | N/A | `calculateGSTBreakdown(bankCost)` |
| **Tab 3: Pricing (`pricing`)** | Bill of Materials / BOQ (`bom[]`) | `bom[i].description`, `bom[i].qty` | Dynamic Array (Text pairs + Add/Delete buttons) | No | 12 default items | None | `handleAddBomItem`, `handleUpdateBomItem`, `handleDeleteBomItem` |
| **Tab 3: Receipt (`receipt`)** | Advance Amount Received (₹) (+ 20%/10% quick buttons) | `receipt.advanceAmount` | Number (`min="0"`, `step="1000"`) + 2 preset buttons | Yes (`*` visual) | `Math.round(customerCost * 0.1)` | Numeric | `updateReceiptField('advanceAmount', v)` |
| **Tab 3: Receipt (`receipt`)** | Receipt Number | `receipt.receiptNo` | Text | No | `masterRef` (`SSS-2026-27-001`) | None | `updateReceiptField('receiptNo', v)` |
| **Tab 3: Receipt (`receipt`)** | Receipt Date | `receipt.receiptDate` | Text (fallback `formData.date`) | No | `DD-MMM-YYYY` | None | `updateReceiptField('receiptDate', v)` |
| **Tab 3: Receipt (`receipt`)** | Payment Mode | `receipt.paymentMode` | Dropdown (4 options) | No | `"Bank Transfer / RTGS / NEFT / UPI"` | Option list | `updateReceiptField('paymentMode', v)` |
| **Tab 3: Receipt (`receipt`)** | Bank / UPI / Cheque Reference No. | `receipt.txnReference` | Text | No | `""` | None | `updateReceiptField('txnReference', v)` |
| **Tab 3: Receipt (`receipt`)** | Reason For Payment (Scope Note) | `receipt.reasonForPayment` | Text | No | `"Start the work of Enhancement..."` | None | `updateReceiptField('reasonForPayment', v)` |
| **Tab 3: Receipt (`receipt`)** | Receiver Name | `receipt.receiverName` | Text | No | `"T.RAVINDRA CHARY"` | None | `updateReceiptField('receiverName', v)` |
| **Tab 3: Receipt (`receipt`)** | Receiver Phone | `receipt.receiverPhone` | Text | No | `"9347416140"` | None | `updateReceiptField('receiverPhone', v)` |
| **Tab 4: Milestones (`milestones`)** | Quotation Reference No. (Electricity Consumer UNC) + Regenerate button | `refNo` & `customer.consumerNo` | Text + Rotate button | No | `TSNPDCL-<7 digits>` | None | `updateField(null, 'refNo', v)` |
| **Tab 4: Milestones (`milestones`)** | Proposal Date (+ `Today` button) | `date` | Text + button | No | `DD-MMM-YYYY` | None | `updateField(null, 'date', v)` |
| **Tab 4: Milestones (`milestones`)** | Proposal Title | `proposalTitle` | Text | No | `"DETAILED TECHNO OFFER..."` | None | `updateField(null, 'proposalTitle', v)` |
| **Tab 4: Milestones (`milestones`)** | Primary Bank Name / Acc Name / Acc No / IFSC | `bank.{bankName, accountName, accountNo, ifscCode}` | Text (4 inputs) | No | `DEFAULT_BANK` (HDFC) | None | `updateField('bank', field, v)` |
| **Tab 4: Milestones (`milestones`)** | Second Bank Name / Acc Name / Acc No / IFSC | `bank2.{bankName, accountName, accountNo, ifscCode}` | Text (4 inputs) | No | `DEFAULT_BANK2` (SBI) | None | `updateField('bank2', field, v)` |

- **Radio Buttons / Checkboxes**: **Zero** radio buttons or checkboxes exist in `QuotationFormView.jsx`. (Checkboxes only appear inside `AdvanceReceiptView` payment mode modal and `SettingsModal` Scope Matrix).
- **Sub-Document Extra Inputs (Outside `QuotationFormView`)**:
  - `AdvanceReceiptView`, `GstInvoiceView`, and `DiscomReportView` have inline edit inputs in the Preview screen. Notably, `DiscomReportView` contains ~25 post-installation inspection/technical fields (`poleNumber`, `oldMeter*`, `newMeter*`, `inverterSerial`, `inverterInputVolt`, `moduleSerials`, `latitude`, `longitude`) that do **not** exist in `QuotationFormView`.
- **Programmatic vs Manual Update Equivalence**:
  - **NOT equivalent** if assigning fields directly to state! Many handlers in `QuotationFormView` execute side-effect cascades (e.g., `updateField('customer', 'consumerNo', v)` mirrors to `refNo`; `updateField('customer', 'category', v)` recalculates subsidy & payback; `handleModuleBrandChange` mutates `bom[0]`). Calling `setFormData` directly must intentionally mirror only the safe side-effects without accidentally overriding user-chosen capacity or commercial pricing.

---

## SECTION 4 — Document-to-Form Field Mapping

| Source Document | Extractable Information | Existing State Path | Existing Form Label | Data Transformation Required | Supported / Missing | Risk Level |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Electricity Bill** | Consumer Name | `customer.name` (+ `customer.salutation` if prefixed) | `Customer Full Name` | Strip prefixes (`Mr./Mrs./Sri/Smt`) into `customer.salutation`; title-case or trim whitespace | Supported | Low |
| **A. Electricity Bill** | Consumer / USC / SC Number | `customer.consumerNo` AND `refNo` | `Electricity Consumer Service No. (UNC / USC)` | Normalize DISCOM prefix if any; strip spaces/hyphens carefully; normalize `O`->`0` / `I`->`1` in numeric tail | Supported | **High** (used as export filename & official quote ref; OCR digit errors cause wrong DISCOM filing) |
| **A. Electricity Bill** | Installation / Service Address | `customer.addressLine1` | `Full Installation Site Address` | Join multi-line bill address (`H.No`, `Street`, `Locality`); extract `district`, `state`, `pinCode` separately | Supported | Medium |
| **A. Electricity Bill** | District & State | `customer.district`, `customer.state` | `District`, `State` | Fuzzy-match extracted city/district against `TELANGANA_DISTRICTS` (33) + `ANDHRA_DISTRICTS` (15) and `STATES_LIST` (7) | Supported | Low |
| **A. Electricity Bill** | PIN Code | `customer.pinCode` | `PIN Code` | Extract 6-digit Indian PIN matching `^[1-9][0-9]{5}$` | Supported | Low |
| **A. Electricity Bill** | Sanctioned / Contracted Load | `customer.connectedLoad` (and `discom.loadKw`?) | `Sanctioned Connected Load` | Normalize `"2.00 KW"`, `"2 KW"`, `"1000 W"` -> e.g. `"2 kW"`. **NEVER overwrite `system.capacityKw`!** | Supported | **High** (risk of architect/AI confusing Sanctioned Load with Proposed Solar `system.capacityKw`) |
| **A. Electricity Bill** | Electricity Distribution Company (TSNPDCL / TSSPDCL / APEPDCL) | None dedicated (`discom.distributionSection` is section name, prefix sometimes in `consumerNo`) | None | Can derive/suggest prefix (e.g. `TSNPDCL-...`) or populate `discom.distributionSection` if bill prints Section/ERO | **Missing** (no DISCOM provider field) | Low |
| **A. Electricity Bill** | Connection Phase (`1-PH` / `3-PH`) | `customer.phase` & `system.phase` | `Grid Connection Phase` | Map `"1 PH" / "SINGLE PHASE" / "230V"` -> `"Single Phase (1-Phase 230V)"`; `"3 PH" / "THREE PHASE" / "415V"` -> `"Three Phase (3-Phase 415V)"` | Supported | Medium |
| **A. Electricity Bill** | Tariff Category (`LT-I Domestic` vs `LT-II Commercial` vs `LT-III Industrial`) | `customer.category` | `Tariff Category` | Map `"LT-I" / "DOMESTIC" / "CAT-1"` -> `"Domestic Category"`; `"LT-II" / "COMMERCIAL"` -> `"Commercial Category"`; `"LT-III" / "INDUSTRIAL"` -> `"Industrial Category"` | Supported | **High** (changing `customer.category` immediately wipes out ₹78,000 subsidy!) |
| **A. Electricity Bill** | Existing Meter Number / Serial | `discom.oldMeterSerial` (on DISCOM sheet ONLY, not in `QuotationFormView`) | None in `QuotationFormView` (DISCOM Sheet 1 Section B: `Meter Sl.No`) | Trim alphanumeric meter serial; map to `discom.oldMeterSerial` ONLY if explicitly approved for DISCOM pre-fill | Partially Supported (`DiscomReportView` only) | Medium |
| **A. Electricity Bill** | Mobile Number (if printed) | `customer.phone` | `Mobile / WhatsApp Number` | Strip `+91`/`0`, validate 10-digit Indian mobile `^[6-9]\d{9}$` | Supported | Low (often masked e.g. `XXXXXX1234` on bills!) |
| **B. Aadhaar Card (Front & Back)** | Customer Full Name | `customer.name` | `Customer Full Name` | Clean English line; split `S/o`, `W/o`, `D/o` on back side (`fatherName` is checked by `quotationAdapter.js:196` but has no UI input!) | Supported (`name`) / Missing (`fatherName`) | Medium (name differences vs EB bill) |
| **B. Aadhaar Card (Front & Back)** | Residential Address (Back) | `customer.addressLine1` | `Full Installation Site Address` | Join address lines excluding `C/O` prefix & PIN; **conflict risk if residential address != EB installation site address** | Supported | **High** (solar installation happens at EB Bill site, not always Aadhaar address!) |
| **B. Aadhaar Card (Front & Back)** | District, State, PIN Code (Back) | `customer.district`, `customer.state`, `customer.pinCode` | `District`, `State`, `PIN Code` | Match against dropdown enums + 6-digit PIN | Supported | Medium |
| **B. Aadhaar Card (Front & Back)** | Aadhaar Number (12 digits), VID, QR payload, DOB, Gender | **NONE** | **NONE** | **DO NOT EXTRACT / STORE** (per UIDAI & privacy minimization requirements) | **Missing & Prohibited** | **Critical (Legal/PII)** |
| **C. PAN Card** | Cardholder Name | `customer.name` | `Customer Full Name` | Normalize uppercase PAN name to Title Case if used as fallback | Supported | Medium (PAN uses First Middle Last in ALL CAPS) |
| **C. PAN Card** | Father's Name | None in form (`quotationAdapter.js:196` reads `customer.fatherName` if present) | None | Optional metadata; not needed in main form | **Missing** | Low |
| **C. PAN Card** | PAN Number (`ABCDE1234F`) | **NONE** (only company `company.panNo` exists) | **NONE** | **Not needed for quotation generation**; do not persist unless owner adds KYC store | **Missing** | **High (PII)** |
| **C. PAN Card** | Date of Birth | **NONE** | **NONE** | **Unnecessary** — do not extract or store | **Missing & Unnecessary** | **High (PII)** |
| **D. Inverter Nameplate** | Manufacturer / Brand | `system.inverterBrand` / `discom.inverterMake` | `Solar Inverter Brand / Make` | Map extracted make (`SUNGROW`, `GROWATT`, `POLYCAB`, `SOLIS`, `DEYE`, `HAVELLS`, `LUMINOUS`) to matching `INVERTER_BRANDS` dropdown template (interpolating `{capacity}`) | Supported (Catalog constrained!) | **High** (`QuotationFormView` uses strict `<select>` with 7 options; unrecognized brand won't display selected!) |
| **D. Inverter Nameplate** | Model Number | None dedicated (`discom.inverterMake` or `bom[4]`) | None | Append to `discom.inverterMake` if appropriate; cannot overwrite `INVERTER_BRANDS` `<select>` value cleanly | **Missing** | Medium |
| **D. Inverter Nameplate** | Rated AC Output Capacity (kW) | **NONE dedicated** (Proposal uses `system.capacityKw`, DISCOM uses `discom.inverterCapacity` as VDC `550 VDC`) | None (Label in Tab 2 says *"Inverter Rating / Grid Tie"* next to `capacityKw`, causing ambiguity) | **DO NOT auto-overwrite `system.capacityKw`** during quotation creation because changing `capacityKw` alters pricing/subsidy/BOM | **Missing (Separate AC kW field missing)** | **High** |
| **D. Inverter Nameplate** | Inverter Serial Number | `discom.inverterSerial` (DISCOM Sheet 3 Section D ONLY) | None in `QuotationFormView` | Extract alphanumeric S/N; target ONLY `discom.inverterSerial` | Partially Supported (`DiscomReportView` only) | **High** (Nameplate photos often have glare/barcodes causing O/0 or 8/B OCR errors) |
| **D. Inverter Nameplate** | Phase (`1Φ`/`3Φ`), Max DC Input Volt, AC Output Volt | `system.phase` / `customer.phase`, `discom.inverterInputVolt`, `discom.inverterOutputVolt` | `Grid Connection Phase` (form) / `Input/Output Voltage` (DISCOM) | Map `1P/230V` vs `3P/400V-415V`; extract Vdc/Vac strings for DISCOM Annexure IV | Partially Supported | Medium |
| **E. Electricity Meter Nameplate** | Meter Manufacturer / Make | `discom.oldMeterMake` or `discom.newMeterMake` (DISCOM Sheet 1 ONLY) | None in `QuotationFormView` | Must know whether photo is **Existing Old Meter** vs **New Net Meter** (cannot infer from photo alone!) | Partially Supported (`DiscomReportView` only) | **High** (Old vs New meter ambiguity!) |
| **E. Electricity Meter Nameplate** | Meter Serial Number / Meter No | `discom.oldMeterSerial` or `discom.newMeterSerial` | None in `QuotationFormView` | Extract serial, strip barcode prefixes; requires Old vs New user selection | Partially Supported (`DiscomReportView` only) | **High** |
| **E. Electricity Meter Nameplate** | Meter Model | None | None | Optionally append to Make string in `discom.*Make` | **Missing** | Low |
| **E. Electricity Meter Nameplate** | Phase & Voltage/Current Ratings (`10-60A`, `240V`, `3x240V`, `imp/kWh`) | `discom.*MeterCapacity` (e.g. `10-60A`), `discom.newMeterConstant` (`imp/kWh`), `customer.phase` | None in `QuotationFormView` (DISCOM Sheet 1) | Extract current rating (`10-60A`), constant (`3200 imp/kWh`), phase (`Single`/`Three`) | Partially Supported (`DiscomReportView` only) | Medium |

### Field Classification Summary
1. **Already Supported in Main Form**: Customer `salutation`, `name`, `phone`, `email` (optional), `addressLine1`, `district`, `state`, `pinCode`, `consumerNo`, `connectedLoad`, `phase`, `category`, `system.inverterBrand` (if in 7-brand catalog).
2. **Supported Only in DISCOM Package (`discom.*`)**: `oldMeterMake/Serial/Capacity`, `newMeterMake/Serial/Capacity/Constant`, `inverterSerial`, `inverterInputVolt`, `inverterOutputVolt`, `loadKw`. *(Warning: These are intentionally blank pre-installation per user's prior "Option B" requirement!)*
3. **Missing (No Existing Field)**: DISCOM utility company enum, Customer Father/Spouse name (UI missing even though `quotationAdapter` checks `fatherName`), Meter Model, Inverter Model Number, Separate AC Inverter kW Rating, Customer PAN, Customer DOB, Aadhaar Number.
4. **Cannot Be Reliably Extracted from Photos**: Rooftop Type, Shadow-Free Area, Commercial Prices (`bankCost`, `customerCost`), Payment Terms/Advance, **Whether a meter photo is Old Meter or New Net Meter**, and Masked Bill Mobile Numbers (`XXXXXX1234`).
5. **Must Remain Manually Entered**: Proposed Solar System Capacity (`system.capacityKw`), Panel Count, Panel Wattage, Module Brand, Structure Type, Bank PO & Customer Pricing, Subsidy overrides, Payment Mode/Advance.
6. **Triggers Unintended Calculations if Mutated Blindly**: `system.capacityKw` and `customer.category`.
7. **Unnecessary & Must NOT Be Collected**: 12-digit Aadhaar numbers, Aadhaar QR payloads, Customer PAN numbers, Date of Birth, Gender.

---

## SECTION 5 — Calculation Engine and Dependency Analysis

### Calculation Functions & Dependency Map

Inspected across `src/utils/calculations.js`, `src/utils/quotationAdapter.js`, `src/data/defaultData.js`, and `src/components/QuotationFormView.jsx`:

```text
[system.capacityKw]
  ├──> panelsCount (via handleCapacityChange / handleApplyPreset): Math.round((kw*1000)/panelWattage)
  ├──> system.energyPerDay    = String(kw * 4)
  ├──> system.energyPerMonth  = String(kw * 4 * 30)
  ├──> system.energyPerYear   = String(kw * 1200)
  ├──> system.areaRequired    = "${round(kw*80)} TO ${round(kw*100)} sq ft area free of shade"
  ├──> system.areaSystemKw    = "${kw}kW"
  ├──> proposalTitle          = "DETAILED TECHNO OFFER FOR THE SUPPLY OF ${kw}KW..."
  ├──> bom[i].description     = regex replace of \b\d+KW\b and bom[0].qty = "${panels} Nos"
  └──> pricing.subsidyAmount  = (if Domestic: 1kW=30k, 2kW=60k, >=3kW=78k; else 0)
         ├──> pricing.afterSubsidyCost = max(0, customerCost - subsidyAmount)
         └──> pricing.bankNetCost      = max(0, bankCost - subsidyAmount)

[customer.category]
  └──> isDomesticCategory(category)
         ├── false -> pricing.subsidyAmount = 0 -> updates afterSubsidyCost, bankNetCost, paybackYears
         └── true  -> calculateSubsidy(capacityKw, category) -> updates afterSubsidyCost, bankNetCost, paybackYears

[pricing.bankCost] (Bank PO, Advance Receipt, GST Invoice, DISCOM)
  ├──> pricing.bankNetCost        = max(0, bankCost - subsidyAmount)
  ├──> calculateGSTBreakdown(bankCost) (70% Goods @5% + 30% Services @18%) -> Bank P6 & GST Invoice
  └──> AdvanceReceiptView fallback advance = Math.round(bankCost * 0.1), balance = cost - adv

[pricing.customerCost] (Customer 5-Page Proposal)
  ├──> pricing.totalCost          = customerCost
  ├──> pricing.afterSubsidyCost   = max(0, customerCost - subsidyAmount)
  ├──> calculateGSTBreakdown(customerCost) -> Customer P3 Price Offer & Form Sidebar
  └──> calculatePayback(afterSubsidyCost, energyPerYear, electricityTariff)
         ├──> pricing.annualSavings = round(annualUnits * tariff)
         └──> pricing.paybackYears  = formatted years string

[system.panelWattage] & [system.moduleBrand] & [system.panelsCount]
  └──> bom[0].description & bom[0].qty; Sync button can push ((panels*wattage)/1000) to capacityKw

[masterRefNo / sequenceNumber] & [customer.consumerNo]
  ├──> getExportFileName(formatMode, quotation) -> po-/c-/r-/gst-/discom-<uscno>
  ├──> AdvanceReceiptView default receiptNo -> masterRefNo (guarded against old USC/first-3-digits)
  └──> GstInvoiceView default invoiceNo -> masterRefNo (guarded against old USC)
```

### All `useEffect` Hooks & Reset Traps Across the Codebase

| File & Lines | Dependency Array | Effect Behavior | OCR Conflict / Risk |
| :--- | :--- | :--- | :--- |
| `src/App.jsx:138-144` | `[quotations]` | Writes entire `quotations` array to `localStorage` | Safe; will persist approved OCR updates cleanly |
| `src/App.jsx:147-187` | `[]` (mount) | Subscribes to Firestore `quotations` and `settings/master`. On every remote snapshot, calls `setQuotations(cloudQuotes)` | **Medium Risk:** Remote Firestore update refreshes `quotations`, though open `QuotationFormView` has its own `formData` snapshot |
| `src/components/ProposalPreviewModal.jsx:38-40` | `[quotation]` | Calls `setCurrentQuotation(quotation)` | Safe |
| `src/components/AdvanceReceiptView.jsx:86-88` | `[quotation?.id, quotation?.date, pricing.bankCost, pricing.totalCost, quotation?.masterRefNo]` | Calls `setReceiptData(getInitialState())` | **Trap:** Does NOT watch `customer.name`, `customer.addressLine1`, `customer.consumerNo`! Even worse: once `quotation.receipt.customerName` is saved, updating `customer.name` via OCR will be **ignored** by Receipt if `initialReceipt.customerName` is defined! |
| `src/components/GstInvoiceView.jsx:74-76` | `[quotation?.id, quotation?.date, pricing.bankCost, pricing.totalCost, pricing.customerCost, quotation?.masterRefNo]` | Calls `setInvoiceData(getInitialState())` | **Same Trap:** Once `quotation.invoice.customerName` / `addressLine1` / `consumerNo` is saved, OCR changes to `customer.*` are shadowed by `initialInvoice.*`! |
| `src/components/DiscomReportView.jsx:110-112` | `[quotation?.id, quotation?.date, pricing.bankCost, pricing.totalCost, customer.name, customer.consumerNo]` | Calls `setDiscomData(getInitialState())` | **Same Shadowing Trap:** `initialDiscom.applicantName` / `uscNo` / `address` / `mobile` take precedence over `customer.*` if `quotation.discom` already exists! |

### How to Safely Populate OCR Fields Without Triggering Unintended Changes
1. **Keep `system.capacityKw`, `system.panelsCount`, `system.panelWattage`, `system.moduleBrand`, `pricing.bankCost`, `pricing.customerCost`, `pricing.electricityTariff`, and `receipt.advanceAmount` strictly OFF the OCR auto-fill path** for Bill / Aadhaar / PAN scans.
2. **Isolate Sanctioned Load (`customer.connectedLoad`)**: Populate ONLY `customer.connectedLoad` (and optionally `discom.loadKw` only if user explicitly selects it — wait: on `DiscomReportView.jsx:33`, `loadKw` defaults to `system.capacityKw`!). Never write Bill's Connected Load into `system.capacityKw`.
3. **Careful with `customer.category`**: Because changing `customer.category` immediately drops PM Surya Ghar subsidy from `₹78,000` to `₹0` and recalculates `afterSubsidyCost`, `bankNetCost`, and `paybackYears`, OCR should **flag** detected tariff category changes with explicit user confirmation rather than silently zeroing subsidy.
4. **Invalidate or Sync Cached Sub-Document Overrides**: If `formData.receipt`, `formData.invoice`, or `formData.discom` already store cached customer strings (`customerName`, `applicantName`, `addressLine1`, `address`, `consumerNo`, `uscNo`, `mobile`, `district`, `state`, `pinCode`), atomic OCR approval must explicitly update or clear those synced customer mirror keys so generated Receipt/GST Invoice/DISCOM do not display stale pre-OCR customer details.

### Existing Calculation Inconsistencies (Reported As-Is; Not Fixed)
1. **Unit Yield Formula Drift**: `calculations.js:165-167` uses `perDay = kw * 4`, `perMonth = perDay * 30` (`kw * 120`), and `perYear = kw * 1200` (based on 300 sunshine days/yr, whereas `12 * 120 = 1440`). Meanwhile, `CustomerPage1Cover.jsx:32`, `CustomerPage2SystemSpec.jsx:32`, `CustomerPage3Financials.jsx:46`, and `CustomerPage4Portfolio.jsx:36` compute fallback `annualKwh = Math.round(dcKw * 4.25 * 365)` and `monthlyKwh = Math.round(annualKwh / 12)`.
2. **Tariff Property Mismatch**: `QuotationFormView` saves `pricing.electricityTariff` (default `8`), whereas `quotationAdapter.js:135` reads `data.pricing?.tariffPerUnit`, which is never set, falling back to `8.0` (while `CustomerPage3Financials.jsx:45` falls back to `8.5`!).
3. **`sanctionedLoad` Mis-mapping in `quotationAdapter.js:206`**: `quotation.customer.sanctionedLoad` is set to `${dcKw} kW` (solar capacity) rather than `data.customer?.connectedLoad`.
4. **Customer Address & PIN Key Name Mismatch in `quotationAdapter.js:154-157, 197`**: Reads `data.customer?.address` and `data.customer?.pincode` (lowercase) and `data.customer?.mobile` and `data.customer?.roofType`, whereas master state stores `customer.addressLine1`, `customer.pinCode`, `customer.phone`, and `customer.rooftopType`. Consequently, Customer Pages 1 & 2 render fallback `'Plot #112, Khammam...'` and default phone unless edited!
5. **`quotationAdapter.js:235` Hardcoded 8.25% GST Estimate**: Sets `commercials.gstAmount = Math.round(totalCost * 0.0825)` even though `CustomerPage3Financials.jsx:31` ignores it and calls `calculateGSTBreakdown(totalGrossCost)`.
6. **GST Rounding Benchmark Overrides (`calculations.js:224, 256`)**: `calculateGSTBreakdown` contains hardcoded special cases for `P === 225000` and `P === 410000`, and for arbitrary prices independent `Math.round` on CGST/SGST can produce `subTotalBase + totalGst !== P` by ±₹1–₹2.
7. **`Math.round` vs `Math.ceil` Panel Calculation**: `App.jsx:202` uses `Math.ceil`, while `QuotationFormView.jsx:191` uses `Math.round`, and `DashboardView.jsx:211` / `GstInvoiceView.jsx:33` fallback to `capacityKw * 2`.
8. **Advance Payment Percentage Divergence**: `App.jsx:260` initializes `advanceAmount` at **10%** of `customerCost`, `QuotationFormView.jsx:1473` fallback uses **10%** of `bankCost`, whereas `DEFAULT_TERMS` and `Page7` & `CustomerPage4` state **20%** Booking Advance.

---

## SECTION 6 — Existing Document Generation Architecture

### Data Flow from Entry to PDF Printing

```text
QuotationFormView (formData)
   │
   ├── [Save & View / Live Preview] ──> AppContent (activeQuotation) ──> ProposalPreviewModal (quotation prop)
   │
   ├── [formatMode === 'bank']     ──> bankQuotation (enforces pricing.bankCost)     ──> Page1..Page7
   ├── [formatMode === 'customer'] ──> convertToCustomerFormat(quotation)            ──> CustomerPage1..5
   ├── [formatMode === 'receipt']  ──> currentQuotation ──> AdvanceReceiptView (local receiptData)
   ├── [formatMode === 'invoice']  ──> currentQuotation ──> GstInvoiceView (local invoiceData)
   └── [formatMode === 'discom']   ──> currentQuotation ──> DiscomReportView (local discomData)
                                            │
                                  [Save PDF button]
                                            │
                                            ▼
                        ProposalPreviewModal.handlePrint()
                        document.title = getExportFileName(formatMode, currentQuotation)
                        window.print() -> @media print in src/index.css:254-341
```

### Document Architecture Verification Answers
1. **How Each Document Receives Data**:
   - **7-Page Bank Proposal (`Page1`–`Page7`)**: Receives `data={bankQuotation}` directly from `ProposalPreviewModal.jsx:105-127, 533` (`bankQuotation` wraps `quotation` and enforces `totalCost = bankCost`, `afterSubsidyCost = bankNetCost`).
   - **5-Page Customer Proposal (`CustomerPage1Cover`–`CustomerPage5CompanyProfile`)**: Receives transformed `{ quotation: customerQuotation, settings: customerSettings }` from `convertToCustomerFormat(quotation)` (`ProposalPreviewModal.jsx:98, 557-558`).
   - **1-Page Advance Receipt (`AdvanceReceiptView`)**: Receives `quotation={currentQuotation}` + `onUpdateReceipt` callback (`ProposalPreviewModal.jsx:577-580`).
   - *(Also in codebase)* **1-Page GST Invoice (`GstInvoiceView`)** and **3-Page DISCOM Report (`DiscomReportView`)**: Receive `currentQuotation` + update callbacks (`ProposalPreviewModal.jsx:587-600`).
2. **Direct Master State vs Transformed State**: Bank Proposal, Receipt, GST Invoice, and DISCOM consume master state directly (with Bank Proposal wrapping pricing); **only** the 5-Page Customer Proposal goes through the `convertToCustomerFormat` adapter.
3. **Synchronization Across Documents**: Changes saved in `QuotationFormView` pass through `activeQuotation` into all 5 document views immediately. **Caveat:** As noted in Section 5 & Field Matrix, `quotationAdapter.js` currently reads `customer.address` / `customer.pincode` instead of `customer.addressLine1` / `customer.pinCode` (`addressLine1` & `pinCode` updated by OCR would NOT appear in Customer Proposal Page 1/2 unless OCR or adapter handling accounts for this!). Furthermore, if a user previously edited Receipt, GST Invoice, or DISCOM inline, `quotation.receipt.*` / `quotation.invoice.*` / `quotation.discom.*` retain cached customer strings that override `quotation.customer.*`.
4. **Is Updating Master State Sufficient?**: Updating master state cleanly is sufficient for all 7 Bank pages and newly initialized Receipt/Invoice/DISCOM views, **provided** (a) cached sub-document customer fields in `receipt`/`invoice`/`discom` are cleared/updated alongside `customer.*`, and (b) `quotationAdapter.js` address/pincode key mismatch is factored into the integration plan.
5. **Hardcoded Vendor / Customer Information**:
   - **Hardcoded Vendor Details**: `PageHeader.jsx:12-20`, `AdvanceReceiptView.jsx:229-240`, `GstInvoiceView.jsx:192-206 & 530-533`, `DiscomReportView.jsx:94-103`, `Page6.jsx:205`, and `Page1.jsx:90-94` / `App.jsx:82-85` hardcode Srimaan Solar Solutions vendor strings/bank lines.
   - **Hardcoded Fallback Customer Placeholders (Important for OCR/Incomplete Quotes!)**:
     - `quotationAdapter.js:159`: Fallback location `'Plot #112, Khammam, Telangana - 507001'`
     - `quotationAdapter.js:197-198`: Fallback phone `'+91 94948 22356'`, email `'customer@example.com'`
     - `CustomerPage1Cover.jsx:218, 230`: Fallback address `'Khammam, Telangana - 507003'`, phone `'9347416140'`
     - `CustomerPage2SystemSpec.jsx` should also use `quotation` values via adapter.
     - No customer PII is hardcoded in Bank Pages 1–7, Receipt, GST Invoice, or DISCOM (all use empty string fallbacks except `Page1` `'Mr./Ms. Valued Customer'`).
6. **Independent Local State**: Yes — `AdvanceReceiptView`, `GstInvoiceView`, and `DiscomReportView` maintain independent React `useState` objects synchronized upwards via callbacks (`onUpdateReceipt`, `onUpdateInvoice`, `onUpdateDiscom`).
7. **Does Adding OCR Require Modifying Document Components?**: **No**, provided OCR writes cleanly into master quotation state (and clears/syncs cached customer mirrors on `receipt`/`invoice`/`discom` if present). Document layouts (`Page1`–`7`, `CustomerPage1`–`5`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`) need **zero layout changes**.

### Print Styles & A4 Rendering Engine
- `src/index.css:88-124` locks both `.a4-page` and `.a4-preview-sheet` to `width: 210mm; height: 297mm; overflow: hidden; box-sizing: border-box;`.
- `src/index.css:254-341` `@media print` forces `@page { size: A4 portrait; margin: 0mm !important; }`, hides `.no-print`, removes preview scale transforms (`transform: none !important;`), forces page breaks (`break-after: page !important;`), and enables `-webkit-print-color-adjust: exact !important;`.
- `ProposalPreviewModal.jsx:132-139` temporarily sets `document.title = getExportFileName(formatMode, currentQuotation)` (`po-<uscno>`, `c-<uscno>`, `r-<uscno>`, `gst-<uscno>`, `discom-<uscno>`) before calling `window.print()`, restoring `document.title` after `1200ms`.

---

## SECTION 7 — Persistence and Offline Functionality

### Complete `localStorage` Inventory
Verified via `grep` across `src/`:

| Exact `localStorage` Key | Data Structure | Written By | Read By |
| :--- | :--- | :--- | :--- |
| `srimaan_solar_proposals_db` | `Quotation[]` (JSON array of master quotation objects) | `App.jsx:140` (`useEffect`) | `App.jsx:74` (boot hydration); deleted on `ErrorBoundary` recovery (`App.jsx:52`) |
| `srimaan_company_settings` | `DEFAULT_COMPANY` schema JSON object | `App.jsx:361`, `SettingsModal.jsx:566` | `App.jsx:104` |
| `srimaan_bank_settings` | `{ accountName, accountNo, ifscCode, bankName }` | `App.jsx:362`, `SettingsModal.jsx:569` | `App.jsx:118` |
| `srimaan_bank2_settings` | `{ accountName, accountNo, ifscCode, bankName }` | `App.jsx:363`, `SettingsModal.jsx:572` | `App.jsx:126` |
| `srimaan_master_settings` | Full 8-tab `SettingsModal` JSON object (company, bank, bank2, qrPortals, coverPage, technical catalogs, pricing, warranties, authorization, portfolio) | `App.jsx:364`, `SettingsModal.jsx:564` | `SettingsModal.jsx:258`, `quotationAdapter.js:288`, `App.jsx:388`; removed by `SettingsModal.jsx:601` on reset |
| `srimaan_authorization_settings` | `{ signatoryName, signatoryTitle, division, stampTop, stampCenter, stampBottom, approvedBadge }` | `SettingsModal.jsx:575` | Write-only (nothing in `src/` reads this specific key independently; it reads from `srimaan_master_settings`) |

### Quotation Lifecycle Operations
- **Initialization (`New Quotation`)**: `App.jsx:190-280` builds `newQuote` with `id: quote-${Date.now()}`, auto-incrementing `sequenceNumber` (`quotations.length + 1`), `masterRefNo`, random `TSNPDCL-<7 digits>` `consumerNo`/`refNo`, 3 kW / 5 modules / 600 Wp defaults, `connectedLoad: "0"`, and opens `QuotationFormView`. Note: **not persisted** until user clicks `Save & View`.
- **Save**: `App.jsx:295-309` (`handleSaveQuotation`) updates React state -> triggers `useEffect` saving `localStorage` -> invokes async `saveQuotationToCloud(savedQuote)` (Firestore `{ merge: true }`).
- **Edit**: `App.jsx:283-286` loads `quote` into `activeQuotation` and opens `QuotationFormView`. Inline edits during preview go through `App.jsx:411-425` (`handleUpdateActiveQuotation`).
- **Delete**: `App.jsx:347-354` confirms via `window.confirm`, filters `quotations`, and calls `deleteQuotationFromCloud(id)`.
- **Migration**: On initial load (`App.jsx:77-89`), every record from `localStorage` is shallow-migrated to enforce the `SRIRAMNAGAR...` registered office address and backfill `bank` / `bank2` if missing. There is no explicit schema `version` number on records.

### Standalone HTML Build (`file://`) vs HTTP/HTTPS Deployment & Online OCR Coexistence
- **HTTP/HTTPS Hosting (Vercel / Firebase Hosting)**:
  - All `localStorage`, Firestore WebSocket/HTTP calls, Google Fonts, `public/assets/...` images, `DISCOM_REPORT.xlsx`, and future HTTPS OCR API requests work normally.
- **Standalone HTML (`dist/Srimaan_Solar_Quotation_Generator.html` opened via `file://`)**:
  - Works offline for core 7-Page Bank Proposal (uses Base64 `assetsData.js` and `localStorage`).
  - **Limitations for Standalone `file://` + Future OCR**:
    1. **CORS / Browser `Origin: null` Restrictions**: Pages loaded from `file://` send `Origin: null`. External HTTPS OCR backend APIs with standard origin allowlists (e.g., `Access-Control-Allow-Origin: https://ssquotabankgen.vercel.app`) will **reject requests from `file://`**.
    2. **Bundling & Un-inlined Static Assets**: `scripts/bundle-standalone.js` only inlines CSS/JS, not `public/assets/...` or `public/DISCOM_REPORT.xlsx`.
    3. **Internet & API Connectivity**: AI OCR (Google Cloud Vision / LLM structuring) requires live internet access. When offline or when `navigator.onLine === false`, OCR UI must gracefully disable or display an offline banner while keeping manual quotation creation, editing, `localStorage` persistence, and PDF printing 100% functional.
    4. **Sensitive Document Persistence**: Uploaded document photos must remain strictly in React memory (`File` / `Blob` / temporary `URL.createObjectURL` revoked after scan) and **never** written to `localStorage` (which has ~5 MB browser quota and stores unencrypted plaintext).

---

## SECTION 8 — Security and Privacy Architecture

### Current Application Security Audit (Existing Risks)
1. **No Authentication**: The application has **zero user login or identity verification** (`firebase/auth` is neither imported nor configured).
2. **No Access Control (Open Cloud Database!)**: `firestore.rules:4-7` deploys:
   ```text
   match /{document=**} {
     allow read, write: if true;
   }
   ```
   **CRITICAL EXISTING RISK:** Anyone who discovers the `srimaanquotationgen` Firestore project ID (publicly embedded in client JS) can read, overwrite, or delete all stored customer quotations (names, phones, emails, addresses, consumer numbers) and company settings globally without authentication.
3. **Public Distribution**: Deployed as a public static web app (`ssquotabankgen.vercel.app`) and GitHub repository (`raambow-co/ssquotabankgen.git`).
4. **Unencrypted Client Storage**: All customer PII (`customer.name`, `phone`, `email`, `addressLine1`, `consumerNo`) is stored as **unencrypted plaintext JSON** in browser `localStorage` and Firestore.
5. **Hardcoded Firebase Config**: `firebaseConfig` (`apiKey`, `projectId`, `appId`, etc.) is hardcoded in `src/services/firebase.js:16-24`. (While Firebase client keys identify the project rather than granting admin privileges by themselves, combined with `allow read, write: if true` they expose the database publicly).

### Proposed OCR Integration Security & Privacy Requirements
6. **Is a Secure Backend Mandatory for Google Cloud Vision?**: **YES — Non-negotiable.** Never embed a Google Cloud Vision API key, Service Account JSON, or Gemini/LLM key inside client-side React code (especially since this app runs as a public static site and standalone HTML bundle). A lightweight backend proxy (e.g., **Vercel Serverless Function `/api/ocr` or Firebase Cloud Function + Firebase App Check / Auth**) is strictly required.
7. **Endpoint Authentication**: Before enabling public OCR endpoints, introduce lightweight staff authentication (e.g., Firebase Authentication Email/Password or Google Sign-In restricted to authorized Srimaan Solar staff UIDs, passing Firebase ID Token in `Authorization: Bearer <token>`) alongside **Firebase App Check** / strict CORS allowlist for the production domain.
8. **Preventing Unauthorized API Usage & Unexpected Billing**:
   - Enforce authentication check + per-user/IP rate limiting on the OCR backend endpoint.
   - Enforce maximum file size (e.g. `<= 5 MB` compressed JPEG/WebP after client-side resize to max `1600px–2048px`) and allowed MIME types (`image/jpeg`, `image/png`, `image/webp`).
   - Configure **Google Cloud Billing budget alerts** and hard **API daily quota caps** on Cloud Vision (`vision.googleapis.com`).
9. **Ephemeral Image Processing (Zero Permanent Storage)**:
   - Process uploaded photos **strictly in-memory** during the single HTTP POST request (or temporary Cloud Vision synchronous `images:annotate` call with zero Cloud Storage bucket persistence).
   - Do **not** store raw Aadhaar/PAN/Electricity Bill photographs in Firestore or `localStorage`.
   - Revoke browser `URL.createObjectURL()` previews immediately upon modal close or approval.
10. **Log Exclusion**:
    - Backend OCR endpoint must **never log** raw image Base64 payloads, raw OCR text (which contains Aadhaar numbers, PANs, addresses), or extracted JSON PII to `console.log` / Vercel / Cloud Logging. Log only request status, latency, document type, and anonymized success metrics.
11. **Consent, Retention & Deletion**:
    - Add a concise consent notice in the Upload UI stating that customer documents are scanned transiently solely to pre-fill the quotation and are not stored on servers.
    - Immediately discard raw images and unapproved OCR buffers after clicking "Apply to Form" or "Cancel".
    - **UIDAI / Indian DPDP Act 2023 Caution**: Never store full 12-digit Aadhaar numbers or Aadhaar images; if Aadhaar text is returned by Cloud Vision in memory, **mask/strip `\b\d{4}\s?\d{4}\s?\d{4}\b`** immediately before parsing or returning structured fields to the browser UI.

---

## SECTION 9 — Proposed OCR Integration Points

| Feature | Existing File | Existing Component / Function | Proposed Integration Location | Impact | Risk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AI Auto-Fill Button** | `src/components/QuotationFormView.jsx` | Action bar (`lines 478-537`) or Tab 1 header (`lines 600-608`) | Add `"AI Scan / Auto-Fill"` button opening OCR modal | Low (non-intrusive button next to title/preview buttons) | Low |
| **Document Upload Interface & Category Selection** | *(Proposed New)* `src/components/ocr/OcrAutoFillModal.jsx` | New modal component | Mounted conditionally inside `QuotationFormView.jsx` | Isolated modal; zero impact on existing tabs | Low |
| **Image Preview & Client Quality/Size Validation** | *(Proposed New)* `src/utils/imageValidator.js` | New utility (checks MIME, resolution, file size, client canvas downscale/compression) | Executed before OCR upload inside `OcrAutoFillModal` | Ensures fast upload and rejects tiny/corrupt/oversized files | Low |
| **OCR Request Processing** | *(Proposed New)* Serverless API (`api/ocr-scan.js`) + `src/services/ocrService.js` | New backend endpoint + frontend `fetch` wrapper | Called from `OcrAutoFillModal` with timeout & `navigator.onLine` check | Requires HTTP/HTTPS backend; cleanly fails offline | Medium (Auth/Billing/CORS) |
| **Extracted Text Parsing & Normalization** | *(Proposed New)* `src/utils/ocrParser.js` (or backend structured parser) | Pure deterministic + AI parser + normalizers | Parses text into Section 10 contract; validates PIN, 10-digit phone, TS/AP district enums, phase, tariff, USC | Pure functions; easily unit-testable | Medium (OCR misreads, Indian bill formats vary) |
| **Field Validation, Review UI & Conflict Resolution** | *(Proposed New)* `src/components/ocr/OcrReviewTable.jsx` | Side-by-side comparison inside `OcrAutoFillModal` | Shows Current Value vs OCR Value, confidence badge, conflict alerts, per-field checkboxes | User explicitly reviews and checks fields before applying | Low |
| **User Approval & Atomic Master State Update** | `src/components/QuotationFormView.jsx` | `handleApplyOcrData(approvedFields)` (`new handler alongside lines 40-107`) | Single atomic `setFormData(prev => ...)` call syncing `customer.*`, `refNo`, dual-mirrored `phase`, optional `discom.*`, and invalidating stale sub-doc caches | Touches only `QuotationFormView` local state (`formData`); user still clicks `Save & View` or preview | **Medium** (must never overwrite `capacityKw` or `pricing.*` silently) |
| **Adapter & Address Key Alignment (Recommended Prep)** | `src/utils/quotationAdapter.js` | `convertToCustomerFormat` (`lines 153-160, 197`) | Fallback `customer.addressLine1 \|\| customer.address`, `customer.pinCode \|\| customer.pincode`, `customer.phone \|\| customer.mobile` | Fixes existing bug so OCR-populated address/PIN/phone show on Customer Proposal P1/P2 | Low (improves fidelity) |
| **Error Handling & Manual Fallback** | `src/components/ocr/OcrAutoFillModal.jsx` | Error banner + close action | Displays clear non-blocking error on offline/API fail and closes straight back to manual `QuotationFormView` | Guarantees 100% manual fallback | Low |

### Summary of Files
- **Existing Files Requiring Minimum Modification**:
  1. `src/components/QuotationFormView.jsx` (mount `"AI Auto-Fill"` trigger button, render `<OcrAutoFillModal />`, add single atomic `handleApplyOcrData` handler).
  2. `src/utils/quotationAdapter.js` *(strongly recommended minimal fix)* so `customer.addressLine1`, `customer.pinCode`, and `customer.phone` map cleanly to Customer Pages 1–2.
- **Proposed New Files**:
  1. Serverless Backend Endpoint (e.g. `api/ocr.js` on Vercel or Firebase Cloud Function) wrapping Google Cloud Vision + text structuring/redaction.
  2. `src/services/ocrService.js` (frontend API client with offline detection & error wrapping).
  3. `src/utils/ocrParser.js` (normalization against `TELANGANA_DISTRICTS`, `ANDHRA_DISTRICTS`, `STATES_LIST`, `INVERTER_BRANDS`, phase & category enums).
  4. `src/utils/imageValidator.js` (client-side size/dimension validation & compression).
  5. `src/components/ocr/OcrAutoFillModal.jsx` (upload, category picker, preview, review/conflict table, approve/cancel).
  6. `scripts/audit-ocr.js` (unit & regression tests for parser, normalization, and conflict logic).

---

## SECTION 10 — OCR Data Contract and Conflict Handling

### Proposed Structured OCR Response JSON Contract
*(Targets actual verified paths in the Master Quotation State — excludes Aadhaar numbers, PAN numbers, and DOB)*

```json
{
  "requestId": "ocr-1764640500000",
  "status": "partial_success",
  "warnings": [
    "Electricity bill mobile number is partially masked; skipped.",
    "Aadhaar residential address differs from Electricity Bill service address."
  ],
  "documentsProcessed": [
    {
      "documentId": "doc-1",
      "category": "electricity_bill",
      "quality": { "isReadable": true, "blurScore": 0.12, "warnings": [] }
    },
    {
      "documentId": "doc-2",
      "category": "aadhaar_back",
      "quality": { "isReadable": true, "blurScore": 0.18, "warnings": [] }
    }
  ],
  "fields": [
    {
      "fieldId": "customer_salutation",
      "targetPath": "customer.salutation",
      "formLabel": "Salutation",
      "sourceDocument": "electricity_bill",
      "extractedValue": "SMT",
      "normalizedValue": "Mrs.",
      "confidence": 0.94,
      "validationStatus": "valid",
      "conflictStatus": "none",
      "requiresManualVerification": false,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_name",
      "targetPath": "customer.name",
      "formLabel": "Customer Full Name",
      "sourceDocument": "electricity_bill",
      "extractedValue": "SMT GURRAM ANITHA",
      "normalizedValue": "Gurram Anitha",
      "confidence": 0.96,
      "validationStatus": "valid",
      "conflictStatus": "multi_doc_mismatch",
      "alternatives": [
        { "sourceDocument": "aadhaar_front", "normalizedValue": "Anitha Gurram", "confidence": 0.92 }
      ],
      "requiresManualVerification": true,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_consumerNo",
      "targetPath": "customer.consumerNo",
      "mirrorPaths": ["refNo"],
      "formLabel": "Electricity Consumer Service No. (UNC / USC)",
      "sourceDocument": "electricity_bill",
      "extractedValue": "TSNPDCL 04829104",
      "normalizedValue": "TSNPDCL-04829104",
      "confidence": 0.89,
      "validationStatus": "needs_review",
      "conflictStatus": "overwrites_existing",
      "requiresManualVerification": true,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_addressLine1",
      "targetPath": "customer.addressLine1",
      "formLabel": "Full Installation Site Address",
      "sourceDocument": "electricity_bill",
      "extractedValue": "HNO 5-1-4, BALAPETA, KHAMMAM",
      "normalizedValue": "H.No 5-1-4, Balapeta, Khammam",
      "confidence": 0.91,
      "validationStatus": "valid",
      "conflictStatus": "multi_doc_mismatch",
      "alternatives": [
        { "sourceDocument": "aadhaar_back", "normalizedValue": "Plot 9, Vidyanagar, Hyderabad", "confidence": 0.95 }
      ],
      "requiresManualVerification": true,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_district",
      "targetPath": "customer.district",
      "formLabel": "District",
      "sourceDocument": "electricity_bill",
      "extractedValue": "KHAMMAM",
      "normalizedValue": "Khammam",
      "confidence": 0.97,
      "validationStatus": "valid",
      "conflictStatus": "none",
      "requiresManualVerification": false,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_state",
      "targetPath": "customer.state",
      "formLabel": "State",
      "sourceDocument": "electricity_bill",
      "extractedValue": "Telangana",
      "normalizedValue": "TELANGANA",
      "confidence": 0.98,
      "validationStatus": "valid",
      "conflictStatus": "none",
      "requiresManualVerification": false,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_pinCode",
      "targetPath": "customer.pinCode",
      "formLabel": "PIN Code",
      "sourceDocument": "aadhaar_back",
      "extractedValue": "507003",
      "normalizedValue": "507003",
      "confidence": 0.99,
      "validationStatus": "valid",
      "conflictStatus": "none",
      "requiresManualVerification": false,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_connectedLoad",
      "targetPath": "customer.connectedLoad",
      "formLabel": "Sanctioned Connected Load",
      "sourceDocument": "electricity_bill",
      "extractedValue": "2.00 KW",
      "normalizedValue": "2 kW",
      "confidence": 0.93,
      "validationStatus": "valid",
      "conflictStatus": "none",
      "requiresManualVerification": false,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_phase",
      "targetPath": "customer.phase",
      "mirrorPaths": ["system.phase"],
      "formLabel": "Grid Connection Phase",
      "sourceDocument": "electricity_bill",
      "extractedValue": "1-PH",
      "normalizedValue": "Single Phase (1-Phase 230V)",
      "confidence": 0.95,
      "validationStatus": "valid",
      "conflictStatus": "none",
      "requiresManualVerification": false,
      "applyByDefault": true
    },
    {
      "fieldId": "customer_category",
      "targetPath": "customer.category",
      "formLabel": "Tariff Category",
      "sourceDocument": "electricity_bill",
      "extractedValue": "LT-I(B) DOMESTIC",
      "normalizedValue": "Domestic Category",
      "confidence": 0.95,
      "validationStatus": "valid",
      "conflictStatus": "triggers_subsidy_recalc",
      "requiresManualVerification": true,
      "applyByDefault": false
    },
    {
      "fieldId": "discom_oldMeterSerial",
      "targetPath": "discom.oldMeterSerial",
      "formLabel": "DISCOM Old Meter Serial No.",
      "sourceDocument": "meter_nameplate",
      "extractedValue": "L&T 18492014",
      "normalizedValue": "18492014",
      "confidence": 0.84,
      "validationStatus": "needs_review",
      "conflictStatus": "none",
      "requiresManualVerification": true,
      "applyByDefault": false
    },
    {
      "fieldId": "system_inverterBrand",
      "targetPath": "system.inverterBrand",
      "formLabel": "Solar Inverter Brand / Make",
      "sourceDocument": "inverter_nameplate",
      "extractedValue": "Growatt MIN 3000TL-X",
      "normalizedValue": "{capacity} KW On-Grid Inverter (Growatt Solar Inverter with WiFi)",
      "confidence": 0.91,
      "validationStatus": "catalog_matched",
      "conflictStatus": "overwrites_existing",
      "requiresManualVerification": true,
      "applyByDefault": false
    }
  ],
  "unmappedFields": [
    {
      "label": "Inverter Rated AC Output",
      "extractedValue": "3.0 kW",
      "reason": "Kept read-only for reference; never overwrites proposed system.capacityKw."
    }
  ]
}
```

### Edge-Case & Conflict Handling Rules
1. **Missing Information**: Never invent/default fake values for missing fields; simply omit them from `fields[]` so existing `formData` values remain untouched.
2. **Unreadable Photographs**: Client `imageValidator` checks resolution/file size before upload; if Cloud Vision returns empty/low-confidence text (`< 30` chars or average confidence `< 0.5`), display *"Photo blurry or unreadable — please retake in good lighting or enter manually"*.
3. **Incorrect Document Uploads** *(e.g., PAN uploaded under Electricity Bill slot)*: Parser inspects keywords (`AADHAAR`/`UIDAI`/`INCOME TAX`/`PAN`/`TSNPDCL`/`TSSPDCL`/`kWh`); if keywords conflict with user-selected document category, warn user and offer auto-reclassification instead of corrupting target fields.
4. **Different Customer Names Across Documents**: Prioritize Electricity Bill for `customer.consumerNo`/`address`/`load`, and present Aadhaar/PAN name variants as selectable radio chips (`alternatives[]`) in the review table.
5. **Aadhaar Address vs Electricity Service Address**: **Electricity Bill takes priority** for `customer.addressLine1` (installation site address), flagged with `conflictStatus: "multi_doc_mismatch"` so user chooses explicitly if site matches Aadhaar instead.
6. **Duplicate Document Uploads**: Compute quick file size + SHA-256 / name check client-side to warn before sending duplicate OCR API calls (saves Vision API cost).
7. **Incorrect Consumer Number / `O` vs `0` / `I` vs `1` Confusion**: Always mark `customer.consumerNo` (`refNo`) as `requiresManualVerification: true` with monospace editable input in Review UI; apply context-aware normalization (only inside known numeric USC/SC segments, never corrupting `TSNPDCL` letter prefixes!).
8. **Inverter Model Not in `INVERTER_BRANDS` Catalog**: Because `QuotationFormView.jsx:994` binds a controlled `<select>` over the 7 `INVERTER_BRANDS` entries, an unrecognized inverter make (e.g., `"GoodWe"` / `"Fronius"`) **cannot** be assigned directly to `system.inverterBrand` without appearing unselected in `<select>`. Either match cleanly to one of the 7 catalog entries OR show it as an advisory note / target `discom.inverterMake` only, while flagging manual selection required.
9. **Existing Manually Entered Values**: Compare each `targetPath` against current non-empty `formData` values (`""`, `"0"`, and random auto-generated `"TSNPDCL-..."` are considered replaceable; user-typed names/phones/addresses are marked `conflictStatus: "overwrites_existing"` and **unchecked or highlighted for confirmation** so manual inputs are never silently overwritten!).
10. **Partial OCR Success**: Render whatever fields succeeded in Review UI with per-field statuses; user can apply valid subset and fill missing fields manually.
11. **Network or API Failure**: Catch HTTP/network errors, keep `formData` untouched, show non-blocking toast/banner, and let user proceed immediately with manual entry.

---

## SECTION 11 — Existing Test Suite and Regression Protection

### Observed Test Execution Results (Run Read-Only on 2026-12-02)
Command executed: `node scripts/run-audits.js && node scripts/audit-e2e.js`

1. **`scripts/run-audits.js`**: **201 assertions total — 201 PASSED, 0 FAILED**:
   - Calculation Engine (Subsidy Domestic vs Commercial/Industrial, INR words, energy metrics, payback): **19 tests**
   - Statutory 70:30 GST Module (₹2,25,000, ₹4,10,000 benchmarks & dynamic): **26 tests**
   - Currency & Number Formatting: **7 tests**
   - Assets, Base64 Data & Public Logos/Photos: **22 tests**
   - React Component File & Export Existence (`Page1`–`7`, Views, Modals): **34 tests**
   - Customer Proposal Pages (`CustomerPage1`–`5`, zero old brand refs): **20 tests**
   - `quotationAdapter.js` Mapping: **8 tests**
   - JSX Tag & Lucide Import Integrity across all 29 `.jsx` files: **29 tests**
   - Data Defaults Import Integrity: **8 tests**
   - Firebase Cloud Database Exports (`src/services/firebase.js`): **8 tests**
   - Standardized Financial Year & USC Filename Scheme: **20 tests**
2. **`scripts/audit-e2e.js`**: **12 Audit Sections — ALL PASSED (100% Success)** (includes ~55 individual `assert(...)` checks covering Module Brands, Bank vs Customer price isolation, UNC mapping, GST rounding, Advance Receipt words/balance, Wattage input sanitization, Dual Banks, GST Invoice & Receipt `SSS-2026-27-PO#`, Default 3kW/5 modules/600Wp + `connectedLoad: "0"`, DISCOM compliance, Commercial/Industrial subsidy isolation, `.firebaserc` check, and USC filenames).

### Current Coverage Limitations
- **Zero DOM / React Component Rendering Tests** (no Vitest, Jest, or React Testing Library; tests run under raw Node ESM without mounting JSX).
- **Zero State Interaction Tests** for `QuotationFormView` handlers (`updateField`, `handleCapacityChange`, `handlePriceChange`, `handleApplyPreset`).
- **Zero Browser/PDF Print Tests** (no Playwright/Puppeteer regression tests for `@media print` page overflows or `document.title` PDF naming).
- **Zero `localStorage` / Firestore Sync Mock Tests**.

### Recommended Test Cases Before & During OCR Integration
1. Parser unit tests for synthetic OCR text blocks across Electricity Bill (TSNPDCL/TSSPDCL/APEPDCL formats), Aadhaar Back/Front, PAN, Inverter Nameplate, Meter Nameplate — including `O`/`0` & `I`/`1` confusion and Aadhaar 12-digit masking checks.
2. Conflict resolution unit tests verifying manually entered `customer.name` / `phone` / `addressLine1` / `system.capacityKw` / `pricing.*` are **never** overwritten without explicit approval.
3. Component integration tests (Vitest + React Testing Library) verifying:
   - Applying approved OCR fields updates `QuotationFormView` `formData` cleanly,
   - Manual `+ New Quotation` flow works identically when offline (`navigator.onLine === false`) and when OCR API fails,
   - Saving an OCR-filled quote persists to `srimaan_solar_proposals_db` and propagates cleanly to Bank 7P, Customer 5P, Receipt 1P, GST Invoice 1P, and DISCOM 3P without altering `gst`, `subsidyAmount` (unless category explicitly approved), or `bankCost`/`customerCost`,
   - Standalone `npm run build` still emits working `dist/Srimaan_Solar_Quotation_Generator.html`.

---

## SECTION 12 — Relevant Existing Source Code

### 1. Master Quotation State Initialization (`src/data/defaultData.js:188-264` & `src/App.jsx:190-280`)
```javascript
// src/data/defaultData.js:188-264
export const INITIAL_QUOTATION_DATA = {
  id: "quote-1",
  sequenceNumber: 1,
  masterRefNo: "SSS-2026-27-001",
  refNo: "TSNPDCL-04829104",
  date: "09-OCT-2025",
  status: "Approved",
  proposalTitle: "DETAILED TECHNO OFFER FOR THE SUPPLY OF 3KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM",
  customer: {
    name: "[REDACTED_SAMPLE_NAME]",
    company: "Residential Project",
    addressLine1: "[REDACTED_SAMPLE_ADDRESS]",
    district: "Nizamabad",
    state: "TELANGANA",
    pinCode: "503185",
    phone: "[REDACTED_PHONE]",
    email: "[REDACTED_EMAIL]",
    consumerNo: "TSNPDCL-04829104",
    connectedLoad: "0",
    phase: "Single Phase (1-Phase 230V)",
    rooftopType: "RCC Flat Concrete Terrace",
    category: "Domestic Category"
  },
  company: DEFAULT_COMPANY,
  bank: DEFAULT_BANK,
  bank2: DEFAULT_BANK2,
  system: {
    capacityKw: 3,
    panelsCount: 5,
    panelWattage: 600,
    moduleBrand: "Waaree Energies",
    phase: "Single Phase (1-Phase 230V)",
    rooftopType: "RCC Flat Concrete Terrace",
    inverterBrand: "3 KW inverter (Polycab Solar inverter)",
    structureType: "GI Module 7FT/6FT Mounting structure...",
    energyPerDay: "12",
    energyPerMonth: "360",
    energyPerYear: "3600",
    areaRequired: "240 TO 300 sq ft area free of shade",
    areaSystemKw: "3kW"
  },
  pricing: {
    totalCost: 260000, customerCost: 260000, bankCost: 295000,
    subsidyAmount: 78000, afterSubsidyCost: 182000, bankNetCost: 217000,
    electricityTariff: 8, annualSavings: 28800, paybackYears: "6.3"
  },
  receipt: { receiptNo: "SSS-2026-27-001", /* ... */ },
  invoice: { invoiceNo: "SSS-2026-27-001", invoiceDate: "20/11/2026", hsnGoods: "8504", sacServices: "9954" },
  bom: DEFAULT_BOM(3, "3 KW inverter (Polycab Solar inverter)", "Waaree Energies", null, 600),
  terms: DEFAULT_TERMS
};
```

### 2. Quotation State Update Handlers (`src/App.jsx:295-309, 411-425`)
```javascript
// src/App.jsx:295-309
  const handleSaveQuotation = (savedQuote) => {
    const existingIndex = quotations.findIndex(q => q.id === savedQuote.id);
    let updated;
    if (existingIndex >= 0) {
      updated = [...quotations];
      updated[existingIndex] = savedQuote;
    } else {
      updated = [savedQuote, ...quotations];
    }
    setQuotations(updated);
    setActiveQuotation(savedQuote);
    saveQuotationToCloud(savedQuote).catch(err => console.warn('Cloud save error:', err));
  };

// src/App.jsx:411-425
  const handleUpdateActiveQuotation = (updated) => {
    setActiveQuotation(updated);
    setQuotations(prevQuotes => {
      const existingIndex = prevQuotes.findIndex(q => q.id === updated.id);
      let updatedList;
      if (existingIndex >= 0) {
        updatedList = [...prevQuotes];
        updatedList[existingIndex] = updated;
      } else {
        updatedList = [updated, ...prevQuotes];
      }
      return updatedList;
    });
    saveQuotationToCloud(updated).catch(err => console.warn('Cloud update error:', err));
  };
```

### 3. Nested Field Update Functions (`src/components/QuotationFormView.jsx:40-107`)
```javascript
// src/components/QuotationFormView.jsx:40-96
  const updateField = (section, field, value) => {
    if ((section === 'customer' && field === 'consumerNo') || (!section && field === 'refNo')) {
      setFormData(prev => ({
        ...prev,
        refNo: value,
        customer: {
          ...prev.customer,
          consumerNo: value
        }
      }));
      return;
    }

    if (section === 'customer' && field === 'category') {
      const isDomestic = isDomesticCategory(value);
      const kw = parseFloat(formData.system.capacityKw) || 0;
      const newSubsidy = isDomestic ? calculateSubsidy(kw, value) : 0;
      setFormData(prev => {
        const custCost = Number(prev.pricing.customerCost ?? prev.pricing.totalCost) || 0;
        const bCost = Number(prev.pricing.bankCost ?? prev.pricing.totalCost) || 0;
        const newCustNet = Math.max(0, custCost - newSubsidy);
        const annualUnits = Number(prev.system.energyPerYear) || (kw * 1200);
        const payback = calculatePayback(newCustNet, annualUnits, Number(prev.pricing.electricityTariff) || 8);
        return {
          ...prev,
          customer: { ...prev.customer, category: value },
          pricing: {
            ...prev.pricing,
            subsidyAmount: newSubsidy,
            afterSubsidyCost: newCustNet,
            bankNetCost: Math.max(0, bCost - newSubsidy),
            annualSavings: payback.annualSavings,
            paybackYears: payback.paybackYears
          }
        };
      });
      return;
    }

    if (section) {
      setFormData(prev => ({ ...prev, [section]: { ...prev[section], [field]: value } }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };
```

### 4. Customer Information Input Bindings (`src/components/QuotationFormView.jsx:615-690, 762-825`)
```jsx
// src/components/QuotationFormView.jsx:616-634 (Salutation & Name)
<select
  value={formData.customer.salutation || "Mr."}
  onChange={(e) => updateField('customer', 'salutation', e.target.value)}
>...</select>
<input
  type="text"
  value={formData.customer.name}
  onChange={(e) => updateField('customer', 'name', e.target.value)}
/>
// Lines 654-685: phone, email, addressLine1 use updateField('customer', '<field>', e.target.value)
// Lines 766-825: district, state, pinCode, category use updateField('customer', '<field>', e.target.value)
```

### 5. Electricity Information Input Bindings (`src/components/QuotationFormView.jsx:701-741`)
```jsx
// src/components/QuotationFormView.jsx:701-741
<input
  type="text"
  value={formData.customer.consumerNo || ''}
  onChange={(e) => updateField('customer', 'consumerNo', e.target.value)}
/>
<input
  type="text"
  value={formData.customer.connectedLoad ?? '0'}
  onChange={(e) => updateField('customer', 'connectedLoad', e.target.value)}
/>
<select
  value={formData.customer.phase}
  onChange={(e) => {
    updateField('customer', 'phase', e.target.value);
    updateField('system', 'phase', e.target.value);
  }}
>
```

### 6. Hardware Selection Handlers (`src/components/QuotationFormView.jsx:246-261, 994-1036`)
```javascript
// src/components/QuotationFormView.jsx:246-261 (Module Brand)
  const handleModuleBrandChange = (brand) => {
    const wattage = formData.system.panelWattage || 600;
    const desc = `Solar PV module: ${wattage}Wp TOPCon / Mono PERC DCR (${brand})`;
    const updatedBom = [...formData.bom];
    if (updatedBom[0]) {
      updatedBom[0] = { ...updatedBom[0], description: desc };
    }
    setFormData(prev => ({
      ...prev,
      system: { ...prev.system, moduleBrand: brand },
      bom: updatedBom
    }));
  };

// src/components/QuotationFormView.jsx:996-1005 (Inverter Brand)
  onChange={(e) => {
    const val = e.target.value.replace('{capacity}', formData.system.capacityKw);
    updateField('system', 'inverterBrand', val);
    const updatedBom = [...formData.bom];
    if (updatedBom[4]) {
      updatedBom[4].description = val;
      setFormData(prev => ({ ...prev, bom: updatedBom, system: { ...prev.system, inverterBrand: val } }));
    }
  }}
```

### 7. Capacity Change Handlers (`src/components/QuotationFormView.jsx:110-243`)
```javascript
// src/components/QuotationFormView.jsx:171-228
  const handleCapacityChange = (valStr) => {
    if (valStr === '') {
      setFormData(prev => ({ ...prev, system: { ...prev.system, capacityKw: '' } }));
      return;
    }
    const val = parseFloat(valStr);
    if (isNaN(val)) return;
    const isDomestic = isDomesticCategory(formData.customer?.category);
    const energy = calculateEnergyMetrics(val);
    const area = calculateArea(val);
    const subsidy = isDomestic ? calculateSubsidy(val, formData.customer?.category) : 0;
    const panelWattage = parseFloat(formData.system.panelWattage) || 600;
    const recommendedPanels = Math.max(1, Math.round((val * 1000) / panelWattage));
    const moduleBrand = formData.system.moduleBrand || 'Adani Solar';
    // Rewrites bom[i].description capacity strings and bom[0].qty
    setFormData(prev => ({
      ...prev,
      system: {
        ...prev.system,
        capacityKw: valStr,
        panelsCount: recommendedPanels,
        energyPerDay: energy.energyPerDay,
        energyPerMonth: energy.energyPerMonth,
        energyPerYear: energy.energyPerYear,
        areaRequired: area,
        areaSystemKw: `${val}kW`
      },
      pricing: {
        ...prev.pricing,
        subsidyAmount: subsidy,
        afterSubsidyCost: Math.max(0, (prev.pricing.customerCost ?? prev.pricing.totalCost) - subsidy),
        bankNetCost: Math.max(0, (prev.pricing.bankCost ?? prev.pricing.totalCost) - subsidy)
      },
      proposalTitle: `DETAILED TECHNO OFFER FOR THE SUPPLY OF ${val}KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM`,
      bom: updatedBom
    }));
  };
```

### 8. Quotation Save and Load Functions (`src/App.jsx:72-95, 138-166` & `src/services/firebase.js:43-90`)
```javascript
// src/App.jsx:72-76 (Initial load from localStorage)
  const [quotations, setQuotations] = useState(() => {
    try {
      const saved = localStorage.getItem('srimaan_solar_proposals_db');
      const list = saved ? JSON.parse(saved) : INITIAL_SAVED_QUOTATIONS;

// src/services/firebase.js:76-90 (Cloud Firestore save)
export const saveQuotationToCloud = async (quotation) => {
  if (!quotation || !quotation.id) return;
  try {
    const sanitized = sanitizeData({ ...quotation, updatedAt: new Date().toISOString() });
    const docRef = doc(db, 'quotations', String(quotation.id));
    await setDoc(docRef, sanitized, { merge: true });
    return { success: true };
  } catch (error) { ... }
};
```

### 9. `quotationAdapter.js` Transformation Function (`src/utils/quotationAdapter.js:122-210`)
```javascript
// src/utils/quotationAdapter.js:122-160, 186-207
export function convertToCustomerFormat(data) {
  if (!data) return { quotation: null, settings: srimaanCustomerSettings };
  const dcKw = parseFloat(data.system?.capacityKw) || 3.0;
  const panelWattage = parseFloat(data.system?.panelWattage) || 600;
  const panelCount = parseInt(data.system?.panelsCount) || Math.ceil((dcKw * 1000) / panelWattage);
  // ...
  const locParts = [
    data.customer?.address,
    data.customer?.district,
    data.customer?.state,
    data.customer?.pincode ? `- ${data.customer.pincode}` : ''
  ].filter(Boolean);
  const location = locParts.length > 0 ? locParts.join(', ') : 'Plot #112, Khammam, Telangana - 507001';
  // ...
  const quotation = {
    id: data.id || `quote-${consumerNo}`,
    quotationNumber: masterRefNo || consumerNo,
    masterRefNo: masterRefNo,
    sequenceNumber: seqNum,
    customer: {
      name: data.customer?.name || "Respected Client",
      phone: data.customer?.mobile || data.customer?.phone || "[REDACTED_FALLBACK]",
      email: data.customer?.email || "customer@example.com",
      location: location,
      consumerNumber: consumerNo,
      sanctionedLoad: `${dcKw} kW`,
      gridPhase: data.system?.phase || (dcKw > 5 ? "3-Phase (415V)" : "1-Phase (230V)"),
      roofType: data.customer?.roofType || "RCC Flat Concrete Terrace",
      // ...
    },
```

### 10. PDF Preview and Print Functions (`src/components/ProposalPreviewModal.jsx:129-140, 497-516`)
```javascript
// src/components/ProposalPreviewModal.jsx:129-139
  const masterRef = currentQuotation.masterRefNo || generateMasterRefNo(extractSequenceNumber(currentQuotation));
  const currentFileName = getExportFileName(formatMode, currentQuotation);

  const handlePrint = () => {
    const originalTitle = document.title;
    document.title = currentFileName;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1200);
  };
```

### 11. Relevant `useEffect` Hooks (`src/App.jsx:138-187`, `AdvanceReceiptView.jsx:86-88`, `GstInvoiceView.jsx:74-76`, `DiscomReportView.jsx:110-112`)
```javascript
// src/components/AdvanceReceiptView.jsx:86-88
  useEffect(() => {
    setReceiptData(getInitialState());
  }, [quotation?.id, quotation?.date, pricing.bankCost, pricing.totalCost, quotation?.masterRefNo]);

// src/components/DiscomReportView.jsx:110-112
  useEffect(() => {
    setDiscomData(getInitialState());
  }, [quotation?.id, quotation?.date, pricing.bankCost, pricing.totalCost, customer.name, customer.consumerNo]);
```

### 12. Standalone Build Configuration (`vite.config.js:1-11` & `scripts/bundle-standalone.js:1-31`)
```javascript
// vite.config.js:1-11
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173, host: true }
});
```
*(In `scripts/bundle-standalone.js:5-28`, `dist/index.html` asset `<link>` and `<script>` tags are regex-replaced with inline `<style>` and `<script type="module">` tags and saved as `dist/Srimaan_Solar_Quotation_Generator.html`.)*

---

## SECTION 13 — Final Technical Assessment

### A. Verified Current Architecture
The application is a React 19 + Vite 8 + Tailwind CSS v3 client-side Single Page Application (`AppContent` managing view switching between Dashboard, 4-Tab Quotation Form Editor, and Multi-Document A4 Preview/Print Engine) backed by dual persistence: synchronous browser `localStorage` and unauthenticated Firebase Cloud Firestore (`srimaanquotationgen`). It generates 5 output packages (7-page Bank Proposal, 5-page Customer Proposal via `quotationAdapter.js`, 1-page Advance Receipt, 1-page GST Invoice, and 3-page DISCOM Package + Excel export) using browser `@media print` and dynamic `document.title` PDF naming.

### B. Integration Readiness
**Classification: `Requires minor architectural preparation`**

**Verified Evidence:**
1. The quotation data model (`INITIAL_QUOTATION_DATA` / `newQuote`), calculation engine (`calculations.js`), and print document layers (`Page1..7`, `CustomerPage1..5`, `AdvanceReceiptView`, `GstInvoiceView`, `DiscomReportView`) are clean, decoupled React components that require zero visual or layout rewrites.
2. However, **5 minor architectural preparations** are strictly required before integrating Google Cloud Vision OCR:
   - **Backend Proxy & Auth**: No server runtime exists today; Google Cloud Vision cannot be called securely from the frontend, and `firestore.rules` is currently wide open (`allow read, write: if true`).
   - **Fix `quotationAdapter.js` Key Mismatches**: `address` vs `addressLine1`, `pincode` vs `pinCode`, `mobile` vs `phone`, `roofType` vs `rooftopType` must be aliased so OCR-filled fields render properly on Customer Pages 1–2.
   - **Atomic Multi-Field State Apply Handler**: `QuotationFormView` handlers use closure state (`formData`); OCR needs a single functional `setFormData(prev => ...)` updater that also clears stale customer mirror fields in `receipt`/`invoice`/`discom`.
   - **Catalog Handling for Inverter Brands**: `system.inverterBrand` uses a strict 7-item `<select>`; OCR requires brand-to-catalog matching + fallback handling.
   - **PII Compliance**: Guardrails must strip 12-digit Aadhaar numbers, PANs, and DOBs before persistence/logging.

### C. Minimum Required Changes
1. Deploy one authenticated HTTPS serverless endpoint (Vercel Serverless Function or Firebase Cloud Function) to call Google Cloud Vision in-memory, redact Aadhaar/PAN PII, structure fields, and enforce quotas/CORS.
2. Add OCR client/parser utilities (`ocrService.js`, `ocrParser.js`, `imageValidator.js`) and `<OcrAutoFillModal />` + `<OcrReviewTable />`.
3. Add an `"AI Auto-Fill"` trigger button and atomic `handleApplyOcrData` callback inside `QuotationFormView.jsx`.
4. Add fallback property aliases in `src/utils/quotationAdapter.js` (`addressLine1`, `pinCode`, `phone`, `rooftopType`).
5. Lock down `firestore.rules` and configure `.env` secrets on the server deployment (Vercel / Firebase).

### D. Existing Functionality That Must Be Preserved
- Full manual quotation entry and offline operation (`localStorage` + `@media print`) with zero network dependencies.
- Standalone `dist/Srimaan_Solar_Quotation_Generator.html` single-file build pipeline.
- Exact 70:30 statutory GST engine (`calculateGSTBreakdown`), Domestic-only PM Surya Ghar subsidy logic (`isDomesticCategory` / `calculateSubsidy`), and Bank vs Customer dual pricing isolation.
- All 5 A4 document print layouts, rubber seals, headers/footers, inline edits, and USC export filename conventions (`po-`, `c-`, `r-`, `gst-`, `discom-<uscno>`).
- Existing passing 201 system audit tests (`run-audits.js`) and 12 E2E suites (`audit-e2e.js`).

### E. Technical Risks and Blockers
1. **Open Firestore Security Rules (`allow read, write: if true`)**: Exposes uploaded/saved PII publicly unless secured with authentication prior to handling KYC identity documents.
2. **Inverter Catalog `<select>` Constraint**: Scanned inverter brands outside the 7 hardcoded `INVERTER_BRANDS` cannot be selected by the existing dropdown.
3. **Old Meter vs. New Net Meter Ambiguity**: A standalone photograph of an electricity meter nameplate cannot identify whether it belongs to `discom.oldMeter*` or `discom.newMeter*` without explicit user categorization.
4. **Sanctioned Load vs. Solar System Capacity Confusion**: Conflating EB Bill `connectedLoad` with `system.capacityKw` would silently corrupt BOM, subsidy, GST, and pricing.
5. **Standalone `file://` CORS Block**: An HTML file opened from local disk (`Origin: null`) cannot securely authenticate against a production OCR API unless the user runs on the hosted HTTPS URL (requiring graceful offline fallback messaging).

### F. Questions Requiring Owner Confirmation
1. **Hosting Platform for Backend OCR API**: Should the OCR API endpoint be hosted as a Vercel Serverless Function on the existing Vercel deployment (`ssquotabankgen.vercel.app`) or as a Firebase Cloud Function under project `srimaanquotationgen`?
2. **Staff Login Requirement**: Do you approve adding lightweight staff login (e.g., Firebase Email/Google sign-in for Srimaan Solar team members) to protect the Vision OCR API billing quota and secure Firestore customer records?
3. **Target Fields for Inverter/Meter Nameplates**: Since `QuotationFormView` has no fields for Inverter Serial Number or Old/New Meter Serial Numbers (those live only in `DiscomReportView`), should OCR from Inverter/Meter nameplates populate `discom.*` fields directly behind an explicit "Pre-fill DISCOM Technical Details" toggle, or stay strictly for Customer/Bill auto-fill at quotation time?
4. **Unlisted Inverter Brands**: When an inverter nameplate shows a brand outside the current 7-brand catalog (e.g., GoodWe, Fronius, Kirloskar), should we keep the dropdown read-only/advisory or allow a custom text entry option?
5. **Customer Address & PIN Fix Approval**: Do you approve fixing the existing field mismatch in `quotationAdapter.js` (`addressLine1` vs `address`, `pinCode` vs `pincode`, `phone` vs `mobile`) so scanned customer addresses and phone numbers actually render on the 5-page Customer Proposal?
6. **Father's Name (`customer.fatherName`) Extraction**: `quotationAdapter.js` supports `fatherName` (`S/o ...`), but `QuotationFormView` lacks an input box for it. Should Aadhaar back-side `C/O / S/O` extraction populate `customer.fatherName` or be omitted?

### G. Proposed Implementation Sequence (High-Level Roadmap)
1. **Phase 1 — Security & Prep**: Fix `quotationAdapter.js` address/phone/PIN field aliases; configure staff authentication and tighten `firestore.rules` (while preserving offline `localStorage` fallback).
2. **Phase 2 — Secure OCR Backend**: Create serverless endpoint with MIME/size validation, auth + rate-limiting, Google Cloud Vision text detection, immediate UIDAI Aadhaar/PAN redaction, and structured JSON formatting matching Section 10.
3. **Phase 3 — Normalization & Conflict Engine**: Build client-side `ocrParser.js` normalizing districts, states, PINs, USC numbers, connected loads, phases, tariff categories, and inverter catalog matches, plus automated unit tests in `scripts/audit-ocr.js`.
4. **Phase 4 — Review & Approval UI**: Build `OcrAutoFillModal.jsx` with document-type selector (explicitly distinguishing Old vs New Meter), image compression/preview, confidence badges, side-by-side conflict resolution, and non-blocking error/offline fallback.
5. **Phase 5 — Safe Atomic Form Wiring & Verification**: Connect `"AI Auto-Fill"` in `QuotationFormView.jsx` via atomic `setFormData` updater; run `run-audits.js`, `audit-e2e.js`, OCR tests, manual offline smoke tests, and `npm run build`.
