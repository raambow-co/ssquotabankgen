import React, { useState } from 'react';
import { 
  X, 
  Save, 
  RotateCcw, 
  Building2, 
  CreditCard, 
  IndianRupee, 
  Settings, 
  QrCode, 
  FileText, 
  Cpu, 
  ShieldCheck, 
  Image, 
  Plus, 
  Trash2, 
  ArrowLeft, 
  Check, 
  Sparkles, 
  MapPin, 
  Globe, 
  Phone, 
  Mail, 
  Layers,
  Zap,
  PenTool,
  BadgeCheck,
  Cloud,
  Database,
  Server,
  RefreshCw,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { DEFAULT_COMPANY, DEFAULT_BANK, DEFAULT_BANK2 } from '../data/defaultData';
import { srimaanCustomerSettings } from '../utils/quotationAdapter';
import { GEMINI_MODELS, getGeminiConfig, saveGeminiConfig, testGeminiApiKey } from '../services/geminiExtractService';

export const SettingsModal = ({ 
  isOpen, 
  onClose, 
  onSaveSettings, 
  currentCompany, 
  currentBank, 
  currentBank2,
  cloudStatus = 'connected',
  lastSyncedAt,
  isCloudSyncing = false,
  onSyncAllToCloud
}) => {
  const [activeTab, setActiveTab] = useState('company'); // 'company' | 'cloud' | 'ai' | 'qr' | 'cover' | 'technical' | 'pricing' | 'warranties' | 'portfolio'
  const [geminiKey, setGeminiKey] = useState(() => getGeminiConfig().apiKey);
  const [geminiModel, setGeminiModel] = useState(() => getGeminiConfig().model);
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiTestState, setGeminiTestState] = useState({ status: null, message: '' });
  const [showSavedToast, setShowSavedToast] = useState(false);

  // Load master settings with fallback to Srimaan Solar benchmark defaults
  const getInitialSettings = () => {
    const defaultSettings = {
      company: {
        tradeName: "SRIMAAN SOLAR SOLUTIONS",
        legalName: "M/s. SRIMAAN SOLAR SOLUTIONS",
        shortName: "SRIMAAN",
        tagline: "Built on Trust. Driven by Excellence.",
        empanelmentSubheading: "State DISCOM Empanelled Solar EPC Vendor • Registered Channel Partner",
        aboutNarrative: "M/s. SRIMAAN SOLAR SOLUTIONS is a premier clean energy EPC company specializing in high-performance rooftop solar installations across residential, commercial, institutional, and industrial facilities. Backed by certified civil and electrical engineers, we combine Tier-1 BloombergNEF hardware with precision structural design, seamless DISCOM net-metering facilitation, and lifetime IoT monitoring.",
        address: "#6-210, Sriramnagar, Behind Autonagar, Warangal X Road, Edulapuram Muncipalty, Khammam District, Telangana State 507003",
        branches: "Hyderabad HQ | Khammam | Suryapet | Warangal",
        phone1: "+91 93474 16140",
        phone2: "+91 99124 16140",
        email: "srimaansolarsolutions@gmail.com",
        website: "www.srimaansolarsolutions.com",
        gstin: "36ADPPT2441N1ZW",
        pan: "ADPPT2441N",
        cin: "TSRE250511",
        mnreEmpanelment: "TS-DISCOM-8492",
        msme: "UDYAM-TS-02-0048192"
      },
      bank: currentBank || DEFAULT_BANK,
      bank2: currentBank2 || DEFAULT_BANK2,
      qrPortals: {
        facebook: {
          title: "Facebook",
          handle: "@srimaansolar",
          badge: "Social",
          actionText: "Scan to Follow",
          image: "/assets/qr/fb-qr.jpeg"
        },
        instagram: {
          title: "Instagram",
          handle: "@srimaansolar",
          badge: "Reels",
          actionText: "Scan to View",
          image: "/assets/qr/insta-qr.jpeg"
        },
        website: {
          title: "Official Website",
          handle: "srimaansolarsolutions.com",
          badge: "Portal",
          actionText: "Scan to Visit",
          image: "/assets/qr/web-qr.jpeg"
        },
        googleMaps: {
          title: "Google Maps",
          handle: "Khammam HQ",
          badge: "Location",
          actionText: "Scan for Route",
          image: "/assets/qr/loc-qr.jpeg"
        }
      },
      coverPage: {
        heroTitle: "Techno-Commercial Solar Proposal",
        badge1: "Grid-Interactive Solar PV System",
        badge2: "DISCOM Empanelled EPC",
        heroSubtitle: "Tailored high-efficiency solar photovoltaic power generation system engineered for maximum energy yield, structural durability, and substantial utility bill savings.",
        features: [
          "Tier-1 BloombergNEF Rated High-Efficiency PV Modules",
          "Smart Grid-Tie Inverter with Real-Time Wi-Fi IoT Cloud Telemetry",
          "Hot-Dip Galvanized Structure (Wind Resistance up to 150 km/h)",
          "Turnkey DISCOM Net-Metering Documentation & Portal Liaison",
          "5-Year Comprehensive Workmanship & Generation SLA Support",
          "Zero Roof Puncture Ballasted / Anti-Leak Fastening Engineering"
        ]
      },
      technical: {
        // Solar PV Module Catalog (Tier-1 BloombergNEF)
        modules: [
          {
            id: 1,
            brandName: "Waaree Solar",
            modelDescription: "Arka Series 550Wp Bi-facial Dual Glass TOPCon (WXS-550)",
            ratedWattage: 550,
            cellTech: "N-Type TOPCon 16BB",
            efficiency: "22.3%"
          },
          {
            id: 2,
            brandName: "Adani Solar",
            modelDescription: "Shine Series 545Wp Mono PERC Half-Cut Module",
            ratedWattage: 545,
            cellTech: "Mono PERC 10BB",
            efficiency: "21.5%"
          },
          {
            id: 3,
            brandName: "Tata Power Solar",
            modelDescription: "TP550 High-Efficiency Tier-1 Mono Module",
            ratedWattage: 550,
            cellTech: "Mono PERC Half-Cut",
            efficiency: "21.4%"
          }
        ],

        // Solar Grid Inverter Catalog
        inverters: [
          {
            id: 1,
            brandName: "Sungrow Power",
            modelDescription: "SG5.0RS Multi-MPPT On-Grid Smart Inverter with Wi-Fi IoT",
            efficiency: "98.4%"
          },
          {
            id: 2,
            brandName: "Growatt New Energy",
            modelDescription: "MIN / MID Series Dual MPPT Smart Inverter with ShineWiFi",
            efficiency: "98.4%"
          },
          {
            id: 3,
            brandName: "Solis Ginlong",
            modelDescription: "S6 Pro Series Solar Grid-Tied Inverter with Remote Telemetry",
            efficiency: "98.5%"
          }
        ],

        // Mounting Structure & Electrical Balance of System (Page 2 BOM)
        mmsMaterialType: "Hot-Dip Galvanized Iron (GI)",
        galvanizationZincCoating: "80 Microns Zinc Coating (IS 4759)",
        windRatingStandard: "Up to 150 km/h (IS 875 Part 3)",
        dcSolarCableStandard: "Polycab / Siechem 4 / 6 sq.mm TUV Certified Solar DC Cable (EN 50618)",
        earthingChemicalStandard: "3-Pit Chemical Earthing (Inverter, Structure, Lightning Arrester)",

        // Mounting Structure Options (Form Dropdown)
        structureOptions: [
          "Hot-Dip Galvanized Iron (GI) — Elevated 7 to 9 ft Roof Clearance (IS 875 Compliant)",
          "Anodized High-Strength Aluminum — Non-Elevated Flush Mount",
          "Industrial Metal Sheet / Klip-Lok Bracket System",
          "Super-Elevated Heavy Duty High-Clearance Gazebo / Pergola Design"
        ],

        // Backward compatibility
        moduleBrand: "Waaree Solar",
        cellTechnology: "N-Type TOPCon 16BB",
        defaultWattage: 550,
        moduleEfficiency: "22.3%",
        degradationRate: 0.55,
        moduleImage: "/assets/hardware/waaree-topcon-module.jpg",
        inverterBrand: "Sungrow Power",
        inverterEfficiency: "98.4%",
        inverterImage: "/assets/hardware/smart-grid-inverter.jpg",
        structureType: "Hot-Dip Galvanized Iron (GI) — Elevated 7 to 9 ft Roof Clearance (IS 875 Compliant)",
        zincCoating: "80 Microns Zinc Coating (IS 4759)",
        windSpeed: "Up to 150 km/h (IS 875 Part 3)",
        structureImage: "/assets/hardware/elevated-structure.jpg",
        cablesSpec: "Polycab / Siechem 4 / 6 sq.mm TUV Certified Solar DC Cable (EN 50618)",
        earthingSpec: "3-Pit Chemical Earthing (Inverter, Structure, Lightning Arrester)",
        bosImage: "/assets/hardware/solar-dcdb-acdb-bos.jpg"
      },
      pricing: {
        defaultRatePerKw: 52000,
        statutoryGstBifurcation: "70% Goods (5%) + 30% Services (18%)",
        defaultDiscount: 6000,
        subsidy1kW: 30000,
        subsidy2kW: 60000,
        subsidy3kW: 78000,
        baselineTariff: 8.5,
        yieldFactor: 4.25,
        gridInflationRate: 3.0,
        solarIrr: "28% - 32% IRR",
        bankFdYield: "6.8% - 7.2%",
        equityMfYield: "12% - 14%",
        propertyYield: "2.5% - 3.2%"
      },
      warranties: {
        linearPerformanceStatement: "25-Year Linear Performance Warranty (≥ 98% Year 1, ≤ 0.55%/yr linear degradation, ≥ 84.8% at Year 25)",
        moduleWorkmanship: "12-Year Comprehensive Manufacturer Product Workmanship Defect Warranty",
        inverterWarranty: "10-Year Standard Manufacturer Repair / Replacement Warranty",
        comprehensiveWorkmanshipAmc: "5-Year Comprehensive Free AMC & Preventive Maintenance by M/s. SRIMAAN SOLAR SOLUTIONS",
        scopeMatrix: [
          { description: "Supply of Tier-1 Bifacial Solar PV Modules & Smart Grid Inverter", scope: "epc" },
          { description: "Custom Hot-Dip GI Structure (80µ Zinc), Civil Pedestals & Rigging", scope: "epc" },
          { description: "ACDB, DCDB, 3 Chemical Earthing Pits (IS 3043) & Lightning Arrester", scope: "epc" },
          { description: "State DISCOM Bi-Directional Net-Metering Documentation & Approvals", scope: "epc" },
          { description: "5-Year Comprehensive Workmanship, Structural & Yield AMC Guarantee", scope: "epc" },
          { description: "Shadow-Free Terrace Space & Water Point with Hose for Panel Cleaning", scope: "client" }
        ],
        // Backward compatibility
        modulePerformance: "25-Year Linear Performance Warranty (≥ 98% Year 1, ≤ 0.55%/yr linear degradation, ≥ 84.8% at Year 25)",
        moduleProduct: "12-Year Comprehensive Manufacturer Product Workmanship Defect Warranty",
        inverter: "10-Year Standard Manufacturer Repair / Replacement Warranty",
        structure: "15-Year Hot-Dip GI Structural Durability Guarantee",
        workmanshipAmc: "5-Year Comprehensive Free AMC & Preventive Maintenance by M/s. SRIMAAN SOLAR SOLUTIONS",
        milestoneAdvance: 20,
        milestoneDispatch: 70,
        milestoneInstallation: 10
      },
      authorization: {
        signatoryName: "T. Ravindra Chary",
        signatoryTitle: "Managing Director & Project Head",
        approvedBadge: "Approved & Signed",
        stampTop: "★ SRIMAAN SOLAR SOLUTIONS ★",
        stampCenter: "AUTHORIZED",
        stampBottom: "TECHNICAL EPC DIVISION"
      },
      portfolio: [
        { id: 1, title: "Residential Rooftop 10 kWp", location: "Khammam, Telangana", image: "/assets/portfolio/project-1.jpg", type: "Residential" },
        { id: 2, title: "Commercial Net-Metered 25 kWp", location: "Warangal, Telangana", image: "/assets/portfolio/project-2.jpg", type: "Commercial" },
        { id: 3, title: "Industrial Elevated 50 kWp", location: "Hyderabad, Telangana", image: "/assets/portfolio/project-3.jpg", type: "Industrial" },
        { id: 4, title: "Institutional Rooftop 15 kWp", location: "Vijayawada, Andhra Pradesh", image: "/assets/portfolio/project-4.jpg", type: "Institutional" }
      ]
    };

    try {
      const saved = localStorage.getItem('srimaan_master_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...defaultSettings,
          ...parsed,
          technical: {
            ...defaultSettings.technical,
            ...(parsed.technical || {}),
            modules: (parsed.technical?.modules && Array.isArray(parsed.technical.modules) && parsed.technical.modules.length > 0)
              ? parsed.technical.modules
              : defaultSettings.technical.modules,
            inverters: (parsed.technical?.inverters && Array.isArray(parsed.technical.inverters) && parsed.technical.inverters.length > 0)
              ? parsed.technical.inverters
              : defaultSettings.technical.inverters,
            structureOptions: (parsed.technical?.structureOptions && Array.isArray(parsed.technical.structureOptions) && parsed.technical.structureOptions.length > 0)
              ? parsed.technical.structureOptions
              : defaultSettings.technical.structureOptions,
            mmsMaterialType: parsed.technical?.mmsMaterialType || defaultSettings.technical.mmsMaterialType,
            galvanizationZincCoating: parsed.technical?.galvanizationZincCoating || defaultSettings.technical.galvanizationZincCoating,
            windRatingStandard: parsed.technical?.windRatingStandard || defaultSettings.technical.windRatingStandard,
            dcSolarCableStandard: parsed.technical?.dcSolarCableStandard || defaultSettings.technical.dcSolarCableStandard,
            earthingChemicalStandard: parsed.technical?.earthingChemicalStandard || defaultSettings.technical.earthingChemicalStandard,
          },
          warranties: {
            ...defaultSettings.warranties,
            ...(parsed.warranties || {}),
            linearPerformanceStatement: parsed.warranties?.linearPerformanceStatement || parsed.warranties?.modulePerformance || defaultSettings.warranties.linearPerformanceStatement,
            moduleWorkmanship: parsed.warranties?.moduleWorkmanship || parsed.warranties?.moduleProduct || defaultSettings.warranties.moduleWorkmanship,
            inverterWarranty: parsed.warranties?.inverterWarranty || parsed.warranties?.inverter || defaultSettings.warranties.inverterWarranty,
            comprehensiveWorkmanshipAmc: parsed.warranties?.comprehensiveWorkmanshipAmc || parsed.warranties?.workmanshipAmc || defaultSettings.warranties.comprehensiveWorkmanshipAmc,
            scopeMatrix: (parsed.warranties?.scopeMatrix && Array.isArray(parsed.warranties.scopeMatrix) && parsed.warranties.scopeMatrix.length > 0)
              ? parsed.warranties.scopeMatrix
              : defaultSettings.warranties.scopeMatrix
          },
          authorization: {
            ...defaultSettings.authorization,
            ...(parsed.authorization || {})
          }
        };
      }
    } catch (e) {
      console.warn("Failed to parse saved master settings", e);
    }
    return defaultSettings;
  };

  const [settings, setSettings] = useState(getInitialSettings);

  if (!isOpen) return null;

  // Generic updater
  const updateSection = (section, key, value) => {
    setSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value
      }
    }));
  };

  // Bullets management for Cover Page
  const handleFeatureChange = (index, value) => {
    const updated = [...settings.coverPage.features];
    updated[index] = value;
    setSettings(prev => ({
      ...prev,
      coverPage: { ...prev.coverPage, features: updated }
    }));
  };

  const handleAddFeature = () => {
    setSettings(prev => ({
      ...prev,
      coverPage: {
        ...prev.coverPage,
        features: [...prev.coverPage.features, "New Engineering Standard / Capability Feature"]
      }
    }));
  };

  const handleDeleteFeature = (index) => {
    const updated = settings.coverPage.features.filter((_, i) => i !== index);
    setSettings(prev => ({
      ...prev,
      coverPage: { ...prev.coverPage, features: updated }
    }));
  };

  // QR Portals management
  const updateQrPortal = (portalKey, field, value) => {
    setSettings(prev => ({
      ...prev,
      qrPortals: {
        ...prev.qrPortals,
        [portalKey]: {
          ...prev.qrPortals[portalKey],
          [field]: value
        }
      }
    }));
  };

  // Technical Modules management
  const handleAddModule = () => {
    setSettings(prev => {
      const current = prev.technical?.modules || [];
      const newOption = {
        id: Date.now(),
        brandName: "New Module Brand",
        modelDescription: "Tier-1 High-Efficiency PV Module",
        ratedWattage: 550,
        cellTech: "N-Type TOPCon 16BB",
        efficiency: "22.0%"
      };
      return {
        ...prev,
        technical: {
          ...prev.technical,
          modules: [...current, newOption]
        }
      };
    });
  };

  const handleUpdateModule = (index, field, value) => {
    setSettings(prev => {
      const current = [...(prev.technical?.modules || [])];
      if (current[index]) {
        current[index] = { ...current[index], [field]: value };
      }
      return {
        ...prev,
        technical: {
          ...prev.technical,
          modules: current,
          // Sync primary module if index 0
          ...(index === 0 ? {
            moduleBrand: current[0]?.brandName || prev.technical?.moduleBrand,
            cellTechnology: current[0]?.cellTech || prev.technical?.cellTechnology,
            defaultWattage: current[0]?.ratedWattage || prev.technical?.defaultWattage,
            moduleEfficiency: current[0]?.efficiency || prev.technical?.moduleEfficiency
          } : {})
        }
      };
    });
  };

  const handleRemoveModule = (index) => {
    setSettings(prev => {
      const current = (prev.technical?.modules || []).filter((_, i) => i !== index);
      return {
        ...prev,
        technical: {
          ...prev.technical,
          modules: current
        }
      };
    });
  };

  // Technical Inverters management
  const handleAddInverter = () => {
    setSettings(prev => {
      const current = prev.technical?.inverters || [];
      const newOption = {
        id: Date.now(),
        brandName: "New Inverter Brand",
        modelDescription: "On-Grid String Smart Inverter with Wi-Fi",
        efficiency: "98.4%"
      };
      return {
        ...prev,
        technical: {
          ...prev.technical,
          inverters: [...current, newOption]
        }
      };
    });
  };

  const handleUpdateInverter = (index, field, value) => {
    setSettings(prev => {
      const current = [...(prev.technical?.inverters || [])];
      if (current[index]) {
        current[index] = { ...current[index], [field]: value };
      }
      return {
        ...prev,
        technical: {
          ...prev.technical,
          inverters: current,
          ...(index === 0 ? {
            inverterBrand: current[0]?.brandName || prev.technical?.inverterBrand,
            inverterEfficiency: current[0]?.efficiency || prev.technical?.inverterEfficiency
          } : {})
        }
      };
    });
  };

  const handleRemoveInverter = (index) => {
    setSettings(prev => {
      const current = (prev.technical?.inverters || []).filter((_, i) => i !== index);
      return {
        ...prev,
        technical: {
          ...prev.technical,
          inverters: current
        }
      };
    });
  };

  // Technical Structure Options management
  const handleAddStructureOption = () => {
    setSettings(prev => {
      const current = prev.technical?.structureOptions || [];
      return {
        ...prev,
        technical: {
          ...prev.technical,
          structureOptions: [...current, "New Custom Mounting Structure Option (IS Compliant)"]
        }
      };
    });
  };

  const handleUpdateStructureOption = (index, value) => {
    setSettings(prev => {
      const current = [...(prev.technical?.structureOptions || [])];
      current[index] = value;
      return {
        ...prev,
        technical: {
          ...prev.technical,
          structureOptions: current
        }
      };
    });
  };

  const handleRemoveStructureOption = (index) => {
    setSettings(prev => {
      const current = (prev.technical?.structureOptions || []).filter((_, i) => i !== index);
      return {
        ...prev,
        technical: {
          ...prev.technical,
          structureOptions: current
        }
      };
    });
  };

  // Scope of Work Responsibility Matrix management
  const handleAddScopeItem = () => {
    setSettings(prev => {
      const current = prev.warranties?.scopeMatrix || [];
      const newItem = {
        description: "New Site Engineering & Supply Scope Deliverable",
        scope: "epc"
      };
      return {
        ...prev,
        warranties: {
          ...prev.warranties,
          scopeMatrix: [...current, newItem]
        }
      };
    });
  };

  const handleUpdateScopeItem = (index, field, value) => {
    setSettings(prev => {
      const current = [...(prev.warranties?.scopeMatrix || [])];
      if (current[index]) {
        current[index] = { ...current[index], [field]: value };
      }
      return {
        ...prev,
        warranties: {
          ...prev.warranties,
          scopeMatrix: current
        }
      };
    });
  };

  const handleRemoveScopeItem = (index) => {
    setSettings(prev => {
      const current = (prev.warranties?.scopeMatrix || []).filter((_, i) => i !== index);
      return {
        ...prev,
        warranties: {
          ...prev.warranties,
          scopeMatrix: current
        }
      };
    });
  };

  // Save all settings to localStorage and trigger callback
  const handleSaveAll = () => {
    saveGeminiConfig({ apiKey: geminiKey, model: geminiModel });
    const masterPayload = {
      ...settings,
      ai: {
        geminiApiKey: String(geminiKey || '').trim(),
        geminiModel
      }
    };
    try {
      localStorage.setItem('srimaan_master_settings', JSON.stringify(masterPayload));
      if (settings.company) {
        localStorage.setItem('srimaan_company_settings', JSON.stringify(settings.company));
      }
      if (settings.bank) {
        localStorage.setItem('srimaan_bank_settings', JSON.stringify(settings.bank));
      }
      if (settings.bank2) {
        localStorage.setItem('srimaan_bank2_settings', JSON.stringify(settings.bank2));
      }
      if (settings.authorization) {
        localStorage.setItem('srimaan_authorization_settings', JSON.stringify(settings.authorization));
      }
    } catch (e) {
      console.warn("Storage error", e);
    }

    if (onSaveSettings) {
      onSaveSettings({
        company: settings.company,
        bank: settings.bank,
        bank2: settings.bank2,
        authorization: settings.authorization,
        masterSettings: masterPayload
      });
    }

    setShowSavedToast(true);
    setTimeout(() => {
      setShowSavedToast(false);
      onClose();
    }, 1000);
  };

  // Reset to Srimaan benchmark configuration defaults
  const handleResetDefaults = () => {
    if (window.confirm("Reset all 7 Admin Configuration tabs to Srimaan Solar Solutions benchmark defaults?")) {
      localStorage.removeItem('srimaan_master_settings');
      setSettings(getInitialSettings());
    }
  };

  const tabs = [
    { id: 'company', label: 'Company & Statutory', icon: Building2 },
    { id: 'cloud', label: 'Firebase Cloud DB', icon: Database },
    { id: 'ai', label: 'Gemini AI OCR', icon: Sparkles },
    { id: 'qr', label: 'QR Portals & Connect', icon: QrCode },
    { id: 'cover', label: 'Cover Page & Hero', icon: FileText },
    { id: 'technical', label: 'Technical & Hardware', icon: Cpu },
    { id: 'pricing', label: 'Pricing, Subsidy & ROI', icon: IndianRupee },
    { id: 'warranties', label: 'Warranties, Scope & O&M', icon: ShieldCheck },
    { id: 'portfolio', label: 'Portfolio & Showcase', icon: Image }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fadeIn">
      <div className="bg-slate-100 rounded-2xl w-full max-w-5xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col max-h-[94vh]">
        
        {/* ============================================================== */}
        {/* 1. MASTER HEADER & TOP ACTIONS                                 */}
        {/* ============================================================== */}
        <div className="bg-white px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              title="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <Settings size={18} className="text-amber-500" />
                <span>Admin Panel &bull; Master Quotation Configuration</span>
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">
                Customize 100% of the quotation system &mdash; company credentials, hardware catalogs, pricing formulas, QR portals, portfolio works, and statutory guarantees.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAll}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-[#07132c] hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
            >
              {showSavedToast ? <Check size={14} className="text-emerald-400" /> : <Save size={13} className="text-amber-400" />}
              <span>{showSavedToast ? 'Settings Saved!' : 'Save All Settings'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 2. 7-TAB HORIZONTAL NAVIGATION BAR                             */}
        {/* ============================================================== */}
        <div className="bg-white px-5 py-2 border-b border-slate-200 overflow-x-auto no-scrollbar shrink-0">
          <div className="flex items-center space-x-1.5 min-w-max">
            {tabs.map((tab) => {
              const TabIcon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0b1a3d] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <TabIcon size={14} className={isActive ? 'text-amber-400' : 'text-slate-400'} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ============================================================== */}
        {/* 3. SCROLLABLE TAB CONTENT BODY                                 */}
        {/* ============================================================== */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs text-slate-800">

          {/* ------------------------------------------------------------ */}
          {/* TAB 1: COMPANY & STATUTORY                                   */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'company' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Card 1: Corporate Identity & Branding Details */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Building2 size={16} className="text-amber-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Corporate Identity &amp; Branding Details
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Company Trade / Display Name</label>
                    <input
                      type="text"
                      value={settings.company.tradeName}
                      onChange={(e) => updateSection('company', 'tradeName', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-bold focus:border-blue-600 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Printed on quotation titles and covers</span>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Company Full Legal Registered Name</label>
                    <input
                      type="text"
                      value={settings.company.legalName}
                      onChange={(e) => updateSection('company', 'legalName', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-bold focus:border-blue-600 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Used for official contracts &amp; seals</span>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Short Brand Name</label>
                    <input
                      type="text"
                      value={settings.company.shortName}
                      onChange={(e) => updateSection('company', 'shortName', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-bold focus:border-blue-600 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">e.g. SRIMAAN</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Corporate Tagline</label>
                    <input
                      type="text"
                      value={settings.company.tagline}
                      onChange={(e) => updateSection('company', 'tagline', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Appears in footers and cover statements</span>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Empanelment Subheading</label>
                    <input
                      type="text"
                      value={settings.company.empanelmentSubheading}
                      onChange={(e) => updateSection('company', 'empanelmentSubheading', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Header credentials line</span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 text-[11px] mb-0.5">About Company Narrative (Page 5)</label>
                  <textarea
                    rows={3}
                    value={settings.company.aboutNarrative}
                    onChange={(e) => updateSection('company', 'aboutNarrative', e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 leading-relaxed focus:border-blue-600 outline-none text-[11px]"
                  />
                </div>
              </div>

              {/* Card 2: Headquarters, Regional Hubs & Contact Coordinates */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <MapPin size={16} className="text-emerald-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Headquarters, Regional Hubs &amp; Contact Coordinates
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Registered Head Office Address</label>
                    <input
                      type="text"
                      value={settings.company.address}
                      onChange={(e) => updateSection('company', 'address', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Regional Branch Network</label>
                    <input
                      type="text"
                      value={settings.company.branches}
                      onChange={(e) => updateSection('company', 'branches', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Support Phone Numbers</label>
                    <input
                      type="text"
                      value={settings.company.phone1}
                      onChange={(e) => updateSection('company', 'phone1', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-mono focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Official Email Address</label>
                    <input
                      type="email"
                      value={settings.company.email}
                      onChange={(e) => updateSection('company', 'email', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Official Website URL</label>
                    <input
                      type="text"
                      value={settings.company.website}
                      onChange={(e) => updateSection('company', 'website', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Card 3: Statutory Registrations & DISCOM Credentials */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <ShieldCheck size={16} className="text-blue-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Statutory Registrations &amp; DISCOM Credentials
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">GSTIN Number</label>
                    <input
                      type="text"
                      value={settings.company.gstin}
                      onChange={(e) => updateSection('company', 'gstin', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-mono font-bold focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">PAN Registration</label>
                    <input
                      type="text"
                      value={settings.company.pan}
                      onChange={(e) => updateSection('company', 'pan', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-mono font-bold focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">MNRE Empanelment ID</label>
                    <input
                      type="text"
                      value={settings.company.mnreEmpanelment}
                      onChange={(e) => updateSection('company', 'mnreEmpanelment', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-mono focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">MSME Registration Number</label>
                    <input
                      type="text"
                      value={settings.company.msme}
                      onChange={(e) => updateSection('company', 'msme', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-mono focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Card 4: Official Bank Accounts */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <CreditCard size={16} className="text-amber-600" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Official Bank Accounts (Used for Bank PO &amp; Client Payments)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* HDFC Primary Bank */}
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <span className="font-bold text-blue-900 text-[11px] block border-b border-slate-200 pb-1">
                      Primary Bank Account (HDFC Bank)
                    </span>
                    <div>
                      <label className="block text-[10px] text-slate-500 font-bold uppercase">Account Name</label>
                      <input
                        type="text"
                        value={settings.bank.accountName}
                        onChange={(e) => setSettings(prev => ({ ...prev, bank: { ...prev.bank, accountName: e.target.value } }))}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 font-bold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-bold uppercase">Account No</label>
                        <input
                          type="text"
                          value={settings.bank.accountNo}
                          onChange={(e) => setSettings(prev => ({ ...prev, bank: { ...prev.bank, accountNo: e.target.value } }))}
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-bold uppercase">IFSC Code</label>
                        <input
                          type="text"
                          value={settings.bank.ifscCode}
                          onChange={(e) => setSettings(prev => ({ ...prev, bank: { ...prev.bank, ifscCode: e.target.value } }))}
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SBI Secondary Bank */}
                  <div className="p-3 rounded-lg bg-amber-50/50 border border-amber-200 space-y-2">
                    <span className="font-bold text-amber-950 text-[11px] block border-b border-amber-200 pb-1">
                      Secondary Bank Account (SBI &bull; Page 4 &amp; Receipt)
                    </span>
                    <div>
                      <label className="block text-[10px] text-amber-800 font-bold uppercase">Account Name</label>
                      <input
                        type="text"
                        value={settings.bank2.accountName}
                        onChange={(e) => setSettings(prev => ({ ...prev, bank2: { ...prev.bank2, accountName: e.target.value } }))}
                        className="w-full px-2 py-1 bg-white border border-amber-300 rounded text-slate-900 font-bold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-amber-800 font-bold uppercase">Account No</label>
                        <input
                          type="text"
                          value={settings.bank2.accountNo}
                          onChange={(e) => setSettings(prev => ({ ...prev, bank2: { ...prev.bank2, accountNo: e.target.value } }))}
                          className="w-full px-2 py-1 bg-white border border-amber-300 rounded font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-amber-800 font-bold uppercase">IFSC Code</label>
                        <input
                          type="text"
                          value={settings.bank2.ifscCode}
                          onChange={(e) => setSettings(prev => ({ ...prev, bank2: { ...prev.bank2, ifscCode: e.target.value } }))}
                          className="w-full px-2 py-1 bg-white border border-amber-300 rounded font-mono font-bold text-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB: FIREBASE CLOUD DATABASE                                 */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'cloud' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                      <Database size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Google Cloud Firebase Database</h3>
                      <p className="text-[11px] text-slate-500">Live cloud database integration for quotation synchronization across all devices.</p>
                    </div>
                  </div>
                  <div className={`px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                    cloudStatus === 'connected' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${cloudStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
                    <span>{cloudStatus === 'connected' ? 'Connected & Live' : 'Connecting...'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider">Firebase Project ID</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">srimaanquotationgen</span>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider">Database Platform</span>
                    <span className="font-bold text-slate-900 text-sm flex items-center gap-1">
                      <Server size={14} className="text-blue-600" />
                      <span>Google Cloud Firestore</span>
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider">Live Collections Synced</span>
                    <span className="font-mono text-slate-800 font-semibold">/quotations &bull; /settings</span>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider">Real-time Status</span>
                    <span className="font-mono text-emerald-700 font-semibold flex items-center gap-1">
                      <Cloud size={13} />
                      <span>{cloudStatus === 'connected' ? 'Active Bi-directional Sync' : 'Connecting to Cloud...'}</span>
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-lg text-xs text-blue-900 space-y-1">
                  <p className="font-semibold">⚡ Real-Time Cloud Synchronization Active</p>
                  <p className="text-[11px] text-blue-800">
                    Any quotation created, updated, or deleted on your laptop or phone is automatically pushed to Firestore and synced across all your browsers in real time.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500">Need to manually force sync all local records to Cloud Firestore?</span>
                  <button
                    type="button"
                    disabled={isCloudSyncing}
                    onClick={async () => {
                      if (onSyncAllToCloud) {
                        const res = await onSyncAllToCloud();
                        if (res?.success) alert("All quotations and settings successfully synced to Firebase Firestore!");
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw size={14} className={isCloudSyncing ? 'animate-spin' : ''} />
                    <span>{isCloudSyncing ? 'Syncing to Cloud...' : 'Force Sync All to Cloud'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 1B: GEMINI AI OCR CONFIGURATION                          */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'ai' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <Sparkles size={16} className="text-amber-600" />
                      <span>Gemini AI Document Extraction</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Batches all uploaded bills, Aadhaar/PAN, DCR serials &amp; inverter photos into 1 Gemini request per quotation. Falls back to local OCR automatically if offline or quota-limited.
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 border ${
                    geminiKey.trim()
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${geminiKey.trim() ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                    <span>{geminiKey.trim() ? 'Gemini AI Configured' : 'Using Local OCR Only'}</span>
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-1">
                      Gemini API Key (Saved locally in this browser only — never pushed to cloud/git)
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showGeminiKey ? 'text' : 'password'}
                          value={geminiKey}
                          onChange={(e) => {
                            setGeminiKey(e.target.value);
                            setGeminiTestState({ status: null, message: '' });
                          }}
                          placeholder="Paste your Gemini API key (AIza... or AQ...)"
                          className="w-full pl-9 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:ring-2 focus:ring-amber-500 focus:bg-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowGeminiKey(!showGeminiKey)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          title={showGeminiKey ? 'Hide key' : 'Show key'}
                        >
                          {showGeminiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={geminiTestState.status === 'testing'}
                        onClick={async () => {
                          setGeminiTestState({ status: 'testing', message: 'Verifying key...' });
                          saveGeminiConfig({ apiKey: geminiKey, model: geminiModel });
                          const res = await testGeminiApiKey(geminiKey);
                          if (res.ok) {
                            setGeminiTestState({ status: 'ok', message: 'Key verified & saved! Gemini AI Auto-Fill is ready.' });
                          } else {
                            setGeminiTestState({ status: 'error', message: res.error || 'Verification failed.' });
                          }
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#0b132b] hover:bg-slate-800 text-white font-bold text-xs transition disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {geminiTestState.status === 'testing' ? 'Testing...' : 'Verify & Save Key'}
                      </button>
                    </div>
                  </div>

                  {geminiTestState.status === 'ok' && (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                      <CheckCircle2 size={15} className="shrink-0" />
                      <span>{geminiTestState.message}</span>
                    </div>
                  )}
                  {geminiTestState.status === 'error' && (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 font-semibold">
                      <AlertCircle size={15} className="shrink-0" />
                      <span>{geminiTestState.message}</span>
                    </div>
                  )}

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-1">
                      Gemini Model
                    </label>
                    <select
                      value={geminiModel}
                      onChange={(e) => {
                        setGeminiModel(e.target.value);
                        saveGeminiConfig({ apiKey: geminiKey, model: e.target.value });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-xs text-slate-900 focus:ring-2 focus:ring-amber-500 focus:bg-white outline-none"
                    >
                      {GEMINI_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-[11px] text-amber-950 space-y-1">
                    <p className="font-bold">How to get a free Gemini API key:</p>
                    <p>
                      1. Open <strong>aistudio.google.com/apikey</strong> signed in with your Google account.<br />
                      2. Click <strong>Create API key</strong>, copy the <code className="font-mono bg-white px-1 rounded">AIza...</code> key, and paste it above.<br />
                      3. Click <strong>Verify &amp; Save Key</strong> — all documents for a quotation are batched into 1 request to maximize your free daily quota.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 2: QR PORTALS & CONNECT (Exact Match to Image 2)          */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'qr' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <QrCode size={16} className="text-amber-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    FOUR OFFICIAL DIGITAL CONNECT &amp; LOCATION QR CODES (PAGE 5)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  Rendered side-by-side in exact 4-column layout
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Facebook */}
                <div className="p-3.5 rounded-xl border border-blue-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="font-bold text-blue-900 text-xs">1. Facebook Portal</span>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">Social</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Card Title</label>
                      <input
                        type="text"
                        value={settings.qrPortals.facebook.title}
                        onChange={(e) => updateQrPortal('facebook', 'title', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Handle / Subtitle</label>
                      <input
                        type="text"
                        value={settings.qrPortals.facebook.handle}
                        onChange={(e) => updateQrPortal('facebook', 'handle', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Scan Action Text</label>
                      <input
                        type="text"
                        value={settings.qrPortals.facebook.actionText}
                        onChange={(e) => updateQrPortal('facebook', 'actionText', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Image Asset Path</label>
                      <input
                        type="text"
                        value={settings.qrPortals.facebook.image}
                        onChange={(e) => updateQrPortal('facebook', 'image', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-[10px]"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Instagram */}
                <div className="p-3.5 rounded-xl border border-pink-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="font-bold text-pink-900 text-xs">2. Instagram Portal</span>
                    <span className="text-[10px] font-bold text-pink-700 bg-pink-50 px-2 py-0.5 rounded">Reels</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Card Title</label>
                      <input
                        type="text"
                        value={settings.qrPortals.instagram.title}
                        onChange={(e) => updateQrPortal('instagram', 'title', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Handle / Subtitle</label>
                      <input
                        type="text"
                        value={settings.qrPortals.instagram.handle}
                        onChange={(e) => updateQrPortal('instagram', 'handle', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Scan Action Text</label>
                      <input
                        type="text"
                        value={settings.qrPortals.instagram.actionText}
                        onChange={(e) => updateQrPortal('instagram', 'actionText', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Image Asset Path</label>
                      <input
                        type="text"
                        value={settings.qrPortals.instagram.image}
                        onChange={(e) => updateQrPortal('instagram', 'image', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-[10px]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Official Website */}
                <div className="p-3.5 rounded-xl border border-amber-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="font-bold text-amber-900 text-xs">3. Official Website Portal</span>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">Portal</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Card Title</label>
                      <input
                        type="text"
                        value={settings.qrPortals.website.title}
                        onChange={(e) => updateQrPortal('website', 'title', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Domain / Subtitle</label>
                      <input
                        type="text"
                        value={settings.qrPortals.website.handle}
                        onChange={(e) => updateQrPortal('website', 'handle', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Scan Action Text</label>
                      <input
                        type="text"
                        value={settings.qrPortals.website.actionText}
                        onChange={(e) => updateQrPortal('website', 'actionText', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Image Asset Path</label>
                      <input
                        type="text"
                        value={settings.qrPortals.website.image}
                        onChange={(e) => updateQrPortal('website', 'image', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-[10px]"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Google Maps */}
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="font-bold text-emerald-900 text-xs">4. Google Maps Office &amp; Directions</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Location</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Card Title</label>
                      <input
                        type="text"
                        value={settings.qrPortals.googleMaps.title}
                        onChange={(e) => updateQrPortal('googleMaps', 'title', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Location / Subtitle</label>
                      <input
                        type="text"
                        value={settings.qrPortals.googleMaps.handle}
                        onChange={(e) => updateQrPortal('googleMaps', 'handle', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Scan Action Text</label>
                      <input
                        type="text"
                        value={settings.qrPortals.googleMaps.actionText}
                        onChange={(e) => updateQrPortal('googleMaps', 'actionText', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Image Asset Path</label>
                      <input
                        type="text"
                        value={settings.qrPortals.googleMaps.image}
                        onChange={(e) => updateQrPortal('googleMaps', 'image', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-[10px]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 3: COVER PAGE & HERO (Exact Match to Image 3)             */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'cover' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-4 animate-fadeIn">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <FileText size={16} className="text-amber-500" />
                <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                  COVER PAGE HERO SECTION &amp; VALUE PROPOSITIONS (PAGE 1)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Hero Title</label>
                  <input
                    type="text"
                    value={settings.coverPage.heroTitle}
                    onChange={(e) => updateSection('coverPage', 'heroTitle', e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-bold text-slate-900 focus:border-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Top Badge 1</label>
                  <input
                    type="text"
                    value={settings.coverPage.badge1}
                    onChange={(e) => updateSection('coverPage', 'badge1', e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Hero Subtitle / Value Pitch</label>
                <textarea
                  rows={2}
                  value={settings.coverPage.heroSubtitle}
                  onChange={(e) => updateSection('coverPage', 'heroSubtitle', e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 leading-relaxed focus:border-blue-600 outline-none text-[11px]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Top Badge 2</label>
                <input
                  type="text"
                  value={settings.coverPage.badge2}
                  onChange={(e) => updateSection('coverPage', 'badge2', e.target.value)}
                  className="w-full sm:w-1/2 px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 outline-none"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px]">
                    Featured System Capabilities (Bullets on Page 1):
                  </span>
                  <button
                    type="button"
                    onClick={handleAddFeature}
                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-2 py-1 rounded cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>+ Add Feature Bullet</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {settings.coverPage.features.map((feature, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={feature}
                        onChange={(e) => handleFeatureChange(idx, e.target.value)}
                        className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-slate-900 font-medium focus:border-blue-600 outline-none text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteFeature(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                        title="Delete feature"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 4: TECHNICAL & HARDWARE                                  */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'technical' && (
            <div className="space-y-5 animate-fadeIn">
              {/* SECTION 1: SOLAR PV MODULE CATALOG (TIER-1 BLOOMBERGNEF) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Cpu size={16} className="text-amber-500" />
                    <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                      Solar PV Module Catalog (Tier-1 BloombergNEF)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddModule}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                  >
                    <Plus size={13} className="text-slate-600" />
                    <span>Add Module Model</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {(settings.technical.modules || []).map((mod, idx) => (
                    <div key={mod.id || idx} className="bg-white rounded-lg border border-slate-200 p-3 sm:p-3.5 space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                        <span className="font-bold text-slate-800 text-xs">
                          Module Option #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveModule(idx)}
                          className="text-slate-400 hover:text-rose-500 p-1 rounded transition cursor-pointer"
                          title="Delete Module Option"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Brand Name
                          </label>
                          <input
                            type="text"
                            value={mod.brandName || ''}
                            onChange={(e) => handleUpdateModule(idx, 'brandName', e.target.value)}
                            placeholder="Waaree Solar"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </div>

                        <div className="md:col-span-5">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Model Description
                          </label>
                          <input
                            type="text"
                            value={mod.modelDescription || ''}
                            onChange={(e) => handleUpdateModule(idx, 'modelDescription', e.target.value)}
                            placeholder="Arka Series 550Wp Bi-facial Dual Glass TOPCon (WXS-550)"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Rated Wattage (Wp)
                          </label>
                          <input
                            type="number"
                            value={mod.ratedWattage || ''}
                            onChange={(e) => handleUpdateModule(idx, 'ratedWattage', parseInt(e.target.value, 10) || 0)}
                            placeholder="550"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Cell Tech
                          </label>
                          <input
                            type="text"
                            value={mod.cellTech || ''}
                            onChange={(e) => handleUpdateModule(idx, 'cellTech', e.target.value)}
                            placeholder="N-Type TOPCon 16BB"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </div>

                        <div className="md:col-span-1">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Efficiency
                          </label>
                          <input
                            type="text"
                            value={mod.efficiency || ''}
                            onChange={(e) => handleUpdateModule(idx, 'efficiency', e.target.value)}
                            placeholder="22.3%"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SECTION 2: SOLAR GRID INVERTER CATALOG */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Zap size={16} className="text-blue-500" />
                    <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                      Solar Grid Inverter Catalog
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddInverter}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                  >
                    <Plus size={13} className="text-slate-600" />
                    <span>Add Inverter Model</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {(settings.technical.inverters || []).map((inv, idx) => (
                    <div key={inv.id || idx} className="bg-white rounded-lg border border-slate-200 p-3 sm:p-3.5 space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                        <span className="font-bold text-slate-800 text-xs">
                          Inverter Option #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveInverter(idx)}
                          className="text-slate-400 hover:text-rose-500 p-1 rounded transition cursor-pointer"
                          title="Delete Inverter Option"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                        <div className="md:col-span-3">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Brand Name
                          </label>
                          <input
                            type="text"
                            value={inv.brandName || ''}
                            onChange={(e) => handleUpdateInverter(idx, 'brandName', e.target.value)}
                            placeholder="Sungrow Power"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-7">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Model Description
                          </label>
                          <input
                            type="text"
                            value={inv.modelDescription || ''}
                            onChange={(e) => handleUpdateInverter(idx, 'modelDescription', e.target.value)}
                            placeholder="SG5.0RS Multi-MPPT On-Grid Smart Inverter with Wi-Fi IoT"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                            Efficiency
                          </label>
                          <input
                            type="text"
                            value={inv.efficiency || ''}
                            onChange={(e) => handleUpdateInverter(idx, 'efficiency', e.target.value)}
                            placeholder="98.4%"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SECTION 3: MOUNTING STRUCTURE & ELECTRICAL BALANCE OF SYSTEM (PAGE 2 BOM) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <Layers size={16} className="text-emerald-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Mounting Structure &amp; Electrical Balance of System (Page 2 BOM)
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      MMS Material Type
                    </label>
                    <input
                      type="text"
                      value={settings.technical.mmsMaterialType || settings.technical.structureType || "Hot-Dip Galvanized Iron (GI)"}
                      onChange={(e) => {
                        updateSection('technical', 'mmsMaterialType', e.target.value);
                        updateSection('technical', 'structureType', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Galvanization Zinc Coating
                    </label>
                    <input
                      type="text"
                      value={settings.technical.galvanizationZincCoating || settings.technical.zincCoating || "80 Microns Zinc Coating (IS 4759)"}
                      onChange={(e) => {
                        updateSection('technical', 'galvanizationZincCoating', e.target.value);
                        updateSection('technical', 'zincCoating', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Wind Rating Standard
                    </label>
                    <input
                      type="text"
                      value={settings.technical.windRatingStandard || settings.technical.windSpeed || "Up to 150 km/h (IS 875 Part 3)"}
                      onChange={(e) => {
                        updateSection('technical', 'windRatingStandard', e.target.value);
                        updateSection('technical', 'windSpeed', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      DC Solar Cable Standard
                    </label>
                    <input
                      type="text"
                      value={settings.technical.dcSolarCableStandard || settings.technical.cablesSpec || "Polycab / Siechem 4 / 6 sq.mm TUV Certified Solar DC Cable (EN 50618)"}
                      onChange={(e) => {
                        updateSection('technical', 'dcSolarCableStandard', e.target.value);
                        updateSection('technical', 'cablesSpec', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Earthing Chemical Standard
                    </label>
                    <input
                      type="text"
                      value={settings.technical.earthingChemicalStandard || settings.technical.earthingSpec || "3-Pit Chemical Earthing (Inverter, Structure, Lightning Arrester)"}
                      onChange={(e) => {
                        updateSection('technical', 'earthingChemicalStandard', e.target.value);
                        updateSection('technical', 'earthingSpec', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 4: MOUNTING STRUCTURE OPTIONS (FORM DROPDOWN) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Layers size={16} className="text-emerald-500" />
                    <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                      Mounting Structure Options (Form Dropdown)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddStructureOption}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                  >
                    <Plus size={13} className="text-slate-600" />
                    <span>Add Structure Option</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(settings.technical.structureOptions || []).map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => handleUpdateStructureOption(idx, e.target.value)}
                        className="flex-1 px-3 py-2 border border-slate-200 bg-white rounded-lg text-xs md:text-sm font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveStructureOption(idx)}
                        className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="Delete Structure Option"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 5: PRICING, SUBSIDY & ROI                                */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'pricing' && (
            <div className="space-y-4 animate-fadeIn">
              {/* EPC Rate & GST */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <IndianRupee size={16} className="text-emerald-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    EPC Turnkey Pricing &amp; Statutory GST
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Default Rate per kW (₹)</label>
                    <input
                      type="number"
                      value={settings.pricing.defaultRatePerKw}
                      onChange={(e) => updateSection('pricing', 'defaultRatePerKw', Number(e.target.value) || 52000)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Base benchmark EPC turnkey rate</span>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Statutory GST Bifurcation</label>
                    <input
                      type="text"
                      value={settings.pricing.statutoryGstBifurcation || "70% Goods (5%) + 30% Services (18%)"}
                      onChange={(e) => updateSection('pricing', 'statutoryGstBifurcation', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold text-slate-800"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">MNRE 70:30 Goods 5% / Services 18%</span>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Default Commercial Discount (₹)</label>
                    <input
                      type="number"
                      value={settings.pricing.defaultDiscount}
                      onChange={(e) => updateSection('pricing', 'defaultDiscount', Number(e.target.value) || 6000)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold text-emerald-700"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Turnkey customer discount</span>
                  </div>
                </div>
              </div>

              {/* PM Surya Ghar DBT CFA Subsidy Caps */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Check size={16} className="text-amber-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    PM Surya Ghar DBT CFA Subsidy Tiers
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">1 kW Subsidy Amount (₹)</label>
                    <input
                      type="number"
                      value={settings.pricing.subsidy1kW}
                      onChange={(e) => updateSection('pricing', 'subsidy1kW', Number(e.target.value) || 30000)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">2 kW Subsidy Amount (₹)</label>
                    <input
                      type="number"
                      value={settings.pricing.subsidy2kW}
                      onChange={(e) => updateSection('pricing', 'subsidy2kW', Number(e.target.value) || 60000)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">&ge; 3 kW Maximum Cap (₹)</label>
                    <input
                      type="number"
                      value={settings.pricing.subsidy3kW}
                      onChange={(e) => updateSection('pricing', 'subsidy3kW', Number(e.target.value) || 78000)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold text-emerald-800"
                    />
                  </div>
                </div>
              </div>

              {/* Modeling Constants & Comparative Asset Yields */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Sparkles size={16} className="text-blue-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Generation Metrics &amp; Comparative Asset Yields (Page 3)
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Baseline Tariff (₹/unit)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={settings.pricing.baselineTariff}
                      onChange={(e) => updateSection('pricing', 'baselineTariff', parseFloat(e.target.value) || 8.5)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Solar PV IRR</label>
                    <input
                      type="text"
                      value={settings.pricing.solarIrr}
                      onChange={(e) => updateSection('pricing', 'solarIrr', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Bank FD Return</label>
                    <input
                      type="text"
                      value={settings.pricing.bankFdYield}
                      onChange={(e) => updateSection('pricing', 'bankFdYield', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 text-[11px] mb-0.5">Equity Mutual Funds</label>
                    <input
                      type="text"
                      value={settings.pricing.equityMfYield}
                      onChange={(e) => updateSection('pricing', 'equityMfYield', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 6: WARRANTIES, SCOPE & O&M (Exact Match to Client Images)*/}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'warranties' && (
            <div className="space-y-5 animate-fadeIn">
              {/* SECTION 1: WARRANTY & PERFORMANCE GUARANTEES */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <ShieldCheck size={16} className="text-emerald-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Warranty &amp; Performance Guarantees
                  </h3>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      25-Year Linear Performance Warranty Statement
                    </label>
                    <input
                      type="text"
                      value={settings.warranties.linearPerformanceStatement || settings.warranties.modulePerformance || "25-Year Linear Performance Warranty (≥ 98% Year 1, ≤ 0.55%/yr linear degradation, ≥ 84.8% at Year 25)"}
                      onChange={(e) => {
                        updateSection('warranties', 'linearPerformanceStatement', e.target.value);
                        updateSection('warranties', 'modulePerformance', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Solar PV Module Workmanship Defect Warranty
                    </label>
                    <input
                      type="text"
                      value={settings.warranties.moduleWorkmanship || settings.warranties.moduleProduct || "12-Year Comprehensive Manufacturer Product Workmanship Defect Warranty"}
                      onChange={(e) => {
                        updateSection('warranties', 'moduleWorkmanship', e.target.value);
                        updateSection('warranties', 'moduleProduct', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Inverter Standard Warranty
                    </label>
                    <input
                      type="text"
                      value={settings.warranties.inverterWarranty || settings.warranties.inverter || "10-Year Standard Manufacturer Repair / Replacement Warranty"}
                      onChange={(e) => {
                        updateSection('warranties', 'inverterWarranty', e.target.value);
                        updateSection('warranties', 'inverter', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Comprehensive Free Workmanship &amp; Preventive AMC
                    </label>
                    <input
                      type="text"
                      value={settings.warranties.comprehensiveWorkmanshipAmc || settings.warranties.workmanshipAmc || "5-Year Comprehensive Free AMC & Preventive Maintenance by M/s. SRIMAAN SOLAR SOLUTIONS"}
                      onChange={(e) => {
                        updateSection('warranties', 'comprehensiveWorkmanshipAmc', e.target.value);
                        updateSection('warranties', 'workmanshipAmc', e.target.value);
                      }}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: SCOPE OF WORK RESPONSIBILITY MATRIX (PAGE 5 TABLE) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <PenTool size={16} className="text-blue-500" />
                    <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                      Scope of Work Responsibility Matrix (Page 5 Table)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddScopeItem}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                  >
                    <Plus size={13} className="text-slate-600" />
                    <span>Add Scope Item</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(settings.warranties.scopeMatrix || []).map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-lg border border-slate-200 p-2.5 sm:p-3 flex flex-wrap sm:flex-nowrap items-center gap-3 shadow-2xs"
                    >
                      <input
                        type="text"
                        value={item.description || ''}
                        onChange={(e) => handleUpdateScopeItem(idx, 'description', e.target.value)}
                        placeholder="Deliverable / Responsibility Scope description..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />

                      <div className="flex items-center gap-4 shrink-0 px-2">
                        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={item.scope === 'epc'}
                            onChange={() => handleUpdateScopeItem(idx, 'scope', 'epc')}
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                          />
                          <span>EPC Scope</span>
                        </label>

                        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={item.scope === 'client'}
                            onChange={() => handleUpdateScopeItem(idx, 'scope', 'client')}
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                          />
                          <span>Client Scope</span>
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveScopeItem(idx)}
                        className="text-slate-400 hover:text-rose-500 p-1.5 rounded transition cursor-pointer shrink-0"
                        title="Delete Scope Item"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* SECTION 3: AUTHORIZED SIGNATORY & OFFICIAL RUBBER STAMP (PAGE 3) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <BadgeCheck size={16} className="text-amber-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Authorized Signatory &amp; Official Rubber Stamp (Page 3)
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Signatory Name
                    </label>
                    <input
                      type="text"
                      value={settings.authorization?.signatoryName || "T. Ravindra Chary"}
                      onChange={(e) => updateSection('authorization', 'signatoryName', e.target.value)}
                      placeholder="e.g. T. Ravindra Chary"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Designation / Title
                    </label>
                    <input
                      type="text"
                      value={settings.authorization?.signatoryTitle || "Managing Director & Project Head"}
                      onChange={(e) => updateSection('authorization', 'signatoryTitle', e.target.value)}
                      placeholder="e.g. Managing Director & Project Head"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Approval Badge Label
                    </label>
                    <input
                      type="text"
                      value={settings.authorization?.approvedBadge || "Approved & Signed"}
                      onChange={(e) => updateSection('authorization', 'approvedBadge', e.target.value)}
                      placeholder="e.g. Approved & Signed"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Stamp Top Circular Text
                    </label>
                    <input
                      type="text"
                      value={settings.authorization?.stampTop || "★ SRIMAAN SOLAR SOLUTIONS ★"}
                      onChange={(e) => updateSection('authorization', 'stampTop', e.target.value)}
                      placeholder="e.g. ★ SRIMAAN SOLAR SOLUTIONS ★"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Stamp Center Text
                    </label>
                    <input
                      type="text"
                      value={settings.authorization?.stampCenter || "AUTHORIZED"}
                      onChange={(e) => updateSection('authorization', 'stampCenter', e.target.value)}
                      placeholder="e.g. AUTHORIZED"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 text-[11px] mb-1">
                      Stamp Bottom Circular Text
                    </label>
                    <input
                      type="text"
                      value={settings.authorization?.stampBottom || "TECHNICAL EPC DIVISION"}
                      onChange={(e) => updateSection('authorization', 'stampBottom', e.target.value)}
                      placeholder="e.g. TECHNICAL EPC DIVISION"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 7: PORTFOLIO & SHOWCASE                                  */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'portfolio' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Image size={16} className="text-amber-500" />
                  <h3 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                    Completed Project Showcase Cards
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  Featured commercial and residential installations
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {settings.portfolio.map((proj, idx) => (
                  <div key={proj.id} className="p-3 border border-slate-200 rounded-xl bg-slate-50 flex items-center gap-3">
                    <img 
                      src={proj.image} 
                      alt={proj.title} 
                      className="w-16 h-16 rounded-lg object-cover border border-slate-300 shrink-0" 
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.2 rounded">
                          {proj.type}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">#{idx + 1}</span>
                      </div>
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => {
                          const updated = [...settings.portfolio];
                          updated[idx].title = e.target.value;
                          setSettings(prev => ({ ...prev, portfolio: updated }));
                        }}
                        className="w-full px-2 py-0.5 bg-white border border-slate-300 rounded font-bold text-xs"
                      />
                      <input
                        type="text"
                        value={proj.location}
                        onChange={(e) => {
                          const updated = [...settings.portfolio];
                          updated[idx].location = e.target.value;
                          setSettings(prev => ({ ...prev, portfolio: updated }));
                        }}
                        className="w-full px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] text-slate-600"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* ============================================================== */}
        {/* 4. BOTTOM ACTION FOOTER (Exact Match to Image 2)               */}
        {/* ============================================================== */}
        <div className="bg-white px-5 py-3 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            Back to Dashboard
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#07132c] hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-md transition cursor-pointer"
          >
            {showSavedToast ? <Check size={14} className="text-emerald-400" /> : <Save size={14} className="text-amber-400" />}
            <span>{showSavedToast ? 'Settings Saved Successfully!' : 'Save All Configuration Settings'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};

export default SettingsModal;
