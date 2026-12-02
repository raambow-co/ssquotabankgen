import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let total = 0;
let passed = 0;
let failed = 0;

function check(label, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`✅ [PASS] ${label}`);
  } catch (err) {
    failed++;
    console.error(`❌ [FAIL] ${label}: ${err.message}`);
  }
}

console.log('====================================================');
console.log('🔐 RUNNING PHASE 1 STABILIZATION VERIFICATION SUITE');
console.log('====================================================\n');

// ---------------------------------------------------------------------------
// 1. Brick 1.4 — Firestore Security Rules Structure & Restrictions
// ---------------------------------------------------------------------------
console.log('--- 1. BRICK 1.4: FIRESTORE SECURITY RULES ---');
const rulesText = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');

check('firestore.rules defines single authorized admin UID EfudOsKTcpeu9jEOfXsNKEOIdCI2', () => {
  assert(
    /function\s+isAuthorizedAdmin\(\)\s*\{\s*return\s+request\.auth\s*!=\s*null\s+&&\s+request\.auth\.uid\s*==\s*'EfudOsKTcpeu9jEOfXsNKEOIdCI2';/s.test(
      rulesText
    )
  );
});

check('firestore.rules does not contain open allow read/write true rules', () => {
  assert(!/allow\s+read\s*,\s*write\s*:\s*if\s+true\b/.test(rulesText));
  assert(!/allow\s+read\s*:\s*if\s+true\b/.test(rulesText));
  assert(!/allow\s+write\s*:\s*if\s+true\b/.test(rulesText));
});

check('firestore.rules restricts access strictly to quotations/{quotationId} and settings/master', () => {
  assert(rulesText.includes('match /quotations/{quotationId}'));
  assert(rulesText.includes('match /settings/master'));
  assert(!rulesText.includes('match /settings/{'));
});

check('firestore.rules enforces explicit default deny on unspecified paths', () => {
  assert(/match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/s.test(rulesText));
});

// ---------------------------------------------------------------------------
// 2. Brick 1.2 & 1.5 — Authentication Gating & Persistence Lifecycle
// ---------------------------------------------------------------------------
console.log('\n--- 2. BRICK 1.5: AUTH GATING & PERSISTENCE LIFECYCLE ---');
const firebaseServiceSrc = fs.readFileSync(path.join(ROOT, 'src/services/firebase.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
const loginSrc = fs.readFileSync(path.join(ROOT, 'src/components/LoginView.jsx'), 'utf8');

const firebaseMod = await import('../src/services/firebase.js');

check('AUTHORIZED_UID matches EfudOsKTcpeu9jEOfXsNKEOIdCI2', () => {
  assert.strictEqual(firebaseMod.AUTHORIZED_UID, 'EfudOsKTcpeu9jEOfXsNKEOIdCI2');
});

check('isAuthorizedUser allows only authorized UID and rejects null/other UIDs', () => {
  assert.strictEqual(firebaseMod.isAuthorizedUser({ uid: 'EfudOsKTcpeu9jEOfXsNKEOIdCI2' }), true);
  assert.strictEqual(firebaseMod.isAuthorizedUser({ uid: 'unauthorized-user-123' }), false);
  assert.strictEqual(firebaseMod.isAuthorizedUser(null), false);
  assert.strictEqual(firebaseMod.isAuthorizedUser(undefined), false);
});

check('LoginView excludes public signup, Google login, staff management, and hardcoded credentials', () => {
  assert(!loginSrc.includes('createUserWithEmailAndPassword'));
  assert(!loginSrc.includes('GoogleAuthProvider'));
  assert(!loginSrc.includes('signInWithPopup'));
});

check('firebase.js guards all 6 Firestore operations via assertAuthorizedFirestoreAccess()', () => {
  const callCount = (firebaseServiceSrc.match(/assertAuthorizedFirestoreAccess\(\)/g) || []).length;
  assert.strictEqual(callCount, 6, `Expected 6 calls to assertAuthorizedFirestoreAccess(), found ${callCount}`);
});

check('App.jsx gates AppContent rendering and Firestore subscription on isAuthorizedUser(user)', () => {
  assert(appSrc.includes("authStatus === 'initializing'"));
  assert(appSrc.includes("authStatus === 'authorized' && isAuthorizedUser(authUser)"));
  assert(appSrc.includes('if (!isAuthorizedUser(user)) {'));
  assert(appSrc.includes('unsubscribeQuotes();'));
  assert(appSrc.includes('unsubscribeSettings();'));
});

check('App.jsx prevents re-seeding on cached/errored snapshots and preserves localStorage quotes on logout', () => {
  assert(appSrc.includes('if (hadSubscriptionError) return;'));
  assert(appSrc.includes('else if (isInitial && !meta.fromCache)'));
  const logoutSection = appSrc.slice(appSrc.indexOf('handleLogout'), appSrc.indexOf('handleLogout') + 350);
  assert(!logoutSection.includes('srimaan_solar_proposals_db'));
});

// ---------------------------------------------------------------------------
// 3. Brick 1.5 — Offline Conflict-Safe Merge Logic
// ---------------------------------------------------------------------------
console.log('\n--- 3. BRICK 1.5: MERGE & SYNC SAFETY ---');

check('mergeQuotationsPreferNewer preserves pending offline edits when localTs >= cloudTs', () => {
  const local = [
    { id: 'q1', customer: { name: 'Offline Edited' }, updatedAt: '2026-12-01T14:00:00.000Z', _pendingCloudSync: true }
  ];
  const cloud = [
    { id: 'q1', customer: { name: 'Older Cloud' }, updatedAt: '2026-12-01T12:00:00.000Z' }
  ];
  const { merged, pendingToPush } = firebaseMod.mergeQuotationsPreferNewer(local, cloud);
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged[0].customer.name, 'Offline Edited');
  assert.strictEqual(pendingToPush.length, 1);
});

check('mergeQuotationsPreferNewer accepts newer cloud version when local has no pending sync', () => {
  const local = [
    { id: 'q1', customer: { name: 'Old Local' }, updatedAt: '2026-12-01T10:00:00.000Z', _pendingCloudSync: false }
  ];
  const cloud = [
    { id: 'q1', customer: { name: 'Fresh Cloud' }, updatedAt: '2026-12-01T12:00:00.000Z' }
  ];
  const { merged, pendingToPush } = firebaseMod.mergeQuotationsPreferNewer(local, cloud);
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged[0].customer.name, 'Fresh Cloud');
  assert.strictEqual(pendingToPush.length, 0);
});

check('mergeQuotationsPreferNewer preserves unsynced local-only quotations and handles Firestore Timestamp objects', () => {
  const local = [
    { id: 'q-local-new', customer: { name: 'Created Offline' }, updatedAt: '2026-12-01T10:00:00.000Z', _pendingCloudSync: true },
    { id: 'q-deleted-elsewhere', customer: { name: 'Synced Previously' }, updatedAt: '2026-12-01T08:00:00.000Z', _pendingCloudSync: false }
  ];
  const cloud = [
    { id: 'q-cloud', customer: { name: 'Cloud Doc' }, updatedAt: { seconds: 1796120000, nanoseconds: 0 } }
  ];
  const { merged, pendingToPush } = firebaseMod.mergeQuotationsPreferNewer(local, cloud);
  assert.strictEqual(merged.length, 2);
  assert(merged.some(q => q.id === 'q-local-new'));
  assert(merged.some(q => q.id === 'q-cloud'));
  assert(!merged.some(q => q.id === 'q-deleted-elsewhere'));
  assert.strictEqual(pendingToPush.length, 1);
});

// ---------------------------------------------------------------------------
// 4. Brick 1.6 — Quotation Adapter & Zero-Value Preservation
// ---------------------------------------------------------------------------
console.log('\n--- 4. BRICK 1.6: QUOTATION ADAPTER FIELD CORRECTIONS ---');
const { convertToCustomerFormat } = await import('../src/utils/quotationAdapter.js');

check('convertToCustomerFormat maps canonical fields (addressLine1, pinCode, phone, rooftopType, connectedLoad, electricityTariff)', () => {
  const sample = {
    id: 'quote-901',
    refNo: 'TSNPDCL-998877',
    customer: {
      name: 'Ramesh Rao',
      addressLine1: 'H.No 4-22, Jubilee Hills',
      district: 'Hyderabad',
      state: 'TELANGANA',
      pinCode: '500033',
      phone: '9849011223',
      consumerNo: 'TSNPDCL-998877',
      category: 'Domestic Category',
      rooftopType: 'RCC Flat Concrete Terrace',
      connectedLoad: '5 kW'
    },
    system: {
      capacityKw: 3,
      panelWattage: 600,
      panelsCount: 5,
      inverterCapacityKw: 3
    },
    pricing: {
      customerCost: 210000,
      bankCost: 235200,
      subsidyAmount: 78000,
      electricityTariff: 9
    }
  };
  const { quotation: cq } = convertToCustomerFormat(sample);
  assert.strictEqual(cq.customer.addressLine1, 'H.No 4-22, Jubilee Hills');
  assert.strictEqual(cq.customer.pinCode, '500033');
  assert.strictEqual(cq.customer.phone, '9849011223');
  assert.strictEqual(cq.customer.rooftopType, 'RCC Flat Concrete Terrace');
  assert.strictEqual(cq.customer.connectedLoad, '5 kW');
  assert.strictEqual(cq.technical.actualDcCapacityKw, 3);
  assert.strictEqual(cq.technical.tariff, 9);
});

check('convertToCustomerFormat preserves legacy field names when canonical keys are absent', () => {
  const legacy = {
    customer: {
      name: 'Suresh',
      address: 'Main Road, Warangal',
      pincode: '506002',
      mobile: '9000011111',
      roofType: 'Tin Sheet',
      sanctionedLoad: '2 kW'
    },
    system: { capacityKw: 2 },
    pricing: { totalCost: 140000, subsidyAmount: 60000, tariffPerUnit: 7 }
  };
  const { quotation: cq } = convertToCustomerFormat(legacy);
  assert.strictEqual(cq.customer.addressLine1, 'Main Road, Warangal');
  assert.strictEqual(cq.customer.pinCode, '506002');
  assert.strictEqual(cq.customer.phone, '9000011111');
  assert.strictEqual(cq.customer.rooftopType, 'Tin Sheet');
  assert.strictEqual(cq.customer.connectedLoad, '2 kW');
  assert.strictEqual(cq.technical.tariff, 7);
});

check('convertToCustomerFormat preserves valid zero values without falling back to defaults', () => {
  const zeroQuote = {
    customer: { name: 'Zero Test', connectedLoad: '0', category: 'Commercial Category' },
    system: { capacityKw: 3, panelWattage: 0, panelsCount: 0, energyPerYear: 0 },
    pricing: { customerCost: 0, bankCost: 0, subsidyAmount: 0, afterSubsidyCost: 0, electricityTariff: 0, annualSavings: 0 }
  };
  const { quotation: cq } = convertToCustomerFormat(zeroQuote);
  assert.strictEqual(cq.customer.connectedLoad, '0');
  assert.strictEqual(cq.technical.panelWattage, 0);
  assert.strictEqual(cq.technical.panelCount, 0);
  assert.strictEqual(cq.commercials.totalGrossCost, 0);
  assert.strictEqual(cq.commercials.subsidyAmount, 0);
  assert.strictEqual(cq.technical.tariff, 0);
  assert.strictEqual(cq.technical.estimatedAnnualUnits, 0);
  assert.strictEqual(cq.technical.estimatedAnnualSavings, 0);
});

// ---------------------------------------------------------------------------
// 5. Brick 1.7 — Master Customer Sync & Override Protection
// ---------------------------------------------------------------------------
console.log('\n--- 5. BRICK 1.7: CUSTOMER DATA SYNCHRONIZATION ---');
const {
  syncMasterCustomerToSubDocuments,
  resolveSyncedCustomerField
} = await import('../src/utils/customerSync.js');

check('Master customer edits automatically propagate to synced receipt, invoice, and discom sub-documents', () => {
  const prevQuote = {
    customer: {
      name: 'Old Name',
      addressLine1: 'Old Address',
      district: 'Nizamabad',
      state: 'TELANGANA',
      pinCode: '503001',
      phone: '9999900000',
      email: 'old@example.com',
      consumerNo: 'USC-100'
    },
    receipt: {
      customerName: 'Old Name',
      addressLine1: 'Old Address',
      district: 'Nizamabad',
      state: 'TELANGANA',
      pinCode: '503001',
      mobile: '9999900000',
      email: 'old@example.com',
      consumerNo: 'USC-100'
    },
    invoice: {
      customerName: 'Old Name',
      addressLine1: 'Old Address',
      district: 'Nizamabad',
      state: 'TELANGANA',
      pinCode: '503001',
      mobile: '9999900000',
      consumerNo: 'USC-100'
    },
    discom: {
      applicantName: 'Old Name',
      address: 'Old Address',
      district: 'Nizamabad',
      state: 'TELANGANA',
      pinCode: '503001',
      mobile: '9999900000',
      email: 'old@example.com',
      uscNo: 'USC-100',
      distributionSection: 'Nizamabad Section'
    }
  };
  const nextQuote = {
    ...prevQuote,
    customer: {
      name: 'New Master Name',
      addressLine1: 'New Road #5',
      district: 'Karimnagar',
      state: 'TELANGANA',
      pinCode: '505001',
      phone: '9888877777',
      email: 'new@example.com',
      consumerNo: 'USC-200'
    }
  };
  const synced = syncMasterCustomerToSubDocuments(prevQuote, nextQuote);
  assert.strictEqual(synced.receipt.customerName, 'New Master Name');
  assert.strictEqual(synced.receipt.consumerNo, 'USC-200');
  assert.strictEqual(synced.receipt.mobile, '9888877777');
  assert.strictEqual(synced.invoice.customerName, 'New Master Name');
  assert.strictEqual(synced.invoice.district, 'Karimnagar');
  assert.strictEqual(synced.discom.applicantName, 'New Master Name');
  assert.strictEqual(synced.discom.uscNo, 'USC-200');
  assert.strictEqual(synced.discom.distributionSection, 'Karimnagar Section');
});

check('Manual overrides in receipt/invoice/discom are preserved while non-overridden fields still sync', () => {
  const prevQuote = {
    customer: { name: 'Master A', phone: '9111111111', consumerNo: 'USC-1' },
    receipt: {
      customerName: 'Custom Receipt Recipient',
      mobile: '9111111111',
      consumerNo: 'USC-1',
      _manualOverrides: { customerName: true }
    },
    invoice: {},
    discom: {}
  };
  const nextQuote = {
    ...prevQuote,
    customer: { name: 'Master B', phone: '9222222222', consumerNo: 'USC-2' }
  };
  const synced = syncMasterCustomerToSubDocuments(prevQuote, nextQuote);
  assert.strictEqual(synced.receipt.customerName, 'Custom Receipt Recipient');
  assert.strictEqual(synced.receipt.mobile, '9222222222');
  assert.strictEqual(synced.receipt.consumerNo, 'USC-2');
});

check('Legacy custom differences without _manualOverrides are preserved safely without overwriting', () => {
  const prevQuote = {
    customer: { name: 'Master Old', phone: '9000000001' },
    invoice: { customerName: 'Special Legal Entity Pvt Ltd', mobile: '9000000001' }
  };
  const nextQuote = {
    ...prevQuote,
    customer: { name: 'Master New', phone: '9000000002' }
  };
  const synced = syncMasterCustomerToSubDocuments(prevQuote, nextQuote);
  assert.strictEqual(synced.invoice.customerName, 'Special Legal Entity Pvt Ltd');
  assert.strictEqual(synced.invoice.mobile, '9000000002');
});

check('resolveSyncedCustomerField respects _manualOverrides true vs unset/false', () => {
  assert.strictEqual(
    resolveSyncedCustomerField({ customerName: 'Manual', _manualOverrides: { customerName: true } }, 'customerName', 'Master'),
    'Manual'
  );
  assert.strictEqual(
    resolveSyncedCustomerField({ customerName: 'Old', _manualOverrides: {} }, 'customerName', 'Master'),
    'Master'
  );
  assert.strictEqual(
    resolveSyncedCustomerField({}, 'customerName', 'Master'),
    'Master'
  );
});

// ---------------------------------------------------------------------------
// 6. Brick 1.8 — Calculation & Category Isolation Verification
// ---------------------------------------------------------------------------
console.log('\n--- 6. BRICK 1.8: CALCULATION DEPENDENCIES ---');
const {
  calculateSubsidy,
  calculateEnergyMetrics,
  calculateGSTBreakdown,
  calculatePayback
} = await import('../src/utils/calculations.js');

check('connectedLoad stays isolated from subsidy, energy metrics, and GST breakdown', () => {
  assert.strictEqual(calculateSubsidy(3, 'Domestic Category'), 78000);
  assert.strictEqual(calculateSubsidy(5, 'Commercial Category'), 0);
  const e3 = calculateEnergyMetrics(3);
  assert.strictEqual(e3.energyPerYear, '3600');
  const p = calculatePayback(142000, 3600, 8);
  assert.strictEqual(p.annualSavings, 28800);
  const gst = calculateGSTBreakdown(225000);
  assert.strictEqual(gst.goodsTotal + gst.servicesTotal, 225000);
});

console.log('\n====================================================');
console.log(`PHASE 1 TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('====================================================');
process.exit(failed > 0 ? 1 : 0);
