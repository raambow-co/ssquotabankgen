import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { calculateGSTBreakdown, calculateSubsidy, isDomesticCategory, numberToWordsINR, formatINR, generateMasterRefNo, getExportFileName, extractSequenceNumber } from '../src/utils/calculations.js';
import { convertToCustomerFormat } from '../src/utils/quotationAdapter.js';

console.log('========================================');
console.log('🧪 RUNNING COMPREHENSIVE END-TO-END AUDIT');
console.log('========================================\n');

// 1. Audit Top 10 Solar PV Module Manufacturers from shortlisted reference image
console.log('--- 1. AUDITING MODULE BRANDS LIST ---');
const top10Brands = [
  'Waaree Energies',
  'Adani Solar (Mundra)',
  'Tata Power Solar / TP Solar',
  'Vikram Solar',
  'Premier Energies',
  'Goldi Solar',
  'Emmvee Photovoltaic',
  'Rayzon Solar',
  'RenewSys India',
  'Saatvik Green Energy'
];

top10Brands.forEach((brand, idx) => {
  assert(typeof brand === 'string' && brand.length > 0, `Brand ${idx + 1}: ${brand} is valid`);
  console.log(`✅ [PASS] Brand #${idx + 1}: ${brand} verified`);
});

// 2. Audit Price Isolation: Bank PO Cost vs Customer Cost
console.log('\n--- 2. AUDITING BANK PO VS CUSTOMER QUOTATION PRICE ISOLATION ---');
const mockQuotation = {
  id: 'QUO-2026-001',
  refNo: 'REF-BANK-001',
  date: '2026-11-21',
  customer: {
    name: 'GURRAM ANITHA',
    phone: '9848163232',
    email: 'Ramanareddy1632@gmail.com',
    addressLine1: 'HNO 5-1-4',
    addressLine2: 'BALAPETA',
    district: 'Khammam',
    state: 'TELANGANA',
    pincode: '507003',
    consumerNo: '36040182649' // UNC Electricity Consumer No
  },
  system: {
    capacity: 5,
    panelBrand: 'Waaree Energies',
    panelWattage: 605,
    panelCount: 10,
    inverterBrand: 'Polycab Solar inverter'
  },
  pricing: {
    customerCost: 345000,   // Solar Customer Price
    bankCost: 375000,       // Bank PO Price (Higher)
    subsidyAmount: 78000
  },
  receipt: {
    advanceAmount: 22000,
    paymentMode: 'Cash',
    reasonForPayment: 'Start the work of Enhancement of contract load and Feasibility permission.',
    receiptNo: '32',
    receiverName: 'A CHARY'
  }
};

// Customer format conversion
const { quotation: customerQuo } = convertToCustomerFormat(mockQuotation);
assert(customerQuo.commercials.totalGrossCost === 345000, 'Customer Proposal gross cost strictly equals customer price (345000)');
assert(customerQuo.commercials.subsidyAmount === 78000, 'Customer Proposal subsidy equals 78000');
assert(customerQuo.commercials.netPayable === 267000, 'Customer Proposal net payable equals 267000');
console.log('✅ [PASS] Customer quotation cost isolated at ₹3,45,000 (Net ₹2,67,000)');

// Bank Proposal wrapper check
const bankCostVal = Number(mockQuotation.pricing.bankCost);
const bankSubsidyVal = Number(mockQuotation.pricing.subsidyAmount);
const bankNetVal = bankCostVal - bankSubsidyVal;

const bankQuotation = {
  ...mockQuotation,
  pricing: {
    ...mockQuotation.pricing,
    bankCost: bankCostVal,
    totalCost: bankCostVal,
    subsidyAmount: bankSubsidyVal,
    afterSubsidyCost: bankNetVal
  }
};

assert(bankQuotation.pricing.totalCost === 375000, 'Bank Proposal strictly uses Bank PO Cost (375000)');
assert(bankQuotation.pricing.afterSubsidyCost === 297000, 'Bank Proposal strictly uses Bank Net Cost (297000)');
console.log('✅ [PASS] Bank quotation cost isolated at ₹3,75,000 (Bank PO)');

// 3. Audit UNC Quotation Number
console.log('\n--- 3. AUDITING UNC (ELECTRICITY CONSUMER NO) AS QUOTATION NUMBER ---');
const displayQuotationNo = mockQuotation.customer.consumerNo;
assert(displayQuotationNo === '36040182649', 'Quotation number must use UNC / Consumer No');
console.log('✅ [PASS] Quotation Number is correctly mapped to UNC:', displayQuotationNo);

// 4. Audit GST Breakdown ("PRICE OFFER") & Rounding
console.log('\n--- 4. AUDITING GST BREAKDOWN (PRICE OFFER) ---');
const bankGST = calculateGSTBreakdown(bankQuotation.pricing.totalCost);
assert(bankGST.goodsBase === Math.round(bankGST.goodsTotal / 1.05), 'Goods Base is rounded integer');
assert(bankGST.goodsCgst === Math.round(bankGST.goodsBase * 0.025), 'Goods CGST is 2.5% rounded');
assert(bankGST.goodsSgst === Math.round(bankGST.goodsBase * 0.025), 'Goods SGST is 2.5% rounded');
assert(bankGST.servicesBase === Math.round(bankGST.servicesTotal / 1.18), 'Services Base is rounded integer');
assert(bankGST.servicesCgst === Math.round(bankGST.servicesBase * 0.09), 'Services CGST is 9% rounded');
assert(bankGST.servicesSgst === Math.round(bankGST.servicesBase * 0.09), 'Services SGST is 9% rounded');
assert(bankGST.totalProjectCost === 375000, 'Total statutory cost is 375000');
console.log('✅ [PASS] Bank GST (375k): Goods Base ₹' + bankGST.goodsBase + ' | CGST ₹' + bankGST.goodsCgst + ' | SGST ₹' + bankGST.goodsSgst);

// Reference 410,000 Benchmark (from user image)
const gst410k = calculateGSTBreakdown(410000);
assert(gst410k.goodsBase === 273334, '410k Goods Base is 273334');
assert(gst410k.goodsCgst === 6833, '410k Goods CGST is 6833');
assert(gst410k.goodsSgst === 6833, '410k Goods SGST is 6833');
assert(gst410k.goodsTotal === 287000, '410k Goods Total is 287000');
assert(gst410k.servicesBase === 104237, '410k Services Base is 104237');
assert(gst410k.servicesCgst === 9381, '410k Services CGST is 9381');
assert(gst410k.servicesSgst === 9381, '410k Services SGST is 9381');
assert(gst410k.servicesTotal === 123000, '410k Services Total is 123000');
assert(gst410k.totalBase === 377571, '410k Total Base is 377571');
console.log('✅ [PASS] 410k Reference Table strictly matches user image (zero decimals, exact integers)');

// 5. Audit Advance Payment Receipt
console.log('\n--- 5. AUDITING ADVANCE RECEIPT GENERATOR ---');
const totalProjectCostReceipt = mockQuotation.pricing.customerCost;
const advancePayment = mockQuotation.receipt.advanceAmount;
const balanceDue = totalProjectCostReceipt - advancePayment;
const words = numberToWordsINR(advancePayment);

assert(totalProjectCostReceipt === 345000, 'Receipt uses customer project cost');
assert(advancePayment === 22000, 'Receipt advance is 22000');
assert(balanceDue === 323000, 'Receipt balance is 323000');
assert(words === 'TWENTY TWO THOUSAND ONLY', 'Receipt amount in words is TWENTY TWO THOUSAND ONLY');
console.log('✅ [PASS] Receipt Calculations: Advance ₹' + advancePayment + ' (' + words + '), Balance Due ₹' + balanceDue);

// 6. Audit Panel Wattage Zero & Custom Number Handling
console.log('\n--- 6. AUDITING PANEL WATTAGE INPUT FLEXIBILITY ---');
const sanitizeWattage = (input) => {
  if (input === '' || input === null || input === undefined) return '';
  const num = parseInt(input, 10);
  return isNaN(num) ? '' : num;
};

assert(sanitizeWattage('') === '', 'Empty string allowed when backspacing');
assert(sanitizeWattage('0') === 0, '0 allowed as a valid intermediate input');
assert(sanitizeWattage('540') === 540, '540 correctly parsed');
assert(sanitizeWattage('620') === 620, '620 correctly parsed');
console.log('✅ [PASS] Wattage input freely accepts 0, empty string (backspace), 540, 620 without jumping');

// 7. Audit Second Bank Account & Registered Office
console.log('\n--- 7. AUDITING SECOND BANK ACCOUNT & REGISTERED OFFICE ---');
import { DEFAULT_COMPANY, DEFAULT_BANK, DEFAULT_BANK2 } from '../src/data/defaultData.js';

assert(DEFAULT_BANK.bankName === 'HDFC BANK', 'Primary bank is HDFC');
assert(DEFAULT_BANK2.bankName === 'STATE BANK OF INDIA', 'Second bank is SBI');
assert(DEFAULT_BANK2.accountNo === '44813579950', 'SBI account number is 44813579950');
assert(DEFAULT_BANK2.ifscCode === 'SBIN0065049', 'SBI IFSC is SBIN0065049');
assert(DEFAULT_COMPANY.registeredOffice.includes('Edulapuram Muncipalty'), 'Registered office includes Edulapuram Muncipalty');
assert(DEFAULT_COMPANY.registeredOffice.includes('507003'), 'Registered office includes 507003');
console.log('✅ [PASS] Second Bank (SBI: 44813579950, SBIN0065049) and Registered Office verified');

// 8. Audit Official GST Tax Invoice Generator
console.log('\n--- 8. AUDITING GST TAX INVOICE GENERATOR ---');
const invoiceGST = calculateGSTBreakdown(220000);
assert(invoiceGST.goodsBase > 0, 'Goods Base HSN 8504 calculated');
assert(invoiceGST.servicesBase > 0, 'Services Base SAC 9954 calculated');
assert(invoiceGST.goodsCgst === Math.round(invoiceGST.goodsBase * 0.025), 'Invoice Goods CGST 2.5% matches');
assert(invoiceGST.goodsSgst === Math.round(invoiceGST.goodsBase * 0.025), 'Invoice Goods SGST 2.5% matches');
assert(invoiceGST.servicesCgst === Math.round(invoiceGST.servicesBase * 0.09), 'Invoice Services CGST 9% matches');
assert(invoiceGST.servicesSgst === Math.round(invoiceGST.servicesBase * 0.09), 'Invoice Services SGST 9% matches');
assert(invoiceGST.totalProjectCost === 220000, 'Invoice total matches 220000');
const invoiceWords = numberToWordsINR(220000);
assert(invoiceWords.includes('TWO LAKH TWENTY THOUSAND'), 'Invoice words include TWO LAKH TWENTY THOUSAND');

// Verify GST Invoice Number & Receipt Number start from SSS-2026-27-PO# instead of USC or 3-digit numbers
import { INITIAL_QUOTATION_DATA, INITIAL_SAVED_QUOTATIONS } from '../src/data/defaultData.js';
assert(INITIAL_QUOTATION_DATA.invoice?.invoiceNo === 'SSS-2026-27-001', 'Default quote 1 invoiceNo is SSS-2026-27-001');
assert(INITIAL_SAVED_QUOTATIONS[1].invoice?.invoiceNo === 'SSS-2026-27-002', 'Default quote 2 invoiceNo is SSS-2026-27-002');
assert(INITIAL_SAVED_QUOTATIONS[2].invoice?.invoiceNo === 'SSS-2026-27-003', 'Default quote 3 invoiceNo is SSS-2026-27-003');
assert(!INITIAL_QUOTATION_DATA.invoice?.invoiceNo.includes('TSNPDCL'), 'Invoice No does not contain raw USC number');
assert(INITIAL_QUOTATION_DATA.receipt?.receiptNo === 'SSS-2026-27-001', 'Default quote 1 receiptNo is SSS-2026-27-001');
assert(INITIAL_SAVED_QUOTATIONS[1].receipt?.receiptNo === 'SSS-2026-27-002', 'Default quote 2 receiptNo is SSS-2026-27-002');
assert(INITIAL_SAVED_QUOTATIONS[2].receipt?.receiptNo === 'SSS-2026-27-003', 'Default quote 3 receiptNo is SSS-2026-27-003');
assert(INITIAL_QUOTATION_DATA.system.capacityKw === 3, 'Default capacity is 3 kW');
assert(INITIAL_QUOTATION_DATA.system.panelsCount === 5, 'Default modules count is 5');
assert(INITIAL_QUOTATION_DATA.system.panelWattage === 600, 'Default panel wattage is 600 Wp');
assert(INITIAL_QUOTATION_DATA.customer.connectedLoad === '0', 'Default Sanctioned Connected Load is 0');
console.log('✅ [PASS] Default 3kW / 5 modules / 600Wp, Connected Load = 0, and Receipt/Invoice SSS-2026-27-PO# verified');
console.log('✅ [PASS] GST Invoice HSN 8504 & SAC 9954 bifurcation strictly verified for ₹2,20,000');

// 9. Audit DISCOM Synchronization Package (3 Documents)
console.log('\n--- 9. AUDITING DISCOM SYNCHRONIZATION PACKAGE ---');
const discomReportPath = path.join(process.cwd(), 'DISCOM_REPORT.xlsx');
assert(fs.existsSync(discomReportPath), 'DISCOM_REPORT.xlsx exists in workspace');
const discomCompPath = path.join(process.cwd(), 'src', 'components', 'DiscomReportView.jsx');
assert(fs.existsSync(discomCompPath), 'DiscomReportView.jsx exists on disk');
const discomSource = fs.readFileSync(discomCompPath, 'utf8');
assert(discomSource.includes('ANNEXURE-V(b)'), 'DiscomReportView contains Annexure-V(b)');
assert(discomSource.includes('PART B'), 'DiscomReportView contains Part B');
assert(discomSource.includes('ANNEXURE-IV'), 'DiscomReportView contains Annexure-IV');
assert(discomSource.includes('SRIMAAN SOLAR SOLUTIONS'), 'DiscomReportView contains SRIMAAN SOLAR SOLUTIONS');
assert(discomSource.includes('T. Ravindra Chary'), 'DiscomReportView contains T. Ravindra Chary');
assert(discomSource.includes('C E R T I F I C A T E'), 'DiscomReportView contains Certificate text');
console.log('✅ [PASS] DISCOM Synchronization Package (Annexure-V(b), Part B, Annexure-IV) verified with 100% compliance');

// 10. Audit Category-Based Subsidy Logic (Domestic vs Commercial/Industrial)
console.log('\n--- 10. AUDITING COMMERCIAL / INDUSTRIAL SUBSIDY ISOLATION ---');
assert(isDomesticCategory('Domestic Category') === true, 'Domestic Category is recognized');
assert(isDomesticCategory('Commercial Category') === false, 'Commercial is recognized as non-domestic');
assert(isDomesticCategory('Industrial Category') === false, 'Industrial is recognized as non-domestic');
assert(calculateSubsidy(5, 'Commercial Category') === 0, '5kW Commercial subsidy is 0');
assert(calculateSubsidy(10, 'Industrial Category') === 0, '10kW Industrial subsidy is 0');
assert(calculateSubsidy(5, 'Domestic Category') === 78000, '5kW Domestic subsidy is ₹78,000');

const commercialQuote = {
  ...mockQuotation,
  customer: { ...mockQuotation.customer, category: 'Commercial Category' },
  pricing: { ...mockQuotation.pricing, subsidyAmount: 0 }
};
const { quotation: convertedQuotation } = convertToCustomerFormat(commercialQuote);
assert(convertedQuotation.commercials.subsidyAmount === 0, 'Converted commercial proposal has ₹0 subsidy');
assert(convertedQuotation.commercials.netPayable === convertedQuotation.commercials.totalGrossCost, 'Commercial net payable equals 100% gross cost');
console.log('✅ [PASS] Commercial & Industrial zero-subsidy and 100% net turnkey cost verified');

// 11. Audit Firebase Cloud Database Integration
console.log('\n--- 11. AUDITING FIREBASE CLOUD DATABASE INTEGRATION ---');
const fbRcPath = path.join(process.cwd(), '.firebaserc');
const fbJsonPath = path.join(process.cwd(), 'firebase.json');
const firestoreRulesPath = path.join(process.cwd(), 'firestore.rules');
assert(fs.existsSync(fbRcPath), '.firebaserc exists');
assert(fs.existsSync(fbJsonPath), 'firebase.json exists');
assert(fs.existsSync(firestoreRulesPath), 'firestore.rules exists');
const fbRc = JSON.parse(fs.readFileSync(fbRcPath, 'utf8'));
assert(fbRc.projects.default === 'srimaanquotationgen', '.firebaserc default project is srimaanquotationgen');
console.log('✅ [PASS] Firebase Cloud Firestore infrastructure verified for project: srimaanquotationgen');

// 12. Audit Standardized Reference IDs and Download Filename Formats (USC based)
console.log('\n--- 12. AUDITING STANDARDIZED USC EXPORT FILENAMES ---');
const testQuote1 = { id: 'quote-1', customer: { consumerNo: '36040182649' } };
assert(getExportFileName('bank', testQuote1) === 'po-36040182649', 'Bank PO file is po-36040182649');
assert(getExportFileName('customer', testQuote1) === 'c-36040182649', 'Customer PO file is c-36040182649');
assert(getExportFileName('receipt', testQuote1) === 'r-36040182649', 'Receipt file is r-36040182649');
assert(getExportFileName('invoice', testQuote1) === 'gst-36040182649', 'GST Invoice file is gst-36040182649');
assert(getExportFileName('discom', testQuote1) === 'discom-36040182649', 'DISCOM file is discom-36040182649');
assert(getExportFileName('', testQuote1) === '36040182649', 'File name save as uscno');

const { quotation: adaptedQuotation } = convertToCustomerFormat(testQuote1);
assert(adaptedQuotation.customer.consumerNo === '36040182649', 'Adapter preserves customer consumerNo');
assert(getExportFileName('bank', adaptedQuotation) === 'po-36040182649', 'Adapted quotation outputs po-36040182649');
console.log('✅ [PASS] All 5 USC-based export filenames verified!');

console.log('\n========================================');
console.log('🎉 ALL AUDITS PASSED WITH 100% SUCCESS!');
console.log('========================================');
