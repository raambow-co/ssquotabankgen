# SRIMAAN SOLAR QUOTATION GENERATOR — PHASE 1 STABILIZATION REPORT (BRICKS 1.4–1.9)

**Project:** Srimaan Solar Quotation Generator  
**Firebase Project ID:** `srimaanquotationgen`  
**Authorized Single-Admin UID:** `EfudOsKTcpeu9jEOfXsNKEOIdCI2`  
**Baseline Git Commit:** `41e7761` (`main`)  
**Status:** Code stabilization, regression audits, and production bundle build complete; **Firestore rules are NOT deployed to production** pending owner approval.

---

## 1. Executive Summary & Phase 1 Scope

This report documents the sequential execution and verification of **Bricks 1.4 through 1.9** following the completion of **Brick 1.2** (single-account Firebase Email/Password authentication UI and gate).

All changes stabilize database access control, offline/cloud persistence, master-to-customer format adaptation, shared customer metadata synchronization across sub-documents, and calculation isolation without altering document print layouts, GST 70:30 accounting formulas, PM Surya Ghar subsidy logic, Bank PO vs. Customer Quotation dual pricing, or introducing OCR functionality.

---

## 2. Safety Baseline & Repository State Assessment

Before implementing Bricks 1.4–1.9:
- `git status` confirmed the repository was on `main` (`41e7761`) with existing uncommitted Brick 1.2 changes (`src/App.jsx`, `src/components/Navbar.jsx`, `src/services/firebase.js`, `src/components/LoginView.jsx`, `AI_OCR_PRE_INTEGRATION_AUDIT.md`) preserved intact.
- Baseline audit scripts passed prior to Phase 1 modifications (`node scripts/run-audits.js`: 202/202; `node scripts/audit-e2e.js`: 12/12).
- No customer quotations or company settings in Cloud Firestore or `localStorage` were deleted, reset, or overwritten.

---

## 3. Brick 1.4 — Firestore Security Rules Analysis & Hardening

Inspection of `src/services/firebase.js` verified that the application accesses only two Firestore document paths:
1. `quotations/{quotationId}` — individual quotation records.
2. `settings/master` — singleton document storing company info, primary/secondary bank details, and master settings.

Publicly open rules in `firestore.rules` were replaced with strict single-UID authorization and an explicit default-deny catch-all:

```rules
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isAuthorizedAdmin() {
      return request.auth != null
        && request.auth.uid == 'EfudOsKTcpeu9jEOfXsNKEOIdCI2';
    }

    // Quotations collection (actual path: quotations/{quotationId})
    match /quotations/{quotationId} {
      allow read, write: if isAuthorizedAdmin();
    }

    // Master application settings singleton (actual path: settings/master)
    match /settings/master {
      allow read, write: if isAuthorizedAdmin();
    }

    // Deny all unspecified collections, subcollections, and paths by default
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Key protections verified in `firestore.rules`:
- Unauthenticated requests (`request.auth == null`) are denied on all paths.
- Authenticated users whose UID is not `EfudOsKTcpeu9jEOfXsNKEOIdCI2` are denied on all paths.
- Access under `settings` is narrowed to the exact singleton `settings/master` (no wildcard `settings/{docId}`).
- Unspecified collections and subcollections are explicitly denied (`allow read, write: if false`).

---

## 4. Firestore Rules Verification & Local Emulator Limitation

- **Automated Rule Structure & AST/Pattern Assertions:** Verified via `scripts/audit-phase1.js` (4/4 rule checks passed), confirming exact UID match, absence of `if true` wildcards, exact collection/document path scoping, and explicit catch-all deny.
- **Firebase Emulator Execution Status (Blocked by Host Environment):** Local `firebase emulators:start --only firestore` could not be executed in this workspace because **Java Runtime Environment (JRE) is not installed** on the host machine (`java -version` returned `Unable to locate a Java Runtime`). Additionally, Firebase CLI telemetry/configstore access outside the workspace sandbox encountered filesystem permission restrictions.
- **Gap Statement:** Runtime execution against the official Java Firestore Emulator and live Firestore production rule evaluation were **not** run automatically and remain part of the owner's pre/post-deployment verification checklist (Section 19).

---

## 5. Production Deployment Readiness & Owner Approval Command

Production rules were intentionally **not** deployed during Phase 1 stabilization. Once the owner approves the rules in `firestore.rules`, run:

```bash
firebase deploy --only firestore:rules --project srimaanquotationgen
```

---

## 6. Brick 1.5 — Authentication Gate & Cloud Subscription Lifecycle

Authentication and Firestore lifecycle hardening was implemented across `src/services/firebase.js` and `src/App.jsx`:

- **App-Level Gate (`src/App.jsx`):** `App` manages `authStatus` (`'initializing' | 'unauthenticated' | 'authorized' | 'unauthorized'`) via `subscribeAuthState`. `AppContent` mounts **only** when `authStatus === 'authorized' && isAuthorizedUser(authUser)`.
- **Firestore Service Guards (`src/services/firebase.js`):** Added `assertAuthorizedFirestoreAccess()` checking `isAuthorizedUser(auth.currentUser)`. All 6 exported Firestore operations (`subscribeQuotations`, `saveQuotationToCloud`, `deleteQuotationFromCloud`, `saveSettingsToCloud`, `subscribeSettings`, `seedInitialQuotationsIfEmpty`) fail closed before issuing network reads/writes if the current user is unauthenticated or unauthorized.
- **Listener Defense & Teardown (`src/App.jsx` & `src/services/firebase.js`):**
  - `subscribeQuotations` and `subscribeSettings` ignore callbacks if `isAuthorizedUser(auth.currentUser)` becomes false.
  - `AppContent`'s subscription `useEffect` returns a cleanup calling both `unsubscribeQuotes()` and `unsubscribeSettings()` on logout/unmount.
  - `LoginView` contains no public signup, Google sign-in, role management, or hardcoded passwords.

---

## 7. Fail-Safe Seeding & Conflict-Safe Offline Sync (`mergeQuotationsPreferNewer`)

- **Cache & Error Re-Seeding Guard:**
  - `subscribeQuotations` passes snapshot metadata `{ fromCache, empty }`.
  - `App.jsx` skips `seedInitialQuotationsIfEmpty` whenever `hadSubscriptionError` is true or `meta.fromCache` is true (`else if (isInitial && !meta.fromCache)`).
  - `seedInitialQuotationsIfEmpty` aborts without writing if `snapshotMeta.fromCache` is true, if `getDocs` returns `snapshot.metadata.fromCache`, or on any auth/network error.
- **Conflict-Safe Merge (`mergeQuotationsPreferNewer` in `src/services/firebase.js`):**
  - Preserves local edits flagged `_pendingCloudSync: true` when `safeTimestamp(local) >= safeTimestamp(cloud)` and queues them in `pendingToPush` for retry.
  - Preserves unsynced local-only records (`_pendingCloudSync: true`) missing from a cloud snapshot.
  - Accepts newer cloud versions when no local pending edit exists, and parses ISO timestamps, `DD/MM/YYYY` strings, `.toDate()`, and Firestore `{ seconds, nanoseconds }` timestamps via `safeTimestamp`.
  - `App.jsx` clears `_pendingCloudSync: false` once `saveQuotationToCloud` or `handleManualSyncAllToCloud` succeeds, and `saveQuotationToCloud` strips `_pendingCloudSync` before writing to Firestore.
  - Cloud settings arriving via `subscribeSettings` also synchronize into `localStorage` (`srimaan_company_settings`, `srimaan_bank_settings`, `srimaan_bank2_settings`, `srimaan_master_settings`).

---

## 8. `localStorage` Privacy & Standalone Distribution Caveats

- Per requirement, logging out does **not** delete saved quotations in `localStorage` (`srimaan_solar_proposals_db`) so offline/authenticated workflows remain uninterrupted.
- **Shared-Device Privacy Caveat:** Because `AppContent` hydrates initial state from `localStorage` immediately upon authorized login and retains quotations in `localStorage` after logout, browser storage on a shared device still contains the cached JSON copy after signing out. Clearing `localStorage` upon explicit user request or using a private/single-operator browser profile is recommended on shared hardware.
- **Standalone Bundle Compatibility:** `npm run build` continues to inline CSS/JS into `dist/Srimaan_Solar_Quotation_Generator.html` without external backend dependencies. Authentication relies on Firebase Auth (`browserLocalPersistence`) when online.

---

## 9. Brick 1.6 — Quotation Adapter Field Mapping & Schema Alignment

`src/utils/quotationAdapter.js` was aligned with the canonical master schema in `src/data/defaultData.js` and `src/components/QuotationFormView.jsx` while keeping backward compatibility for legacy documents:

| Concept | Canonical Source Path | Legacy Fallback Paths Supported | Target Path on Customer Format |
|---|---|---|---|
| Site Address | `customer.addressLine1` | `customer.address`, `addressLine2` | `customer.addressLine1`, `customer.address`, `customer.location` |
| PIN Code | `customer.pinCode` | `customer.pincode` | `customer.pinCode`, `customer.pincode` |
| Phone / Mobile | `customer.phone` | `customer.mobile` | `customer.phone`, `customer.mobile` |
| Rooftop Type | `customer.rooftopType` | `customer.roofType`, `system.rooftopType` | `customer.rooftopType`, `customer.roofType` |
| Connected Load | `customer.connectedLoad` | `customer.sanctionedLoad`, `customer.sanctionedLoadKw` | `customer.connectedLoad`, `customer.sanctionedLoad`, `customer.sanctionedLoadKw` |
| Electricity Tariff | `pricing.electricityTariff` | `pricing.tariffPerUnit` | `technical.tariff` |
| Salutation & Meta | `customer.salutation`, `customer.company`, `district`, `state`, `category`, `phase` | Defaults (`1-Phase (230V)` / `3-Phase (415V)`) | Forwarded on `quotation.customer` |

Crucially, `connectedLoad` is resolved independently of `system.capacityKw` (`dcKw`) and `technical.acInverterCapacityKw`.

---

## 10. Zero-Value Preservation (`0` kW Load, `₹0` Tariff/Subsidy/Cost, `0Wp` Wattage)

`pickNumber(fallback, ...candidates)` in `src/utils/quotationAdapter.js`, `src/utils/calculations.js` (`calculatePayback`), and `src/components/customerPages/CustomerPage3Financials.jsx` were hardened against truthiness coercion bugs:
- `panelWattage: 0`, `panelsCount: 0`, `customerCost: 0`, `bankCost: 0`, `subsidyAmount: 0`, `afterSubsidyCost: 0`, `energyPerYear: 0`, `annualSavings: 0`, and `connectedLoad: "0"` are preserved as `0` rather than silently reverting to `600`, `5`, `78000`, `3600`, or `8`.
- Fixed `calculatePayback` in `src/utils/calculations.js` so an explicit numeric `tariff = 0` is preserved (`0` savings) instead of falling back via `Number(tariff) || 8` to `₹8/unit`.
- Fixed `CustomerPage3Financials.jsx` so valid `0` values for `tariff`, `estimatedAnnualUnits`, and `estimatedAnnualSavings` render cleanly without default substitution.

---

## 11. Preview Component Consistency (`ProposalPreviewModal.jsx` & `CustomerPage1Cover.jsx`)

- **`src/components/ProposalPreviewModal.jsx`:** Updated `convertToCustomerFormat` and `bankQuotation` construction to read from reactive `currentQuotation` state (instead of stale `quotation` prop) so inline sub-document edits reflect consistently across previews.
- **`bankSubsidyVal` Non-Domestic Safeguard:** Changed `ProposalPreviewModal.jsx` fallback when `pricing.subsidyAmount === undefined` from unconditional `78000` to `isDomesticCategory(currentQuotation.customer?.category) ? 78000 : 0`.
- **`src/components/customerPages/CustomerPage1Cover.jsx`:** Normalized mobile display to avoid rendering a duplicate `+91 +91 ...` prefix when `customer.phone` already starts with `+`.

---

## 12. Brick 1.7 — Customer Data Synchronization Architecture (`src/utils/customerSync.js`)

Created `src/utils/customerSync.js` to synchronize genuinely shared customer fields between the master quotation and its `receipt`, `invoice`, and `discom` sub-documents without clobbering manual overrides or touching financial/technical fields:

- **Mappings Defined:**
  - `RECEIPT_CUSTOMER_FIELD_MAP`: `customerName`, `addressLine1`, `district`, `state`, `pinCode`, `mobile`, `email`, `consumerNo`
  - `INVOICE_CUSTOMER_FIELD_MAP`: `customerName`, `addressLine1`, `district`, `state`, `pinCode`, `mobile`, `consumerNo`
  - `DISCOM_CUSTOMER_FIELD_MAP`: `applicantName`, `uscNo`, `address`, `mobile`, `email`, `district`, `state`, `pinCode` (plus derived `distributionSection` when district changes)
- **Propagation Entry Points:** `syncMasterCustomerToSubDocuments(prevQuote, nextQuote)` is invoked in:
  - `src/components/QuotationFormView.jsx` (`getSyncedFormData`, save/generate, and all live preview actions)
  - `src/App.jsx` (`handleSaveQuotation` and `handleDuplicateQuotation`)

---

## 13. Sub-Document Manual Override Tracking & Legacy Document Compatibility

- When a user edits a shared customer field directly inside `AdvanceReceiptView`, `GstInvoiceView`, or `DiscomReportView`, `_manualOverrides[field] = true` is recorded on that sub-document object.
- Subsequent edits to master `customer.*` propagate only to non-overridden fields; overridden fields remain intact.
- **Legacy Ambiguity Safety:** For older saved quotations lacking a `_manualOverrides` map, `syncSubDocument` and `resolveSyncedCustomerField` only overwrite a sub-document field if it is empty or matches the previous master value (`prevMasterVal`). Any historical custom difference is safely preserved without modification.
- Clicking **Reset** in any sub-document resets `_manualOverrides: {}`, restoring automatic inheritance from the master quotation.

---

## 14. Advance Receipt, GST Invoice & DISCOM Report Synchronization Details

- **`src/components/AdvanceReceiptView.jsx`:** Resolves all 8 shared customer fields via `resolveSyncedCustomerField`, expands `useEffect` dependencies to track master `customer.*` and `quotation.refNo`, tracks `_manualOverrides` in `handleChange`, and clears `_manualOverrides: {}` in `handleReset`.
- **`src/components/GstInvoiceView.jsx`:** Resolves all 7 shared customer fields via `resolveSyncedCustomerField`, syncs `useEffect` with master primitives, tracks `_manualOverrides` in `handleChange`, and clears `_manualOverrides: {}` in `handleReset`.
- **`src/components/DiscomReportView.jsx`:** Resolves all 8 shared customer fields + `distributionSection` via `resolveSyncedCustomerField`, updates `getInitialState(initialDiscom)` so `handleReset()` rebuilds clean master defaults (`{ _manualOverrides: {} }`) rather than reading stale `initialDiscom`, and tracks `_manualOverrides` in `handleChange`. Note: Excel download in `DiscomReportView.jsx` continues serving the static `/DISCOM_REPORT.xlsx` template under dynamic filename `discom-<uscno>.xlsx` (`getExportFileName('discom', quotation)`).

---

## 15. Brick 1.8 — Calculation Engine & Field Isolation Verification

Verified by source inspection (`calculations.js`, `QuotationFormView.jsx`, `quotationAdapter.js`, `Page5.jsx`, `Page6.jsx`) and automated unit tests:
- **`customer.connectedLoad` Isolation:** Editing `connectedLoad` updates only `customer.connectedLoad` and never alters `system.capacityKw`, `panelsCount`, `panelWattage`, `subsidyAmount`, `bankCost`, `customerCost`, `afterSubsidyCost`, or GST breakdown.
- **Capacity vs. Panel Count & Wattage:** Changing `system.capacityKw` recalculates recommended panels (`Math.max(1, Math.round((kw * 1000) / panelWattage))`), energy yields (`kw * 4` /day, `kw * 1200` /year), and subsidy; editing `panelWattage` supports `'0'` and empty strings without jumping and recalculates `panelsCount` without overwriting negotiated turnkey prices.
- **Master Customer Edits:** Editing customer contact/address/USC fields updates references/filenames cleanly without mutating financial pricing totals.

---

## 16. Preservation of Statutory GST 70:30 Formula, Subsidy & Dual-Price Isolation

Confirmed intact across `calculations.js` and all document views:
- **Statutory EPC GST Bifurcation (`calculateGSTBreakdown`):** 70% Goods @ 5% GST (`2.5% CGST + 2.5% SGST`) + 30% Services @ 18% GST (`9% CGST + 9% SGST`), preserving benchmark tables (`₹2,25,000` and `₹4,10,000`) and exact `goodsTotal + servicesTotal === totalProjectCost`.
- **PM Surya Ghar Subsidy (`calculateSubsidy`):** `1 kW -> ₹30,000`, `2 kW -> ₹60,000`, `3+ kW -> ₹78,000` cap for domestic connections; `₹0` for commercial/industrial/institutional (`!isDomesticCategory(...)`).
- **Dual-Price Isolation:** Bank PO Proposal (`bankCost` / `Page5`–`Page6`) and Customer Proposal (`customerCost` / `CustomerPage1`–`CustomerPage3`) remain strictly isolated.

---

## 17. Brick 1.9 — Automated Audit Suites & Phase 1 Verification Results

All automated checks ran **after** the final source code edit with zero failures or skipped assertions:

| Suite Command | Scope | Result |
|---|---|---|
| `node scripts/run-audits.js` | Calculation engine, GST benchmark tables, currency/INR formatting, assets/logos, React component JSX import integrity, Firebase exports, USC export filenames | **202 / 202 PASSED** (0 failed) |
| `node scripts/audit-e2e.js` | 10 module brands, Bank PO vs Customer isolation, UNC ref mapping, GST invoices (`₹3,75,000`, `₹4,10,000`, `₹2,20,000`), Advance Receipt, wattage input flexibility, SBI/HDFC banks, DISCOM, Commercial subsidy=0, Firebase project ref, 5 USC filenames | **12 / 12 SECTIONS PASSED** |
| `node scripts/audit-phase1.js` | `firestore.rules` assertions, UID gating checks, `assertAuthorizedFirestoreAccess()` coverage, `mergeQuotationsPreferNewer`, canonical/legacy/zero `quotationAdapter` cases, `customerSync` sync + `_manualOverrides` + legacy ambiguity, `connectedLoad` isolation | **21 / 21 PASSED** (0 failed) |

---

## 18. Production Build & Standalone HTML Bundle Verification

Executed `npm run build` (`vite build && node scripts/bundle-standalone.js`) after final edits:
- `vite build`: **2,136 modules transformed** in `1.37s` (`dist/index.html`, `dist/assets/index-nHOwgl6o.css`, `dist/assets/index-CPre5Y6I.js`).
- `bundle-standalone.js`: **`✓ Successfully generated dist/Srimaan_Solar_Quotation_Generator.html`** (self-contained offline HTML distribution).

---

## 19. Manual Browser & Production Rules Verification Checklist (Pending Owner Action)

Because neither a Java Firestore Emulator nor an automated live Firebase browser session was executed against deployed production rules in this stabilization pass, the owner should perform the following checks when approving and deploying `firestore.rules`:

1. **Deploy Rules (after review):** Run `firebase deploy --only firestore:rules --project srimaanquotationgen`.
2. **Unauthorized Access Check:** Confirm unauthenticated client requests and any secondary test Firebase Auth account receive `permission-denied` on `quotations/*`, `settings/master`, and arbitrary collection paths.
3. **Authorized CRUD & Offline Reload Check:** Sign in with UID `EfudOsKTcpeu9jEOfXsNKEOIdCI2`, edit a customer field on an existing quotation, verify live sync in Bank/Customer/Receipt/Invoice/DISCOM previews, test overriding one field on the Receipt and confirming master updates preserve the override, refresh the browser, and test logout/login session restoration.

---

## 20. Pre-Integration Readiness Assessment for Google Cloud Vision OCR

**Readiness Verdict: READY FOR PHASE 2 (OCR INTEGRATION DESIGN & BACKEND SETUP)**

With Bricks 1.4–1.9 complete:
- **Database Security:** `firestore.rules` restricts Firestore access exclusively to the authorized owner UID once deployed.
- **Session & Listener Integrity:** All cloud operations fail closed until authorized; offline edits and server snapshots merge without silent overwrite.
- **Predictable State Target for OCR Mapping:** Canonical master fields (`customer.addressLine1`, `customer.pinCode`, `customer.phone`, `customer.rooftopType`, `customer.connectedLoad`, `customer.consumerNo`, `pricing.electricityTariff`) now cleanly propagate down to Customer Proposals, Advance Receipts, GST Invoices, and DISCOM reports via `quotationAdapter.js` and `customerSync.js`.
- **Remaining Prerequisite Before Enabling Production OCR:** Deploy the reviewed `firestore.rules` (`firebase deploy --only firestore:rules --project srimaanquotationgen`) and ensure Google Cloud Vision calls are routed through an authenticated backend/Cloud Function verifying Firebase ID tokens for `EfudOsKTcpeu9jEOfXsNKEOIdCI2` (never exposing GCP Vision API keys in client JS or the standalone HTML bundle).
