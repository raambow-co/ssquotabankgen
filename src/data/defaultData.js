export const TELANGANA_DISTRICTS = [
  "Nizamabad", "Khammam", "Hyderabad", "Medchal-Malkajgiri", "Rangareddy",
  "Warangal Urban", "Warangal Rural", "Karimnagar", "Nalgonda", "Suryapet",
  "Mahabubnagar", "Bhadradri Kothagudem", "Sangareddy", "Siddipet", "Mancherial",
  "Adilabad", "Jagtial", "Peddapalli", "Kamareddy", "Yadadri Bhuvanagiri",
  "Wanaparthy", "Nagarkurnool", "Jogulamba Gadwal", "Narayanpet", "Vikarabad",
  "Medak", "Jangaon", "Jayashankar Bhupalpally", "Mulugu", "Mahabubabad",
  "Rajanna Sircilla", "Komaram Bheem Asifabad", "Nirmal"
];

export const ANDHRA_DISTRICTS = [
  "Visakhapatnam", "Vijayawada (NTR)", "Guntur", "Tirupati", "Nellore",
  "Kurnool", "Anantapur", "Kakinada", "Eluru", "Kadapa", "Rajahmundry",
  "Srikakulam", "Vizianagaram", "Prakasam", "Chittoor"
];

export const STATES_LIST = [
  "TELANGANA", "ANDHRA PRADESH", "KARNATAKA", "TAMIL NADU", "MAHARASHTRA", "ODISHA", "MADHYA PRADESH"
];

export const CAPACITY_PRESETS = [
  { kw: 1, panels: 2, phase: "Single Phase (1-Phase 230V)", cost: 95000, bankCost: 110000, subsidy: 30000, daily: 4, monthly: 120, annual: 1200, area: "80 TO 100" },
  { kw: 2, panels: 4, phase: "Single Phase (1-Phase 230V)", cost: 180000, bankCost: 205000, subsidy: 60000, daily: 8, monthly: 240, annual: 2400, area: "160 TO 200" },
  { kw: 3, panels: 5, phase: "Single Phase (1-Phase 230V)", cost: 260000, bankCost: 295000, subsidy: 78000, daily: 12, monthly: 360, annual: 3600, area: "240 TO 300" },
  { kw: 4, panels: 8, phase: "Single Phase (1-Phase 230V)", cost: 340000, bankCost: 385000, subsidy: 78000, daily: 16, monthly: 480, annual: 4800, area: "320 TO 400" },
  { kw: 5, panels: 10, phase: "Single Phase (1-Phase 230V)", cost: 420000, bankCost: 475000, subsidy: 78000, daily: 20, monthly: 600, annual: 6000, area: "400 TO 500" },
  { kw: 6, panels: 12, phase: "Three Phase (3-Phase 415V)", cost: 500000, bankCost: 565000, subsidy: 78000, daily: 24, monthly: 720, annual: 7200, area: "480 TO 600" },
  { kw: 8, panels: 16, phase: "Three Phase (3-Phase 415V)", cost: 650000, bankCost: 735000, subsidy: 78000, daily: 32, monthly: 960, annual: 9600, area: "640 TO 800" },
  { kw: 10, panels: 20, phase: "Three Phase (3-Phase 415V)", cost: 790000, bankCost: 890000, subsidy: 78000, daily: 40, monthly: 1200, annual: 12000, area: "800 TO 1000" },
  { kw: 15, panels: 30, phase: "Three Phase (3-Phase 415V)", cost: 1150000, bankCost: 1290000, subsidy: 78000, daily: 60, monthly: 1800, annual: 18000, area: "1200 TO 1500" },
  { kw: 20, panels: 40, phase: "Three Phase (3-Phase 415V)", cost: 1480000, bankCost: 1650000, subsidy: 78000, daily: 80, monthly: 2400, annual: 24000, area: "1600 TO 2000" }
];

export const MODULE_BRANDS = [
  "Waaree Energies",
  "Adani Solar (Mundra)",
  "Tata Power Solar / TP Solar",
  "Vikram Solar",
  "Premier Energies",
  "Goldi Solar",
  "Emmvee Photovoltaic",
  "Rayzon Solar",
  "RenewSys India",
  "Saatvik Green Energy"
];

export const MODULE_WATTAGE_PRESETS = [540, 545, 550, 575, 580, 600, 620, 650];

export const INVERTER_BRANDS = [
  "{capacity} KW inverter (Polycab Solar inverter)",
  "{capacity} KW On-Grid Inverter (Growatt Solar Inverter with WiFi)",
  "{capacity} KW On-Grid Inverter (Havells Enviro Solar Inverter)",
  "{capacity} KW Grid-Tied Inverter (Sungrow String Inverter)",
  "{capacity} KW Solar Grid Inverter (Solis 5G Inverter)",
  "{capacity} KW High Efficiency Inverter (Deye Grid-Tied Inverter)",
  "{capacity} KW Inverter (Luminous Solar Grid-Tied Inverter)"
];

export const STRUCTURE_OPTIONS = [
  "GI Module 7FT/6FT Mounting structure Designed Wind Load Resistance: 180Kmph, Hotdip Legs And G.I Rafter/Periling (AS PER SITE REQUIRMENT…BASIC AND HEIGHT )",
  "Standard HDG Basic Rooftop Mounting Structure (180 Kmph Wind Load Resistance)",
  "Elevated GI Super Structure (Height 6FT to 8FT Walkable Rooftop)",
  "Custom Elevated Heavy-Duty Hot Dip Galvanized Structure"
];

export const DEFAULT_BOM = (capacity = 3, inverterBrand = null, moduleBrand = null, structureType = null, panelWattage = 600) => [
  {
    id: 1,
    sr: 1,
    description: moduleBrand
      ? (moduleBrand.includes('Wp') || moduleBrand.includes('Watt') ? moduleBrand : `Solar PV module: ${panelWattage}Wp TOPCon / Mono PERC DCR (${moduleBrand})`)
      : `Solar PV module: ${panelWattage}Wp TOPCon / Mono PERC DCR (Adani Solar, DCR Module)`,
    qty: "1SET"
  },
  {
    id: 2,
    sr: 2,
    description: structureType || "GI Module 7FT/6FT Mounting structure Designed Wind Load Resistance: 180Kmph, Hotdip Legs And G.I Rafter/Periling (AS PER SITE REQUIRMENT…BASIC AND HEIGHT )",
    qty: "1"
  },
  {
    id: 3,
    sr: 3,
    description: `${capacity}KW ACDB`,
    qty: "1"
  },
  {
    id: 4,
    sr: 4,
    description: "MC4 Connectors",
    qty: "2"
  },
  {
    id: 5,
    sr: 5,
    description: inverterBrand || `${capacity} KW inverter (Polycab Solar inverter)`,
    qty: "1"
  },
  {
    id: 6,
    sr: 6,
    description: `${capacity}KW DCDB`,
    qty: "1"
  },
  {
    id: 7,
    sr: 7,
    description: "AC2Cx4SqmmCu.POLYCAB",
    qty: "ASREQ"
  },
  {
    id: 8,
    sr: 8,
    description: "DC1C 4Sq Mm Cu.cable",
    qty: "ASREQ"
  },
  {
    id: 9,
    sr: 9,
    description: "Earthing Cable",
    qty: "ASREQ"
  },
  {
    id: 10,
    sr: 10,
    description: "PVC Pipes forwiring",
    qty: "LS"
  },
  {
    id: 11,
    sr: 11,
    description: "Earthing Rod(3)/LIGHTING ARRESTER(1),Earthing powder",
    qty: "1Set"
  },
  {
    id: 12,
    sr: 12,
    description: "Installation Kit(Comm. Cable etc)",
    qty: "1"
  }
];

export const DEFAULT_TERMS = [
  { term: "Validity of Offer", detail: "Proposal is valid for 10 days from the date of quotation." },
  { term: "Payment Terms", detail: "1) 20% - Booking\n2) 70% - Material Dispatch\n3) 10% - At Completion" },
  { term: "Delivery", detail: "Delivery of Material at site will be done after the receipt of 90% amount." },
  { term: "Plant Commissioning", detail: "Plant will be commissioned after Net Metering which usually takes 30 days after Installation." },
  { term: "CIVIL WORK AND\nEARTH PIT DIGGING", detail: "IT IS COMPANY (OUR) SCOPE." },
  { term: "Installation\nrequirement", detail: "During installation, the client needs to provide water and electricity required for installation work and a locked store for storage of material. Cost of the used water and electricity will not be paid by us." },
  { term: "Approach and Access", detail: "Approach of discussed roof for installation is to be arranged by Ladder/staircase by client for movement of man and material." },
  { term: "Extra Material", detail: "After Completion of installation work all rest material (eg-wire,nut bolts, etc.) is our property." },
  { term: "Cleaning of\nSolar Panels", detail: "Cleaning of Solar Panels is advised to be done every 10-15 days by clients to get maximum generation." },
  { term: "Warranty", detail: "1)  25 Years SPV Output Power Warranty\n2)  7 Years Manufacturer's Warranty for Inverter" },
  { term: "Acceptance", detail: "Release of advance payment is considered as formal acceptance of all the terms and conditions mentioned in the Quotation." },
  { term: "Exclusions", detail: "Local issues during installation (Labour unions / local groups etc.) if any shall be taken care of by the client" },
  { term: "Placement of order", detail: "Orders once placed with us cannot be cancelled by purchaser on any account what so ever" }
];

export const DEFAULT_COMPANY = {
  name: "M/s. SRIMAAN SOLAR SOLUTIONS",
  tagline: "GET YOUR OWN POWER STATION ON YOUR ROOFTOP",
  registeredOffice: "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
  addressLine1: "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
  phone1: "9347416140",
  phone2: "9912416140",
  email: "srimaansolarsolutions@gmail.com",
  gstNo: "36ADPPT2441N1ZW",
  panNo: "ADPPT2441N",
  vendorRegNo: "TSRE250511",
  officeAddress: "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
  branches: "Hyderabad HQ | Khammam | Suryapet | Warangal"
};

export const DEFAULT_BANK = {
  accountName: "SRIMAAN SOLAR SOLUTIONS",
  accountNo: "50200095253784",
  ifscCode: "HDFC0001631",
  bankName: "HDFC BANK"
};

export const DEFAULT_BANK2 = {
  accountName: "SRIMAAN SOLAR SOLUTIONS",
  accountNo: "44813579950",
  ifscCode: "SBIN0065049",
  bankName: "STATE BANK OF INDIA"
};

export const INITIAL_QUOTATION_DATA = {
  id: "quote-1",
  sequenceNumber: 1,
  masterRefNo: "SSS-2026-27-001",
  refNo: "TSNPDCL-04829104",
  date: "09-OCT-2025",
  status: "Approved",
  proposalTitle: "DETAILED TECHNO OFFER FOR THE SUPPLY OF 3KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM",

  customer: {
    name: "N Venugopal",
    company: "Residential Project",
    addressLine1: "2-13,NEW BUS STAND,NEW BUS STAND,NIZAMABAD,",
    district: "Nizamabad",
    state: "TELANGANA",
    pinCode: "503185",
    phone: "9440328917",
    email: "venugopal.n@example.com",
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
    structureType: "GI Module 7FT/6FT Mounting structure Designed Wind Load Resistance: 180Kmph, Hotdip Legs And G.I Rafter/Periling (AS PER SITE REQUIRMENT…BASIC AND HEIGHT )",
    energyPerDay: "12",
    energyPerMonth: "360",
    energyPerYear: "3600",
    areaRequired: "240 TO 300 sq ft area free of shade",
    areaSystemKw: "3kW"
  },

  pricing: {
    totalCost: 260000,
    customerCost: 260000,
    bankCost: 295000,
    subsidyAmount: 78000,
    afterSubsidyCost: 182000,
    bankNetCost: 217000,
    electricityTariff: 8,
    annualSavings: 28800,
    paybackYears: "6.3"
  },

  receipt: {
    receiptNo: "SSS-2026-27-001",
    receiptDate: "20/11/2026",
    advanceAmount: 26000,
    paymentMode: "Bank Transfer / RTGS / NEFT / UPI",
    txnReference: "UPI-Ref#9848163232",
    reasonForPayment: "Start the work of Enhancement of contract load and Feasibility permission.",
    receiverName: "T.RAVINDRA CHARY",
    receiverPhone: "9347416140",
    receivedOnBehalfOf: "Srimaan Solar Solutions"
  },
  invoice: {
    invoiceNo: "SSS-2026-27-001",
    invoiceDate: "20/11/2026",
    hsnGoods: "8504",
    sacServices: "9954"
  },
  bom: DEFAULT_BOM(3, "3 KW inverter (Polycab Solar inverter)", "Waaree Energies", null, 600),
  terms: DEFAULT_TERMS
};

export const INITIAL_SAVED_QUOTATIONS = [
  INITIAL_QUOTATION_DATA,
  {
    id: "quote-2",
    sequenceNumber: 2,
    masterRefNo: "SSS-2026-27-002",
    refNo: "TSSPDCL-09182371",
    date: "05 Nov 2026",
    status: "Approved",
    proposalTitle: "DETAILED TECHNO OFFER FOR THE SUPPLY OF 5.5KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM",
    customer: {
      name: "Srikanth Reddy",
      company: "Reddy Residencies",
      addressLine1: "Plot #112, Road #4, Gachibowli Hills, Hyderabad, Telangana - 500032",
      district: "Hyderabad",
      state: "TELANGANA",
      pinCode: "500032",
      phone: "+91 98490 12345",
      email: "srikanth.reddy@example.com",
      consumerNo: "TSSPDCL-09182371",
      connectedLoad: "6 kW",
      phase: "Single Phase (1-Phase 230V)",
      rooftopType: "RCC Flat Concrete Terrace",
      category: "Domestic Category"
    },
    company: DEFAULT_COMPANY,
    bank: DEFAULT_BANK,
    bank2: DEFAULT_BANK2,
    system: {
      capacityKw: 5.5,
      panelsCount: 10,
      panelWattage: 550,
      moduleBrand: "Waaree Energies",
      phase: "Single Phase (1-Phase 230V)",
      rooftopType: "RCC Flat Concrete Terrace",
      inverterBrand: "5.5 KW Grid-Tied Inverter (Sungrow String Inverter)",
      structureType: "GI Module 7FT/6FT Mounting structure Designed Wind Load Resistance: 180Kmph, Hotdip Legs And G.I Rafter/Periling (AS PER SITE REQUIRMENT…BASIC AND HEIGHT )",
      energyPerDay: "22",
      energyPerMonth: "660",
      energyPerYear: "6600",
      areaRequired: "440 TO 550 sq ft area free of shade",
      areaSystemKw: "5.5kW"
    },
    pricing: {
      totalCost: 318640,
      customerCost: 318640,
      bankCost: 365000,
      subsidyAmount: 78000,
      afterSubsidyCost: 240640,
      bankNetCost: 287000,
      electricityTariff: 8,
      annualSavings: 52800,
      paybackYears: "4.5"
    },
    bom: DEFAULT_BOM(5.5, "5.5 KW Grid-Tied Inverter (Sungrow String Inverter)", "Waaree Energies", null, 550),
    receipt: {
      receiptNo: "SSS-2026-27-002",
      receiptDate: "05 Nov 2026",
      advanceAmount: 36500,
      paymentMode: "Bank Transfer / RTGS / NEFT / UPI"
    },
    invoice: {
      invoiceNo: "SSS-2026-27-002",
      invoiceDate: "05 Nov 2026",
      hsnGoods: "8504",
      sacServices: "9954"
    },
    terms: DEFAULT_TERMS
  },
  {
    id: "quote-3",
    sequenceNumber: 3,
    masterRefNo: "SSS-2026-27-003",
    refNo: "APEPDCL-4410293",
    date: "06 Nov 2026",
    status: "Sent",
    proposalTitle: "DETAILED TECHNO OFFER FOR THE SUPPLY OF 10KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM",
    customer: {
      name: "Dr. Ananya Rao",
      company: "Rao Orthopedic Centre",
      addressLine1: "Plot #42, MVP Colony Sector 4, Visakhapatnam, Andhra Pradesh - 530017",
      district: "Visakhapatnam",
      state: "ANDHRA PRADESH",
      pinCode: "530017",
      phone: "+91 94901 88231",
      email: "dr.ananya@raoclinic.org",
      consumerNo: "APEPDCL-4410293",
      connectedLoad: "12 kW",
      phase: "Three Phase (3-Phase 415V)",
      rooftopType: "Elevated GI Super Structure",
      category: "Commercial Category"
    },
    company: DEFAULT_COMPANY,
    bank: DEFAULT_BANK,
    bank2: DEFAULT_BANK2,
    system: {
      capacityKw: 10,
      panelsCount: 20,
      panelWattage: 540,
      moduleBrand: "Tata Power Solar",
      phase: "Three Phase (3-Phase 415V)",
      rooftopType: "Elevated GI Super Structure",
      inverterBrand: "10 KW On-Grid Inverter (Growatt Solar Inverter with WiFi)",
      structureType: "Elevated GI Super Structure (Height 6FT to 8FT Walkable Rooftop)",
      energyPerDay: "40",
      energyPerMonth: "1200",
      energyPerYear: "12000",
      areaRequired: "800 TO 1000 sq ft area free of shade",
      areaSystemKw: "10kW"
    },
    pricing: {
      totalCost: 546240,
      customerCost: 546240,
      bankCost: 610000,
      subsidyAmount: 0,
      afterSubsidyCost: 546240,
      bankNetCost: 610000,
      electricityTariff: 9,
      annualSavings: 108000,
      paybackYears: "5.1"
    },
    bom: DEFAULT_BOM(10, "10 KW On-Grid Inverter (Growatt Solar Inverter with WiFi)", "Solar PV module: TOPCon / Mono PERC 550W (Tata Power Solar, DCR Module)", "Elevated GI Super Structure (Height 6FT to 8FT Walkable Rooftop)"),
    receipt: {
      receiptNo: "SSS-2026-27-003",
      receiptDate: "06 Nov 2026",
      advanceAmount: 61000,
      paymentMode: "Bank Transfer / RTGS / NEFT / UPI"
    },
    invoice: {
      invoiceNo: "SSS-2026-27-003",
      invoiceDate: "06 Nov 2026",
      hsnGoods: "8504",
      sacServices: "9954"
    },
    terms: DEFAULT_TERMS
  }
];
