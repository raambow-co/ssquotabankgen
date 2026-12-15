import React, { useState, useEffect, useRef, Component, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { QuotationFormView } from './components/QuotationFormView';
import { ProposalPreviewModal } from './components/ProposalPreviewModal';
import { SettingsModal } from './components/SettingsModal';
import { LoginView } from './components/LoginView';

const OcrDevTestView = import.meta.env.DEV
  ? React.lazy(() => import('./components/OcrDevTestView'))
  : () => null;
import ASSETS from './assets/assetsData';
import { 
  INITIAL_QUOTATION_DATA, 
  INITIAL_SAVED_QUOTATIONS, 
  DEFAULT_COMPANY, 
  DEFAULT_BANK,
  DEFAULT_BANK2,
  DEFAULT_BOM,
  DEFAULT_TERMS
} from './data/defaultData';
import { generateRefNo, generateMasterRefNo, formatDateToPDFStyle, calculateSubsidy, calculateEnergyMetrics, calculateArea, calculatePayback } from './utils/calculations';
import { syncMasterCustomerToSubDocuments } from './utils/customerSync';
import { terminateOcrWorker } from './services/ocrService';
import { saveGeminiConfig } from './services/geminiExtractService';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { 
  saveQuotationToCloud, 
  deleteQuotationFromCloud, 
  subscribeQuotations, 
  saveSettingsToCloud, 
  subscribeSettings, 
  seedInitialQuotationsIfEmpty,
  subscribeAuthState,
  logoutUser,
  isAuthorizedUser,
  mergeQuotationsPreferNewer
} from './services/firebase';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center">
          <AlertTriangle size={48} className="text-amber-400 mb-4" />
          <h2 className="text-xl font-bold mb-2">Something went wrong while rendering the view</h2>
          <p className="text-slate-400 text-sm max-w-md mb-4">
            {this.state.error?.message || "An unexpected error occurred."}
          </p>
          <button
            onClick={() => {
              localStorage.removeItem('srimaan_solar_proposals_db');
              window.location.reload();
            }}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md shadow"
          >
            Reset Database &amp; Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AppContent({ user, onLogout }) {
  // Navigation view: 'dashboard' | 'form' | 'preview'
  const [currentView, setCurrentView] = useState('dashboard');
  const [previewFormat, setPreviewFormat] = useState('bank'); // 'bank' | 'customer'

  // Quotations list in database (auto-migrating existing records to include latest bank2 & registered office)
  const [quotations, setQuotations] = useState(() => {
    try {
      const saved = localStorage.getItem('srimaan_solar_proposals_db');
      const list = saved ? JSON.parse(saved) : INITIAL_SAVED_QUOTATIONS;
      if (Array.isArray(list) && list.length > 0) {
        return list.map(q => ({
          ...q,
          company: {
            ...DEFAULT_COMPANY,
            ...(q.company || {}),
            name: q.company?.name || q.company?.legalName || q.company?.tradeName || DEFAULT_COMPANY.name,
            gstNo: q.company?.gstNo || q.company?.gstin || DEFAULT_COMPANY.gstNo,
            panNo: q.company?.panNo || q.company?.pan || DEFAULT_COMPANY.panNo,
            vendorRegNo: q.company?.vendorRegNo || q.company?.cin || DEFAULT_COMPANY.vendorRegNo,
            officeAddress: q.company?.officeAddress || q.company?.address || DEFAULT_COMPANY.officeAddress,
            registeredOffice: "6-210 SRIRAMNAGAR BEHIND AUTONAGAR WARANGAL X ROAD, Edulapuram Muncipalty, Khammam district, Telangana State 507003",
            addressLine1: (q.company?.addressLine1 && q.company.addressLine1.includes('SRIRAMNAGAR')) 
              ? q.company.addressLine1 
              : "6-210 SRIRAMNAGAR BEHIND AUTONAGAR WARANGAL X ROAD, Edulapuram Muncipalty, Khammam district, Telangana State 507003"
          },
          bank: q.bank || DEFAULT_BANK,
          bank2: q.bank2 || DEFAULT_BANK2
        }));
      }
      return INITIAL_SAVED_QUOTATIONS;
    } catch {
      return INITIAL_SAVED_QUOTATIONS;
    }
  });

  // Current active quotation for edit or preview
  const [activeQuotation, setActiveQuotation] = useState(() => quotations[0] || INITIAL_QUOTATION_DATA);

  // Settings modal
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [companySettings, setCompanySettings] = useState(() => {
    try {
      const saved = localStorage.getItem('srimaan_company_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.registeredOffice && parsed.registeredOffice.includes('SRIRAMNAGAR')) {
          return parsed;
        }
      }
      return DEFAULT_COMPANY;
    } catch {
      return DEFAULT_COMPANY;
    }
  });
  const [bankSettings, setBankSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('srimaan_bank_settings');
      return saved ? JSON.parse(saved) : DEFAULT_BANK;
    } catch {
      return DEFAULT_BANK;
    }
  });
  const [bank2Settings, setBank2Settings] = useState(() => {
    try {
      const saved = localStorage.getItem('srimaan_bank2_settings');
      return saved ? JSON.parse(saved) : DEFAULT_BANK2;
    } catch {
      return DEFAULT_BANK2;
    }
  });

  const [cloudStatus, setCloudStatus] = useState('connecting'); // 'connecting' | 'connected' | 'offline'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);

  // Sync quotations to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('srimaan_solar_proposals_db', JSON.stringify(quotations));
    } catch (e) {
      console.error(e);
    }
  }, [quotations]);

  // Keep ref to latest local quotations for safe merge when Firestore updates arrive
  const quotationsRef = useRef(quotations);
  useEffect(() => {
    quotationsRef.current = quotations;
  }, [quotations]);

  // Subscribe to real-time Cloud Firestore updates ONLY for authorized UID
  useEffect(() => {
    if (!isAuthorizedUser(user)) {
      setCloudStatus('offline');
      return undefined;
    }

    let isInitial = true;
    let hadSubscriptionError = false;

    const unsubscribeQuotes = subscribeQuotations(
      (cloudQuotes, meta = {}) => {
        if (hadSubscriptionError) return;
        if (cloudQuotes && cloudQuotes.length > 0) {
          const { merged, pendingToPush } = mergeQuotationsPreferNewer(quotationsRef.current, cloudQuotes);
          setQuotations(merged);
          setCloudStatus('connected');
          setLastSyncedAt(new Date());
          // Best-effort sync of any newer offline-pending records back to cloud
          pendingToPush.forEach((pq) => {
            saveQuotationToCloud(pq).then((res) => {
              if (res?.success) {
                setQuotations((prev) =>
                  prev.map((q) => (q.id === pq.id ? { ...q, _pendingCloudSync: false } : q))
                );
              }
            }).catch(() => {});
          });
        } else if (isInitial && !meta.fromCache) {
          seedInitialQuotationsIfEmpty(quotationsRef.current, meta).then((res) => {
            if (res?.success) {
              setCloudStatus('connected');
              setLastSyncedAt(new Date());
            } else if (res?.error) {
              setCloudStatus('offline');
            }
          });
        } else {
          setCloudStatus(meta.fromCache ? 'offline' : 'connected');
          if (!meta.fromCache) setLastSyncedAt(new Date());
        }
        isInitial = false;
      },
      (err) => {
        hadSubscriptionError = true;
        console.warn('Firestore offline or permission error, using local cache:', err?.code || err?.message);
        setCloudStatus('offline');
      }
    );

    const unsubscribeSettings = subscribeSettings(
      (cloudSettings) => {
        if (cloudSettings) {
          if (cloudSettings.company) {
            setCompanySettings(cloudSettings.company);
            try { localStorage.setItem('srimaan_company_settings', JSON.stringify(cloudSettings.company)); } catch {}
          }
          if (cloudSettings.bank) {
            setBankSettings(cloudSettings.bank);
            try { localStorage.setItem('srimaan_bank_settings', JSON.stringify(cloudSettings.bank)); } catch {}
          }
          if (cloudSettings.bank2) {
            setBank2Settings(cloudSettings.bank2);
            try { localStorage.setItem('srimaan_bank2_settings', JSON.stringify(cloudSettings.bank2)); } catch {}
          }
          if (cloudSettings.masterSettings) {
            try { localStorage.setItem('srimaan_master_settings', JSON.stringify(cloudSettings.masterSettings)); } catch {}
            if (cloudSettings.masterSettings?.ai?.geminiApiKey) {
              saveGeminiConfig({
                apiKey: cloudSettings.masterSettings.ai.geminiApiKey,
                model: cloudSettings.masterSettings.ai.geminiModel
              });
            }
          }
          setCloudStatus('connected');
          setLastSyncedAt(new Date());
        }
      },
      (err) => {
        console.warn('Firestore settings listener error:', err?.code || err?.message);
      }
    );

    return () => {
      unsubscribeQuotes();
      unsubscribeSettings();
    };
  }, [user?.uid]);

  // Handler: Start New Quotation
  const handleStartNewQuotation = () => {
    const nextSeq = quotations.length + 1;
    const masterRef = generateMasterRefNo(nextSeq);
    const randomSeq = Math.floor(Math.random() * 8999999) + 1000000;
    const initialConsumerNo = `TSNPDCL-${randomSeq}`;
    const initialKw = 3;
    const energy = calculateEnergyMetrics(initialKw);
    const area = calculateArea(initialKw);
    const subsidy = calculateSubsidy(initialKw);
    const customerCost = 260000;
    const bankCost = 295000;
    const panelWattage = 600;
    const panels = Math.ceil((initialKw * 1000) / panelWattage); // 5 modules (3000Wp / 600Wp)
    const moduleBrand = "Waaree Energies";
    const payback = calculatePayback(customerCost - subsidy, Number(energy.energyPerYear), 8);

    const newQuote = {
      id: `quote-${Date.now()}`,
      sequenceNumber: nextSeq,
      masterRefNo: masterRef,
      refNo: initialConsumerNo,
      date: formatDateToPDFStyle(new Date()),
      status: "Draft",
      proposalTitle: `DETAILED TECHNO OFFER FOR THE SUPPLY OF ${initialKw}KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM`,
      customer: {
        name: "",
        company: "",
        addressLine1: "",
        district: "Nizamabad",
        state: "TELANGANA",
        pinCode: "",
        phone: "",
        email: "",
        consumerNo: initialConsumerNo,
        connectedLoad: "0",
        phase: "Single Phase (1-Phase 230V)",
        rooftopType: "RCC Flat Concrete Terrace",
        category: "Domestic Category"
      },
      company: companySettings,
      bank: bankSettings,
      system: {
        capacityKw: initialKw,
        panelsCount: panels,
        panelWattage: panelWattage,
        moduleBrand: moduleBrand,
        phase: "Single Phase (1-Phase 230V)",
        rooftopType: "RCC Flat Concrete Terrace",
        inverterBrand: `${initialKw} KW inverter (Polycab Solar inverter)`,
        structureType: "GI Module 7FT/6FT Mounting structure Designed Wind Load Resistance: 180Kmph, Hotdip Legs And G.I Rafter/Periling (AS PER SITE REQUIRMENT…BASIC AND HEIGHT )",
        energyPerDay: energy.energyPerDay,
        energyPerMonth: energy.energyPerMonth,
        energyPerYear: energy.energyPerYear,
        areaRequired: area,
        areaSystemKw: `${initialKw}kW`
      },
      pricing: {
        totalCost: customerCost,
        customerCost: customerCost,
        bankCost: bankCost,
        subsidyAmount: subsidy,
        afterSubsidyCost: customerCost - subsidy,
        bankNetCost: bankCost - subsidy,
        electricityTariff: 8,
        annualSavings: payback.annualSavings,
        paybackYears: payback.paybackYears
      },
      receipt: {
        receiptNo: masterRef,
        receiptDate: formatDateToPDFStyle(new Date()),
        advanceAmount: Math.round(customerCost * 0.1),
        paymentMode: "Bank Transfer / RTGS / NEFT / UPI",
        txnReference: "",
        reasonForPayment: "Start the work of Enhancement of contract load and Feasibility permission.",
        receiverName: "T.RAVINDRA CHARY",
        receiverPhone: "9347416140",
        receivedOnBehalfOf: "Srimaan Solar Solutions"
      },
      invoice: {
        invoiceNo: masterRef,
        invoiceDate: formatDateToPDFStyle(new Date()),
        hsnGoods: "8504",
        sacServices: "9954"
      },
      bom: DEFAULT_BOM(initialKw, `${initialKw} KW inverter (Polycab Solar inverter)`, moduleBrand, null, panelWattage),
      terms: DEFAULT_TERMS
    };

    setActiveQuotation(newQuote);
    setCurrentView('form');
  };

  // Handler: Edit Quotation
  const handleEditQuotation = (quote) => {
    setActiveQuotation(quote);
    setCurrentView('form');
  };

  // Handler: Preview Quotation (with format support: 'bank' | 'customer')
  const handlePreviewQuotation = (quote, format = 'bank') => {
    setActiveQuotation(quote);
    setPreviewFormat(format);
    setCurrentView('preview');
  };

  // Handler: Save Quotation
  const handleSaveQuotation = (savedQuote) => {
    const existingIndex = quotations.findIndex(q => q.id === savedQuote.id);
    const prevQuote = existingIndex >= 0 ? quotations[existingIndex] : null;
    const syncedQuote = syncMasterCustomerToSubDocuments(prevQuote, savedQuote);
    const stampedQuote = {
      ...syncedQuote,
      updatedAt: new Date().toISOString(),
      _pendingCloudSync: true
    };
    let updated;
    if (existingIndex >= 0) {
      updated = [...quotations];
      updated[existingIndex] = stampedQuote;
    } else {
      updated = [stampedQuote, ...quotations];
    }
    setQuotations(updated);
    setActiveQuotation(stampedQuote);
    // Real-time Cloud Firestore save
    saveQuotationToCloud(stampedQuote)
      .then((res) => {
        if (res?.success) {
          setQuotations((prev) => prev.map((q) => (q.id === stampedQuote.id ? { ...q, _pendingCloudSync: false } : q)));
        }
      })
      .catch(err => console.warn('Cloud save error:', err));
  };

  // Handler: Duplicate Quotation
  const handleDuplicateQuotation = (quote) => {
    const nextSeq = quotations.length + 1;
    const masterRef = generateMasterRefNo(nextSeq);
    const randomSeq = Math.floor(Math.random() * 8999999) + 1000000;
    const newConsumerNo = `TSNPDCL-${randomSeq}`;
    const rawDuplicated = {
      ...JSON.parse(JSON.stringify(quote)),
      id: `quote-${Date.now()}`,
      sequenceNumber: nextSeq,
      masterRefNo: masterRef,
      refNo: newConsumerNo,
      date: formatDateToPDFStyle(new Date()),
      updatedAt: new Date().toISOString(),
      _pendingCloudSync: true,
      status: "Draft",
      customer: {
        ...quote.customer,
        name: `${quote.customer?.name || 'Customer'} (Copy)`,
        consumerNo: newConsumerNo
      },
      receipt: {
        ...(quote.receipt || {}),
        receiptNo: masterRef,
        receiptDate: formatDateToPDFStyle(new Date())
      },
      invoice: {
        ...(quote.invoice || {}),
        invoiceNo: masterRef,
        invoiceDate: formatDateToPDFStyle(new Date())
      }
    };
    const duplicated = syncMasterCustomerToSubDocuments(quote, rawDuplicated);
    setQuotations([duplicated, ...quotations]);
    // Real-time Cloud Firestore save
    saveQuotationToCloud(duplicated)
      .then((res) => {
        if (res?.success) {
          setQuotations((prev) => prev.map((q) => (q.id === duplicated.id ? { ...q, _pendingCloudSync: false } : q)));
        }
      })
      .catch(err => console.warn('Cloud duplicate error:', err));
  };

  // Handler: Delete Quotation
  const handleDeleteQuotation = (id) => {
    if (window.confirm("Are you sure you want to delete this quotation?")) {
      const updated = quotations.filter(q => q.id !== id);
      setQuotations(updated);
      // Real-time Cloud Firestore delete
      deleteQuotationFromCloud(id).catch(err => console.warn('Cloud delete error:', err));
    }
  };

  // Handler: Save Settings
  const handleSaveSettings = ({ company, bank, bank2, masterSettings }) => {
    setCompanySettings(company);
    setBankSettings(bank);
    if (bank2) setBank2Settings(bank2);
    localStorage.setItem('srimaan_company_settings', JSON.stringify(company));
    localStorage.setItem('srimaan_bank_settings', JSON.stringify(bank));
    if (bank2) localStorage.setItem('srimaan_bank2_settings', JSON.stringify(bank2));
    if (masterSettings) localStorage.setItem('srimaan_master_settings', JSON.stringify(masterSettings));

    // Save to Cloud Firestore
    saveSettingsToCloud({ company, bank, bank2, masterSettings }).catch(err => console.warn('Cloud settings save error:', err));

    // Update active quotation company & bank if present
    setActiveQuotation(prev => ({
      ...prev,
      company,
      bank,
      bank2: bank2 || prev.bank2 || DEFAULT_BANK2,
      masterSettings: masterSettings || prev.masterSettings
    }));
  };

  // Handler: Manual Force Sync All Data to Cloud Firestore
  const handleManualSyncAllToCloud = async () => {
    setIsCloudSyncing(true);
    try {
      let syncedAll = true;
      for (const q of quotations) {
        const res = await saveQuotationToCloud(q);
        if (res?.success) {
          setQuotations((prev) => prev.map((item) => (item.id === q.id ? { ...item, _pendingCloudSync: false } : item)));
        } else {
          syncedAll = false;
        }
      }
      let master = {};
      try {
        const raw = localStorage.getItem('srimaan_master_settings');
        if (raw) master = JSON.parse(raw);
      } catch (e) {
        // ignore
      }
      const settingsRes = await saveSettingsToCloud({
        company: companySettings,
        bank: bankSettings,
        bank2: bank2Settings,
        masterSettings: master
      });
      if (!syncedAll || settingsRes?.success === false) {
        return { success: false, error: settingsRes?.error || 'One or more quotations failed to sync' };
      }
      setCloudStatus('connected');
      setLastSyncedAt(new Date());
      return { success: true };
    } catch (error) {
      console.error('Manual sync all error:', error);
      return { success: false, error };
    } finally {
      setIsCloudSyncing(false);
    }
  };

  // Handler: Update active quotation and sync immediately to Cloud Firestore
  const handleUpdateActiveQuotation = (updated) => {
    const stamped = {
      ...updated,
      updatedAt: new Date().toISOString(),
      _pendingCloudSync: true
    };
    setActiveQuotation(stamped);
    setQuotations(prevQuotes => {
      const existingIndex = prevQuotes.findIndex(q => q.id === stamped.id);
      let updatedList;
      if (existingIndex >= 0) {
        updatedList = [...prevQuotes];
        updatedList[existingIndex] = stamped;
      } else {
        updatedList = [stamped, ...prevQuotes];
      }
      return updatedList;
    });
    saveQuotationToCloud(stamped)
      .then((res) => {
        if (res?.success) {
          setQuotations((prev) => prev.map((q) => (q.id === stamped.id ? { ...q, _pendingCloudSync: false } : q)));
        }
      })
      .catch(err => console.warn('Cloud update error:', err));
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col antialiased">
      {/* Top Navigation Bar */}
      {currentView !== 'preview' && (
        <Navbar 
          currentView={currentView}
          onNavigate={(view) => {
            if (view === 'create') {
              handleStartNewQuotation();
            } else {
              setCurrentView(view);
            }
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          cloudStatus={cloudStatus}
          lastSyncedAt={lastSyncedAt}
          onLogout={onLogout}
          userEmail={user?.email}
        />
      )}

      {/* Main View Router */}
      <main className="flex-1 flex flex-col">
        {currentView === 'dashboard' && (
          <DashboardView
            quotations={quotations}
            onNewQuotation={handleStartNewQuotation}
            onEditQuotation={handleEditQuotation}
            onPreviewQuotation={handlePreviewQuotation}
            onDuplicateQuotation={handleDuplicateQuotation}
            onDeleteQuotation={handleDeleteQuotation}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}

        {currentView === 'form' && (
          <QuotationFormView
            quotation={activeQuotation}
            onSave={handleSaveQuotation}
            onBack={() => setCurrentView('dashboard')}
            onLivePreview={(updatedQuote, format = 'bank') => {
              setActiveQuotation(updatedQuote);
              setPreviewFormat(format);
              setCurrentView('preview');
            }}
          />
        )}

        {currentView === 'preview' && (
          <ProposalPreviewModal
            quotation={activeQuotation}
            initialFormat={previewFormat}
            onBack={() => setCurrentView('form')}
            onEdit={() => setCurrentView('form')}
            onUpdateQuotation={handleUpdateActiveQuotation}
          />
        )}

        {import.meta.env.DEV && currentView === 'ocr-dev' && (
          <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading Dev OCR Lab...</div>}>
            <OcrDevTestView onBack={() => setCurrentView('dashboard')} />
          </Suspense>
        )}
      </main>

      {/* Global Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        currentCompany={companySettings}
        currentBank={bankSettings}
        currentBank2={bank2Settings}
        cloudStatus={cloudStatus}
        lastSyncedAt={lastSyncedAt}
        isCloudSyncing={isCloudSyncing}
        onSyncAllToCloud={handleManualSyncAllToCloud}
      />
    </div>
  );
}

export function App() {
  const [authStatus, setAuthStatus] = useState('initializing'); // 'initializing' | 'unauthenticated' | 'authorized' | 'unauthorized'
  const [authUser, setAuthUser] = useState(null);
  const [authError, setAuthError] = useState('');
  const unauthorizedFlagRef = useRef(false);

  useEffect(() => {
    const unsubscribe = subscribeAuthState({
      onAuthorized: (user) => {
        unauthorizedFlagRef.current = false;
        setAuthUser(user);
        setAuthError('');
        setAuthStatus('authorized');
      },
      onUnauthenticated: () => {
        setAuthUser(null);
        if (unauthorizedFlagRef.current) {
          unauthorizedFlagRef.current = false;
          setAuthStatus('unauthorized');
        } else {
          setAuthStatus('unauthenticated');
        }
      },
      onUnauthorized: (message) => {
        unauthorizedFlagRef.current = true;
        setAuthUser(null);
        setAuthError(message);
        setAuthStatus('unauthorized');
      }
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    unauthorizedFlagRef.current = false;
    setAuthError('');
    try {
      await terminateOcrWorker();
    } catch {
      // Ignore worker teardown error
    }
    await logoutUser();
    setAuthUser(null);
    setAuthStatus('unauthenticated');
  };

  return (
    <ErrorBoundary>
      {authStatus === 'initializing' ? (
        <div className="min-h-screen bg-[#0b132b] flex flex-col items-center justify-center p-6 text-center text-white antialiased">
          <div className="h-16 w-36 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-lg mb-5">
            <img
              src={ASSETS.srimaan_logo}
              alt="Srimaan Solar Solutions"
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-200">
            <Loader2 size={18} className="animate-spin text-amber-400" />
            <span>Verifying session...</span>
          </div>
        </div>
      ) : authStatus === 'authorized' && isAuthorizedUser(authUser) ? (
        <AppContent user={authUser} onLogout={handleLogout} />
      ) : (
        <LoginView
          externalError={authError}
          onClearExternalError={() => setAuthError('')}
        />
      )}
    </ErrorBoundary>
  );
}

export default App;
