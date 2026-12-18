import React, { useState } from 'react';
import { 
  ArrowLeft, Eye, Save, User, Zap, DollarSign, Clock, 
  CheckCircle2, Plus, Trash2, RotateCcw, Sparkles, Building2, Receipt, FileText, Layers,
  AlertTriangle, Download
} from 'lucide-react';
import { 
  TELANGANA_DISTRICTS, ANDHRA_DISTRICTS, STATES_LIST, 
  CAPACITY_PRESETS, MODULE_BRANDS, MODULE_WATTAGE_PRESETS, INVERTER_BRANDS, STRUCTURE_OPTIONS 
} from '../data/defaultData';
import { 
  formatINR, formatINRDecimal, calculateSubsidy, isDomesticCategory, calculateEnergyMetrics, 
  calculateArea, calculatePayback, calculateGSTBreakdown, generateRefNo, formatDateToPDFStyle,
  getExportFileName
} from '../utils/calculations';
import { syncMasterCustomerToSubDocuments } from '../utils/customerSync';
import {
  markFieldStatusClean,
  applyAlternativeFieldValue
} from '../utils/autofillEngine';
import {
  FORM_FIELD_REGISTRY,
  evaluateAllDocumentsReadiness,
  validateDocumentGeneration,
  getFieldVisualStatus,
  getSmartInputToneClasses
} from '../utils/documentValidation';
import { SmartFieldLabel } from './SmartFieldStatus';
import { SmartAutoFillModal } from './SmartAutoFillModal';

export const QuotationFormView = ({ 
  quotation, 
  onSave, 
  onBack, 
  onLivePreview 
}) => {
  const [formData, setFormData] = useState(() => ({
    ...quotation,
    bank: quotation.bank || {
      bankName: "HDFC BANK",
      accountName: "SRIMAAN SOLAR SOLUTIONS",
      accountNo: "50200095253784",
      ifscCode: "HDFC0001631"
    },
    bank2: quotation.bank2 || {
      bankName: "STATE BANK OF INDIA",
      accountName: "SRIMAAN SOLAR SOLUTIONS",
      accountNo: "44813579950",
      ifscCode: "SBIN0065049"
    }
  }));
  const [activeTab, setActiveTab] = useState('client'); // 'client', 'system', 'pricing', 'milestones', 'discom'
  const [savedSuccessMsg, setSavedSuccessMsg] = useState(false);
  const [isSmartAutoFillOpen, setIsSmartAutoFillOpen] = useState(false);
  const [autofillBanner, setAutofillBanner] = useState('');
  const [extractionSummary, setExtractionSummary] = useState(null);
  const [docValidationAlert, setDocValidationAlert] = useState('');
  const [pendingGenerateConfirm, setPendingGenerateConfirm] = useState(null);
  const [sessionInstallPhotos, setSessionInstallPhotos] = useState([]);

  const toneCls = (fieldPath, base = 'w-full px-3 py-2 border rounded-lg text-slate-900 focus:outline-none') =>
    `${base} ${getSmartInputToneClasses(getFieldVisualStatus(fieldPath, formData).tone)}`;

  const handleMarkFieldVerified = (fieldPath) => {
    setFormData((prev) => markFieldStatusClean(prev, fieldPath, 'verified'));
  };

  const handleUseAlternative = (fieldPath, altValue) => {
    setFormData((prev) => applyAlternativeFieldValue(prev, fieldPath, altValue));
  };

  const jumpToField = (fieldPath) => {
    const reg = FORM_FIELD_REGISTRY[fieldPath];
    if (!reg) return;
    setActiveTab(reg.tab);
    setTimeout(() => {
      if (typeof document !== 'undefined' && reg.elementId) {
        const el = document.getElementById(reg.elementId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus?.();
        }
      }
    }, 60);
  };

  // Field updater (Enforces quotation number = Electricity Consumer Number UNC/USC)
  const updateField = (section, field, value) => {
    if ((section === 'customer' && field === 'consumerNo') || (!section && field === 'refNo')) {
      setFormData(prev => markFieldStatusClean({
        ...prev,
        refNo: value,
        customer: {
          ...prev.customer,
          consumerNo: value
        }
      }, 'customer.consumerNo', 'manual'));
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
        return markFieldStatusClean({
          ...prev,
          customer: {
            ...prev.customer,
            category: value
          },
          pricing: {
            ...prev.pricing,
            subsidyAmount: newSubsidy,
            afterSubsidyCost: newCustNet,
            bankNetCost: Math.max(0, bCost - newSubsidy),
            annualSavings: payback.annualSavings,
            paybackYears: payback.paybackYears
          }
        }, 'customer.category', 'manual');
      });
      return;
    }

    if (section) {
      const fieldPath = `${section}.${field}`;
      setFormData(prev => markFieldStatusClean({
        ...prev,
        [section]: {
          ...prev[section],
          [field]: value
        }
      }, fieldPath, 'manual'));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  // Receipt field updater
  const updateReceiptField = (field, value) => {
    setFormData(prev => markFieldStatusClean({
      ...prev,
      receipt: {
        ...(prev.receipt || {}),
        [field]: value
      }
    }, `receipt.${field}`, 'manual'));
  };

  // DISCOM field updater (marks field manual so future OCR uploads never overwrite it)
  const updateDiscomField = (field, value) => {
    setFormData(prev => markFieldStatusClean({
      ...prev,
      discom: {
        ...(prev.discom || {}),
        [field]: value
      }
    }, `discom.${field}`, 'manual'));
  };

  // Quick capacity preset handler
  const handleApplyPreset = (preset) => {
    const isDomestic = isDomesticCategory(formData.customer?.category);
    const kw = preset.kw;
    const energy = calculateEnergyMetrics(kw);
    const area = calculateArea(kw);
    const subsidy = isDomestic ? preset.subsidy : 0;
    const customerCost = preset.cost;
    const bankCost = preset.bankCost || Math.round(preset.cost * 1.12);
    const totalCost = customerCost;
    const netCost = customerCost - subsidy;
    const bankNet = bankCost - subsidy;
    const payback = calculatePayback(netCost, energy.energyPerYear, formData.pricing.electricityTariff);
    const panelWattage = parseFloat(formData.system.panelWattage) || 600;
    const panelsCount = Math.max(1, Math.round((kw * 1000) / panelWattage));
    const moduleBrand = formData.system.moduleBrand || 'Adani Solar';

    // Update BOM descriptions with new capacity and Item 1 quantity
    const updatedBom = formData.bom.map((item, idx) => {
      let desc = item.description;
      desc = desc.replace(/\b\d+(\.\d+)?\s*KW\b/gi, `${kw}KW`);
      desc = desc.replace(/\b\d+(\.\d+)?\s*kWp\b/gi, `${kw}kWp`);
      let qty = item.qty;
      if (idx === 0) {
        qty = `${panelsCount} Nos`;
        desc = `Solar PV module: ${panelWattage}Wp TOPCon / Mono PERC DCR (${moduleBrand})`;
      }
      return { ...item, description: desc, qty };
    });

    setFormData(prev => ({
      ...prev,
      system: {
        ...prev.system,
        capacityKw: kw,
        panelsCount: panelsCount,
        panelWattage: panelWattage,
        moduleBrand: moduleBrand,
        phase: preset.phase,
        energyPerDay: energy.energyPerDay,
        energyPerMonth: energy.energyPerMonth,
        energyPerYear: energy.energyPerYear,
        areaRequired: area,
        areaSystemKw: `${kw}kW`
      },
      pricing: {
        ...prev.pricing,
        totalCost,
        customerCost,
        bankCost,
        subsidyAmount: subsidy,
        afterSubsidyCost: netCost,
        bankNetCost: bankNet,
        annualSavings: payback.annualSavings,
        paybackYears: payback.paybackYears
      },
      proposalTitle: `DETAILED TECHNO OFFER FOR THE SUPPLY OF ${kw}KW SOLAR ROOFTOP ONGRID POWER GENERATING SYSTEM`,
      bom: updatedBom
    }));
  };

  // Handle Capacity change with smooth typing support
  const handleCapacityChange = (valStr) => {
    if (valStr === '') {
      setFormData(prev => ({
        ...prev,
        system: {
          ...prev.system,
          capacityKw: ''
        }
      }));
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

    // Update BOM descriptions with new capacity
    const updatedBom = formData.bom.map((item, idx) => {
      let desc = item.description;
      desc = desc.replace(/\b\d+(\.\d+)?\s*KW\b/gi, `${val}KW`);
      desc = desc.replace(/\b\d+(\.\d+)?\s*kWp\b/gi, `${val}kWp`);
      let qty = item.qty;
      if (idx === 0) {
        qty = `${recommendedPanels} Nos`;
        desc = `Solar PV module: ${panelWattage}Wp TOPCon / Mono PERC DCR (${moduleBrand})`;
      }
      return { ...item, description: desc, qty };
    });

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

  const handleCapacityBlur = () => {
    const val = parseFloat(formData.system.capacityKw);
    if (!val || val <= 0) {
      handleCapacityChange('1');
    } else {
      setFormData(prev => ({
        ...prev,
        system: {
          ...prev.system,
          capacityKw: val
        }
      }));
    }
  };

  // Handle Solar PV Module Brand selection
  const handleModuleBrandChange = (brand) => {
    const wattage = formData.system.panelWattage || 600;
    const desc = `Solar PV module: ${wattage}Wp TOPCon / Mono PERC DCR (${brand})`;
    const updatedBom = [...formData.bom];
    if (updatedBom[0]) {
      updatedBom[0] = { ...updatedBom[0], description: desc };
    }
    setFormData(prev => ({
      ...prev,
      system: {
        ...prev.system,
        moduleBrand: brand
      },
      bom: updatedBom
    }));
  };

  // Handle Single Panel Wattage (Wp) change with free typing, backspace & 0 support
  const handlePanelWattageChange = (valStr) => {
    if (valStr === '') {
      setFormData(prev => ({
        ...prev,
        system: {
          ...prev.system,
          panelWattage: ''
        }
      }));
      return;
    }

    const wattage = parseFloat(valStr);
    if (isNaN(wattage)) return;

    const brand = formData.system.moduleBrand || 'Waaree Energies';
    const desc = `Solar PV module: ${valStr}Wp TOPCon / Mono PERC DCR (${brand})`;
    const updatedBom = [...formData.bom];
    if (updatedBom[0]) {
      updatedBom[0] = { ...updatedBom[0], description: desc };
    }

    setFormData(prev => ({
      ...prev,
      system: {
        ...prev.system,
        panelWattage: valStr
      },
      bom: updatedBom
    }));
  };

  const handlePanelWattageBlur = () => {
    const valStr = String(formData.system.panelWattage ?? '').trim();
    if (valStr === '' || isNaN(Number(valStr)) || Number(valStr) <= 0) {
      handlePanelWattageChange('600');
    }
  };

  // Handle Panels Count change with smooth typing support
  const handlePanelsCountChange = (valStr) => {
    if (valStr === '') {
      setFormData(prev => ({
        ...prev,
        system: {
          ...prev.system,
          panelsCount: ''
        }
      }));
      return;
    }

    const count = parseInt(valStr, 10);
    if (isNaN(count)) return;

    // Update BOM Item 1 quantity with exact panel count
    const updatedBom = [...formData.bom];
    if (updatedBom[0]) {
      updatedBom[0] = {
        ...updatedBom[0],
        qty: `${count} Nos`
      };
    }

    setFormData(prev => ({
      ...prev,
      system: {
        ...prev.system,
        panelsCount: valStr
      },
      bom: updatedBom
    }));
  };

  const handlePanelsCountBlur = () => {
    const count = parseInt(formData.system.panelsCount, 10);
    const wattage = parseFloat(formData.system.panelWattage) || 600;
    if (!count || count <= 0) {
      const fallbackCount = Math.max(1, Math.round((Number(formData.system.capacityKw || 3) * 1000) / wattage));
      handlePanelsCountChange(String(fallbackCount));
    } else {
      setFormData(prev => ({
        ...prev,
        system: {
          ...prev.system,
          panelsCount: count
        }
      }));
    }
  };

  // Dual Price change with recalculations (Bank Cost vs Customer Cost)
  const handlePriceChange = (field, val) => {
    if (val === '') {
      setFormData(prev => ({
        ...prev,
        pricing: {
          ...prev.pricing,
          [field]: ''
        }
      }));
      return;
    }

    const num = Number(val);
    if (isNaN(num)) return;
    
    const newPricing = { ...formData.pricing, [field]: num };
    
    if (field === 'bankCost') {
      newPricing.bankNetCost = Math.max(0, num - (Number(newPricing.subsidyAmount) || 0));
    } else if (field === 'customerCost') {
      newPricing.totalCost = num;
      newPricing.afterSubsidyCost = Math.max(0, num - (Number(newPricing.subsidyAmount) || 0));
    } else if (field === 'totalCost') {
      newPricing.afterSubsidyCost = Math.max(0, num - (Number(newPricing.subsidyAmount) || 0));
    } else if (field === 'subsidyAmount') {
      newPricing.afterSubsidyCost = Math.max(0, (Number(newPricing.customerCost) || Number(newPricing.totalCost) || 0) - num);
      newPricing.bankNetCost = Math.max(0, (Number(newPricing.bankCost) || Number(newPricing.totalCost) || 0) - num);
    }
    
    const customerNet = newPricing.customerCost !== undefined && newPricing.customerCost !== ''
      ? Math.max(0, Number(newPricing.customerCost) - (Number(newPricing.subsidyAmount) || 0))
      : (Number(newPricing.afterSubsidyCost) || 0);
    const annualUnits = Number(formData.system.energyPerYear) || (Number(formData.system.capacityKw || 5) * 1200);
    const payback = calculatePayback(customerNet, annualUnits, Number(newPricing.electricityTariff) || 8);
    newPricing.annualSavings = payback.annualSavings;
    newPricing.paybackYears = payback.paybackYears;

    setFormData(prev => ({
      ...prev,
      pricing: newPricing
    }));
  };

  // BOM handlers
  const handleAddBomItem = () => {
    const newItem = {
      id: Date.now(),
      sr: formData.bom.length + 1,
      description: "Balance of System Equipment / Cable / Accessories",
      qty: "1"
    };
    setFormData(prev => ({
      ...prev,
      bom: [...prev.bom, newItem]
    }));
  };

  const handleDeleteBomItem = (index) => {
    setFormData(prev => ({
      ...prev,
      bom: prev.bom.filter((_, i) => i !== index)
    }));
  };

  const handleUpdateBomItem = (index, field, val) => {
    const updated = [...formData.bom];
    updated[index] = { ...updated[index], [field]: val };
    setFormData(prev => ({
      ...prev,
      bom: updated
    }));
  };

  // Sync inherited customer fields safely before preview or save without resetting overrides
  const getSyncedFormData = () => syncMasterCustomerToSubDocuments(quotation, formData);

  // Live per-document readiness (Bank, Customer, Receipt, GST Invoice, DISCOM, Excel)
  const docReadiness = evaluateAllDocumentsReadiness(formData);

  const handleGenerateDocument = (docType, skipVerifyConfirm = false) => {
    const synced = getSyncedFormData();
    const check = validateDocumentGeneration(docType, synced);

    if (check.missingFields.length > 0) {
      setPendingGenerateConfirm(null);
      setDocValidationAlert(
        `${check.label} is missing ${check.missingFields.length} required detail(s): ${check.missingFields.map((f) => f.label).join(', ')}.`
      );
      jumpToField(check.missingFields[0].path);
      return;
    }

    if (check.verifyFields.length > 0 && !skipVerifyConfirm) {
      setDocValidationAlert('');
      setPendingGenerateConfirm({
        docType,
        label: check.label,
        verifyFields: check.verifyFields
      });
      return;
    }

    setPendingGenerateConfirm(null);
    setDocValidationAlert('');

    if (docType === 'excel') {
      if (typeof document !== 'undefined') {
        const a = document.createElement('a');
        a.href = '/DISCOM_REPORT.xlsx';
        a.download = `${getExportFileName('discom', synced)}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      return;
    }

    onLivePreview(synced, docType);
  };

  // Save handler
  const handleSaveAndGenerate = () => {
    const synced = getSyncedFormData();
    setFormData(synced);
    onSave(synced);
    setSavedSuccessMsg(true);
    setTimeout(() => {
      setSavedSuccessMsg(false);
      onLivePreview(synced);
    }, 400);
  };

  const capacity = formData.system.capacityKw;
  const isDomestic = isDomesticCategory(formData.customer?.category);
  const panels = formData.system.panelsCount || 5;
  const bankCost = formData.pricing.bankCost !== undefined ? formData.pricing.bankCost : (formData.pricing.totalCost || 0);
  const customerCost = formData.pricing.customerCost !== undefined ? formData.pricing.customerCost : (formData.pricing.totalCost || 0);
  const subsidy = formData.pricing.subsidyAmount || 0;
  const customerNet = Math.max(0, customerCost - subsidy);
  const bankNet = Math.max(0, bankCost - subsidy);
  const gst = calculateGSTBreakdown(bankCost);
  const customerGst = calculateGSTBreakdown(customerCost);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fadeIn">
      
      {/* Top Breadcrumb & Action Bar */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition shrink-0"
              title="Back to Dashboard"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 whitespace-nowrap">
                  {formData.id ? 'Edit Solar Quotation' : 'Create New Solar Quotation'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-100 text-slate-700 border border-slate-300 whitespace-nowrap">
                  {formData.refNo}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Fill in client requirements, upload customer documents for auto-fill, or preview each independent document below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSmartAutoFillOpen(true)}
              className="flex items-center space-x-1.5 px-4 py-2 border border-amber-500 bg-amber-400 text-[#0b132b] font-extrabold text-xs rounded-lg shadow-xs hover:bg-amber-300 transition cursor-pointer"
              title="Upload electricity bill, Aadhaar, PAN, feasibility, DCR, inverter, or net meter documents to auto-fill fields"
            >
              <Sparkles size={14} className="text-[#0b132b]" />
              <span>Auto-Fill from Documents</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAndGenerate}
              className="flex items-center space-x-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg shadow transition active:scale-95 cursor-pointer"
            >
              <Save size={15} />
              <span>{savedSuccessMsg ? 'Saved! Opening...' : 'Save & View'}</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Document Previews:
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleGenerateDocument('bank')}
              className="flex items-center space-x-1.5 px-3 py-1.5 border border-slate-800 bg-[#0b132b] text-amber-400 font-bold text-xs rounded-lg shadow-2xs hover:bg-slate-800 transition cursor-pointer"
              title="Preview 7-Page Techno-Commercial Bank Proposal"
            >
              <Eye size={13} className="text-amber-400" />
              <span>Bank (7P)</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerateDocument('customer')}
              className="flex items-center space-x-1.5 px-3 py-1.5 border border-emerald-800 bg-[#064e3b] text-emerald-300 font-bold text-xs rounded-lg shadow-2xs hover:bg-[#047857] transition cursor-pointer"
              title="Preview 5-Page Visual Customer Proposal"
            >
              <Eye size={13} className="text-emerald-300" />
              <span>Customer (5P)</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerateDocument('receipt')}
              className="flex items-center space-x-1.5 px-3 py-1.5 border border-amber-600 bg-amber-600 text-white font-bold text-xs rounded-lg shadow-2xs hover:bg-amber-700 transition cursor-pointer"
              title="Preview Official 1-Page Advance Payment Receipt"
            >
              <Receipt size={13} className="text-amber-100" />
              <span>Receipt (1P)</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerateDocument('invoice')}
              className="flex items-center space-x-1.5 px-3 py-1.5 border border-indigo-700 bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-2xs hover:bg-indigo-800 transition cursor-pointer"
              title="Preview Official 1-Page GST Tax Invoice"
            >
              <FileText size={13} className="text-indigo-200" />
              <span>Invoice (1P)</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerateDocument('discom')}
              className="flex items-center space-x-1.5 px-3 py-1.5 border border-teal-700 bg-teal-700 text-white font-bold text-xs rounded-lg shadow-2xs hover:bg-teal-800 transition cursor-pointer"
              title="Preview Official 3-Page DISCOM Synchronization Package (Annexure IV, V(b) & Part B)"
            >
              <Layers size={13} className="text-teal-200" />
              <span>DISCOM (3P)</span>
            </button>
          </div>
        </div>
      </div>

      {docValidationAlert && (
        <div className="bg-orange-50 border border-orange-300 rounded-xl px-4 py-3 text-xs text-orange-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle size={15} className="text-orange-700 shrink-0" />
            <span>{docValidationAlert}</span>
          </div>
          <button
            type="button"
            onClick={() => setDocValidationAlert('')}
            className="text-[11px] font-bold text-orange-800 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {pendingGenerateConfirm && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle size={15} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>{pendingGenerateConfirm.label}</strong> has{' '}
              <strong>{pendingGenerateConfirm.verifyFields.length}</strong> field(s) marked{' '}
              <span className="font-bold text-amber-900">Verify</span>:{' '}
              {pendingGenerateConfirm.verifyFields.map((f) => f.label).join(', ')}.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                jumpToField(pendingGenerateConfirm.verifyFields[0].path);
                setPendingGenerateConfirm(null);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 cursor-pointer"
            >
              Review Fields
            </button>
            <button
              type="button"
              onClick={() => handleGenerateDocument(pendingGenerateConfirm.docType, true)}
              className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
            >
              Generate Anyway
            </button>
          </div>
        </div>
      )}

      {extractionSummary && (
        <div className="bg-gradient-to-br from-white to-slate-50/80 border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-extrabold text-slate-900">
              <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
                <Sparkles size={14} />
              </span>
              <span className="text-sm">Auto-Fill Extraction Summary</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                extractionSummary.extractionEngine === 'gemini-ai'
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}>
                {extractionSummary.extractionEngine === 'gemini-ai' ? '✨ Gemini AI' : 'Local OCR'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                {extractionSummary.docsProcessed} doc(s) processed
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                ✓ Auto-filled: {extractionSummary.fieldsAutoFilled}
              </span>
              {extractionSummary.fieldsNeedingVerification > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  ⚠ Verify: {extractionSummary.fieldsNeedingVerification}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-200">
                Bank Missing: {docReadiness.bank.missingFields.length} • DISCOM Missing: {docReadiness.discom.missingFields.length}
              </span>
              {extractionSummary.aiAnalysis?.sameCustomerConfirmed && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ✓ AI Cross-Verified
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {extractionSummary.verifyPaths?.length > 0 && (
                <button
                  type="button"
                  onClick={() => jumpToField(extractionSummary.verifyPaths[0])}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] transition cursor-pointer"
                >
                  Review Verify Fields ({extractionSummary.verifyPaths.length})
                </button>
              )}
              {(docReadiness.bank.missingFields.length > 0 || docReadiness.discom.missingFields.length > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    jumpToField(
                      (docReadiness.bank.missingFields[0] || docReadiness.discom.missingFields[0]).path
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-orange-100 hover:bg-orange-200 text-orange-950 font-bold text-[11px] transition cursor-pointer"
                >
                  Jump to Missing Field
                </button>
              )}
              <button
                type="button"
                onClick={() => setExtractionSummary(null)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>

          {extractionSummary.aiAnalysis?.mismatches?.length > 0 && (
            <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              <strong>AI Cross-Document Check:</strong>{' '}
              {extractionSummary.aiAnalysis.mismatches.join(' • ')}
            </div>
          )}

          {extractionSummary.failedDocs?.length > 0 && (
            <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              <strong>Could not process {extractionSummary.failedDocs.length} file(s):</strong>{' '}
              {extractionSummary.failedDocs.map((f) => `${f.name} (${f.error})`).join('; ')}
            </div>
          )}

          {extractionSummary.unmappedInfo?.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-200/80">
              {extractionSummary.unmappedInfo.map((info, idx) => (
                <div
                  key={`${info.key}-${idx}`}
                  className="flex flex-col justify-between gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-700 shadow-2xs"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {info.label}
                    </div>
                    <div className="font-semibold text-slate-900 break-words mt-0.5">
                      {info.value}
                    </div>
                  </div>
                  {info.key === 'aadhaarResidentialAddress' && (
                    <button
                      type="button"
                      onClick={() => updateField('customer', 'addressLine1', info.value)}
                      className="self-start mt-1 px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold transition cursor-pointer"
                    >
                      Use as Site Address
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(autofillBanner || sessionInstallPhotos.length > 0) && !extractionSummary && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
            <span>
              {autofillBanner || 'Temporary session photos attached.'}
              {sessionInstallPhotos.length > 0 && ` • ${sessionInstallPhotos.length} installation photo(s) retained in current session memory only.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAutofillBanner('')}
            className="text-[11px] font-bold text-emerald-800 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Multi-Step Form (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Step Pill Navigation */}
          <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100/90 rounded-xl border border-slate-200">
            <button
              onClick={() => setActiveTab('client')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'client'
                  ? 'bg-[#0b132b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <User size={14} />
              <span>1. Client &amp; Site</span>
            </button>

            <button
              onClick={() => setActiveTab('system')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'system'
                  ? 'bg-[#0b132b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Zap size={14} />
              <span>2. System Specs</span>
            </button>

            <button
              onClick={() => setActiveTab('pricing')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'pricing'
                  ? 'bg-[#0b132b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <DollarSign size={14} />
              <span>3. Pricing &amp; Receipt</span>
            </button>

            <button
              onClick={() => setActiveTab('milestones')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'milestones'
                  ? 'bg-[#0b132b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Clock size={14} />
              <span>4. Schedule &amp; BOM</span>
            </button>

            <button
              onClick={() => setActiveTab('discom')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === 'discom'
                  ? 'bg-[#0b132b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Layers size={14} />
              <span>5. DISCOM &amp; Net-Meter</span>
            </button>
          </div>

          {/* TAB 1: CLIENT & SITE DETAILS */}
          {activeTab === 'client' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <User size={18} className="text-slate-600" />
                  <h2 className="text-sm font-bold text-slate-900">Customer &amp; Installation Site Details</h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  This information appears on Page 1 (Cover) and official DISCOM documentation.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <SmartFieldLabel
                    fieldPath="customer.name"
                    label="Customer Full Name"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <div className="flex gap-2">
                    <select
                      value={formData.customer.salutation || "Mr."}
                      onChange={(e) => updateField('customer', 'salutation', e.target.value)}
                      className="w-24 px-2 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      <option value="Mr.">Mr.</option>
                      <option value="Ms.">Ms.</option>
                      <option value="Mrs.">Mrs.</option>
                      <option value="Dr.">Dr.</option>
                      <option value="M/s.">M/s.</option>
                    </select>
                    <input
                      id="field-customer-name"
                      type="text"
                      value={formData.customer.name}
                      onChange={(e) => updateField('customer', 'name', e.target.value)}
                      placeholder="e.g. Rajesh Varma"
                      className={toneCls('customer.name', 'flex-1 px-3 py-2 border rounded-lg text-slate-900 focus:outline-none')}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Company / Organization Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.customer.company}
                    onChange={(e) => updateField('customer', 'company', e.target.value)}
                    placeholder="e.g. Varma Agro Industries / Residential"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.phone"
                    label="Mobile / WhatsApp Number"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <input
                    id="field-customer-phone"
                    type="text"
                    value={formData.customer.phone}
                    onChange={(e) => updateField('customer', 'phone', e.target.value)}
                    placeholder="e.g. +91 98490 12345"
                    className={toneCls('customer.phone')}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formData.customer.email}
                    onChange={(e) => updateField('customer', 'email', e.target.value)}
                    placeholder="e.g. client@example.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <SmartFieldLabel
                    fieldPath="customer.addressLine1"
                    label="Full Installation Site Address"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <input
                    id="field-customer-addressLine1"
                    type="text"
                    value={formData.customer.addressLine1}
                    onChange={(e) => updateField('customer', 'addressLine1', e.target.value)}
                    placeholder="e.g. Plot #112, Road #4, Gachibowli Hills, Hyderabad, Telangana - 500032"
                    className={toneCls('customer.addressLine1')}
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Include Plot/Door No., Street, Area, City, and PIN code for DISCOM net-metering feasibility.
                  </span>
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.consumerNo"
                    label="Electricity Consumer Service No. (UNC / USC)"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                    rightSlot={
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        ★ Official Quotation No.
                      </span>
                    }
                  />
                  <input
                    id="field-customer-consumerNo"
                    type="text"
                    value={formData.customer.consumerNo || ''}
                    onChange={(e) => updateField('customer', 'consumerNo', e.target.value)}
                    placeholder="e.g. 1004829104"
                    className={toneCls('customer.consumerNo', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono font-bold focus:outline-none')}
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Unique Consumer Number (UNC / USC) is automatically used as the Official Quotation Number across Bank &amp; Customer proposals.
                  </span>
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.connectedLoad"
                    label="Sanctioned Connected Load"
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <input
                    id="field-customer-connectedLoad"
                    type="text"
                    value={formData.customer.connectedLoad ?? '0'}
                    onChange={(e) => updateField('customer', 'connectedLoad', e.target.value)}
                    placeholder="e.g. 0 kW"
                    className={toneCls('customer.connectedLoad')}
                  />
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.phase"
                    label="Grid Connection Phase"
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <select
                    id="field-customer-phase"
                    value={formData.customer.phase}
                    onChange={(e) => {
                      updateField('customer', 'phase', e.target.value);
                      updateField('system', 'phase', e.target.value);
                    }}
                    className={toneCls('customer.phase')}
                  >
                    <option value="Single Phase (1-Phase 230V)">Single Phase (1-Phase 230V)</option>
                    <option value="Three Phase (3-Phase 415V)">Three Phase (3-Phase 415V)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Terrace / Rooftop Type
                  </label>
                  <select
                    id="field-customer-rooftopType"
                    value={formData.customer.rooftopType}
                    onChange={(e) => {
                      updateField('customer', 'rooftopType', e.target.value);
                      updateField('system', 'rooftopType', e.target.value);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="RCC Flat Concrete Terrace">RCC Flat Concrete Terrace</option>
                    <option value="Tin / Metal Sheet Roof">Tin / Metal Sheet Roof</option>
                    <option value="Elevated GI Super Structure">Elevated GI Super Structure</option>
                    <option value="Tile / Slanted Rooftop">Tile / Slanted Rooftop</option>
                  </select>
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.district"
                    label="District"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <select
                    id="field-customer-district"
                    value={formData.customer.district}
                    onChange={(e) => updateField('customer', 'district', e.target.value)}
                    className={toneCls('customer.district')}
                  >
                    <optgroup label="Telangana Districts">
                      {TELANGANA_DISTRICTS.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Andhra Pradesh Districts">
                      {ANDHRA_DISTRICTS.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.state"
                    label="State"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <select
                    id="field-customer-state"
                    value={formData.customer.state}
                    onChange={(e) => updateField('customer', 'state', e.target.value)}
                    className={toneCls('customer.state')}
                  >
                    {STATES_LIST.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.pinCode"
                    label="PIN Code"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <input
                    id="field-customer-pinCode"
                    type="text"
                    value={formData.customer.pinCode}
                    onChange={(e) => updateField('customer', 'pinCode', e.target.value)}
                    placeholder="e.g. 503185"
                    className={toneCls('customer.pinCode')}
                  />
                </div>

                <div>
                  <SmartFieldLabel
                    fieldPath="customer.category"
                    label="Tariff Category"
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                  />
                  <select
                    id="field-customer-category"
                    value={formData.customer.category}
                    onChange={(e) => updateField('customer', 'category', e.target.value)}
                    className={toneCls('customer.category')}
                  >
                    <option value="Domestic Category">Domestic Category (Eligible for Govt Subsidy)</option>
                    <option value="Commercial Category">Commercial Category (Non-Subsidized)</option>
                    <option value="Industrial Category">Industrial Category</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SOLAR SYSTEM SPECS */}
          {activeTab === 'system' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Zap size={18} className="text-amber-500" />
                  <h2 className="text-sm font-bold text-slate-900">Solar System Specifications &amp; Engineering</h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Configures the capacity, module technology, inverter, and mounting structure for Pages 2 &amp; 4.
                </p>
              </div>

              {/* Quick Capacity Preset Chips */}
              <div>
                <label className="block font-semibold text-slate-700 text-xs mb-2">
                  Select Standard Capacity Presets:
                </label>
                <div className="flex flex-wrap gap-2">
                  {CAPACITY_PRESETS.map((preset) => (
                    <button
                      key={preset.kw}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        formData.system.capacityKw === preset.kw
                          ? 'bg-[#0b132b] text-white shadow'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {preset.kw} kWp
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* System Capacity (kWp) */}
                <div>
                  <SmartFieldLabel
                    fieldPath="system.capacityKw"
                    label="System Capacity (kWp)"
                    required
                    quotation={formData}
                    onMarkVerified={handleMarkFieldVerified}
                    onUseAlternative={handleUseAlternative}
                    rightSlot={
                      <span className="text-[10px] text-slate-500 font-medium">
                        Inverter Rating / Grid Tie
                      </span>
                    }
                  />
                  <input
                    id="field-system-capacityKw"
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={formData.system.capacityKw ?? ''}
                    onChange={(e) => handleCapacityChange(e.target.value)}
                    onBlur={handleCapacityBlur}
                    placeholder="Enter kWp (e.g. 3, 5, 10)"
                    className={toneCls('system.capacityKw', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-bold focus:outline-none')}
                  />
                  <span className="text-[10px] text-slate-500 block mt-1">
                    Standard rooftop scale: 1 to 20 kWp
                  </span>
                </div>

                {/* Number of Solar Modules */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Number of Solar Modules
                    </label>
                    <span className="text-[10px] text-emerald-700 font-bold">
                      {formData.system.panelsCount ? `${formData.system.panelsCount} × ${formData.system.panelWattage || 600}Wp = ${((Number(formData.system.panelsCount) * (formData.system.panelWattage || 600)) / 1000).toFixed(2)} kWp DC` : ''}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={formData.system.panelsCount ?? ''}
                    onChange={(e) => handlePanelsCountChange(e.target.value)}
                    onBlur={handlePanelsCountBlur}
                    placeholder="Enter module count (e.g. 5, 6, 10)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                    <span>{formData.system.panelWattage || 600}W TOPCon / Mono PERC</span>
                    {formData.system.panelsCount && (
                      <button
                        type="button"
                        onClick={() => handleCapacityChange(((Number(formData.system.panelsCount) * (formData.system.panelWattage || 600)) / 1000).toFixed(1))}
                        className="text-blue-600 hover:text-blue-800 underline font-semibold cursor-pointer"
                        title="Sync System Capacity to match this module count"
                      >
                        Sync Capacity ({((Number(formData.system.panelsCount) * (formData.system.panelWattage || 600)) / 1000).toFixed(1)} kWp)
                      </button>
                    )}
                  </div>
                </div>

                {/* TWO INDIVIDUAL SECTIONS: 1) Module Brand & 2) Single Panel Wattage (Side-by-Side) */}
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 bg-slate-50/90 rounded-xl border border-slate-200">
                  {/* Section 1: Solar PV Module Brand */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-900 text-xs">
                        Solar PV Module Brand <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10px] text-slate-500 font-medium">Select Brand</span>
                    </div>
                    <select
                      value={formData.system.moduleBrand || 'Adani Solar'}
                      onChange={(e) => handleModuleBrandChange(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-slate-900 cursor-pointer"
                    >
                      {MODULE_BRANDS.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      Tier-1 DCR / ALMM Approved Solar Manufacturer
                    </span>
                  </div>

                  {/* Section 2: Single Panel Wattage (Wp) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-900 text-xs">
                        Single Solar Panel Wattage (Wp) <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10px] text-emerald-700 font-bold">
                        e.g. 600 / 540 Wp
                      </span>
                    </div>
                    <input
                      type="number"
                      step="5"
                      min="0"
                      value={formData.system.panelWattage ?? ''}
                      onChange={(e) => handlePanelWattageChange(e.target.value)}
                      onBlur={handlePanelWattageBlur}
                      placeholder="Enter single panel watt (e.g. 600, 540)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white"
                    />
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {(MODULE_WATTAGE_PRESETS || [540, 545, 550, 580, 620, 650]).map(watt => (
                        <button
                          key={watt}
                          type="button"
                          onClick={() => handlePanelWattageChange(watt)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${
                            Number(formData.system.panelWattage) === watt
                              ? 'bg-[#0b132b] text-white border-slate-900 shadow-2xs'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {watt}W
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Solar Inverter Brand / Make
                  </label>
                  <select
                    value={formData.system.inverterBrand}
                    onChange={(e) => {
                      const val = e.target.value.replace('{capacity}', formData.system.capacityKw);
                      updateField('system', 'inverterBrand', val);
                      // Update BOM Item 5
                      const updatedBom = [...formData.bom];
                      if (updatedBom[4]) {
                        updatedBom[4].description = val;
                        setFormData(prev => ({ ...prev, bom: updatedBom, system: { ...prev.system, inverterBrand: val } }));
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {INVERTER_BRANDS.map(b => {
                      const formatted = b.replace('{capacity}', formData.system.capacityKw);
                      return <option key={b} value={formatted}>{formatted}</option>;
                    })}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mounting Structure Type (Basic vs Height)
                  </label>
                  <select
                    value={formData.system.structureType}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateField('system', 'structureType', val);
                      // Update BOM Item 2
                      const updatedBom = [...formData.bom];
                      if (updatedBom[1]) {
                        updatedBom[1].description = val;
                        setFormData(prev => ({ ...prev, bom: updatedBom, system: { ...prev.system, structureType: val } }));
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {STRUCTURE_OPTIONS.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Shade-Free Roof Area Required (Page 4)
                  </label>
                  <input
                    type="text"
                    value={formData.system.areaRequired}
                    onChange={(e) => updateField('system', 'areaRequired', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              {/* Energy Calculation Preview Box */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-3 gap-3 text-center">
                <div>
                  <span className="text-[11px] text-slate-500 block">Daily Generation</span>
                  <span className="text-sm font-bold text-slate-900">~{formData.system.energyPerDay} Units</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Monthly Generation</span>
                  <span className="text-sm font-bold text-slate-900">~{formData.system.energyPerMonth} Units</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Annual Generation</span>
                  <span className="text-sm font-bold text-slate-900">~{formData.system.energyPerYear} Units</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRICING & SUBSIDY */}
          {activeTab === 'pricing' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-6">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <DollarSign size={18} className="text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">Commercials, PM Surya Ghar Subsidy &amp; BOM</h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Adjust project pricing, government subsidy, and manage the 12-item Bill of Materials for Page 5.
                </p>
              </div>

              {/* Dual Pricing: Bank PO Cost vs Customer Quotation Cost */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Dual Commercial Pricing Configuration</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      Bank PO Price is higher than Customer Quote
                    </span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Box 1: Price for Bank PO */}
                  <div className="p-4 bg-slate-50/80 border-2 border-slate-300 rounded-xl space-y-3 relative overflow-hidden">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-lg bg-[#0b132b] text-white flex items-center justify-center">
                          <Building2 size={15} />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-900 text-xs">
                            Cost / Price for Bank PO (₹) <span className="text-red-500">*</span>
                          </label>
                          <span className="text-[10px] text-slate-500">
                            For Bank 7-Page Proposal &amp; Loan Sanction
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {getFieldVisualStatus('pricing.bankCost', formData).tone === 'orange' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-300">
                            Required
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-white shadow-2xs">
                          Bank PO (Higher)
                        </span>
                      </div>
                    </div>

                    <div>
                      <input
                        id="field-pricing-bankCost"
                        type="number"
                        step="1000"
                        min="0"
                        value={formData.pricing.bankCost !== undefined ? formData.pricing.bankCost : (formData.pricing.totalCost ?? '')}
                        onChange={(e) => handlePriceChange('bankCost', e.target.value)}
                        placeholder="Enter Bank Project Cost (e.g. 475000)"
                        className={toneCls('pricing.bankCost', 'w-full px-3 py-2.5 border-2 rounded-lg text-slate-900 font-mono font-black text-base focus:outline-none')}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-200">
                      <div>
                        <span className="text-slate-500 block text-[10px]">Gross Bank PO:</span>
                        <span className="font-mono font-bold text-slate-900">
                          ₹{formatINR(bankCost)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block text-[10px]">Net Loan Value:</span>
                        <span className="font-mono font-bold text-slate-800">
                          ₹{formatINR(bankNet)}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-tight">
                      • Displayed on <strong>Page 5 (BOM Cost)</strong> and <strong>Page 6 (Statutory GST Table)</strong> of the Bank Proposal.
                    </p>
                  </div>

                  {/* Box 2: Price for Solar Customer */}
                  <div className="p-4 bg-emerald-50/50 border-2 border-emerald-300 rounded-xl space-y-3 relative overflow-hidden">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                          <User size={15} />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-900 text-xs">
                            Cost / Price for Solar Customer (₹) <span className="text-red-500">*</span>
                          </label>
                          <span className="text-[10px] text-emerald-800 font-medium">
                            For Customer 5-Page Commercial Quotation
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {getFieldVisualStatus('pricing.customerCost', formData).tone === 'orange' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-300">
                            Required
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white shadow-2xs">
                          Customer Quote
                        </span>
                      </div>
                    </div>

                    <div>
                      <input
                        id="field-pricing-customerCost"
                        type="number"
                        step="1000"
                        min="0"
                        value={formData.pricing.customerCost !== undefined ? formData.pricing.customerCost : (formData.pricing.totalCost ?? '')}
                        onChange={(e) => handlePriceChange('customerCost', e.target.value)}
                        placeholder="Enter Customer Project Cost (e.g. 420000)"
                        className={toneCls('pricing.customerCost', 'w-full px-3 py-2.5 border-2 rounded-lg text-slate-900 font-mono font-black text-base focus:outline-none')}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-emerald-200">
                      <div>
                        <span className="text-slate-500 block text-[10px]">Agreed Gross Price:</span>
                        <span className="font-mono font-bold text-emerald-800">
                          ₹{formatINR(customerCost)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block text-[10px]">Client Net Payable:</span>
                        <span className="font-mono font-bold text-emerald-800">
                          ₹{formatINR(customerNet)}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-emerald-800 leading-tight font-medium">
                      • Displayed on <strong>Customer 5-Page Visual Proposal</strong> and client financial agreements.
                    </p>
                  </div>
                </div>

                {/* Pricing Difference Callout */}
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between text-xs text-amber-900">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-600 shrink-0" />
                    <span>
                      <strong>PO Margin Differential:</strong> Bank PO Price is <strong>₹{formatINR(Math.max(0, bankCost - customerCost))}</strong> higher than Customer Quotation.
                    </span>
                  </div>
                  <span className="font-mono font-bold text-amber-800">
                    +{bankCost > 0 ? (((bankCost - customerCost) / customerCost) * 100).toFixed(1) : 0}% Loan Markup
                  </span>
                </div>
              </div>

              {/* Subsidy, Tariff and Payback Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Government Subsidy (₹)
                    </label>
                    {isDomestic ? (
                      <button
                        type="button"
                        onClick={() => handlePriceChange('subsidyAmount', calculateSubsidy(formData.system.capacityKw, formData.customer?.category))}
                        className="text-[10px] text-amber-600 font-semibold hover:underline"
                      >
                        Apply PM Surya Ghar Rate
                      </button>
                    ) : (
                      <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Non-Subsidized
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="1000"
                    min="0"
                    disabled={!isDomestic}
                    value={isDomestic ? (formData.pricing.subsidyAmount ?? '') : 0}
                    onChange={(e) => isDomestic && handlePriceChange('subsidyAmount', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg font-bold text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                      isDomestic 
                        ? 'border-slate-300 text-emerald-700 bg-white' 
                        : 'border-slate-200 text-slate-400 bg-slate-100 cursor-not-allowed'
                    }`}
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {isDomestic 
                      ? 'Directly credited to customer bank account' 
                      : 'Commercial / Industrial: ₹0 Subsidy (40% Accelerated Depreciation applies)'}
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    DISCOM Tariff (₹ / Unit)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={formData.pricing.electricityTariff}
                    onChange={(e) => handlePriceChange('electricityTariff', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Avg DISCOM unit rate (TSSPDCL / TSNPDCL)
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Capital Payback Period (Years)
                  </label>
                  <input
                    type="text"
                    value={formData.pricing.paybackYears}
                    onChange={(e) => updateField('pricing', 'paybackYears', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Based on annual solar generation
                  </span>
                </div>
              </div>

              {/* GST Statutory Calculation Breakdown (Page 6 Table) */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <h3 className="text-xs font-bold text-[#c2410c] uppercase tracking-wider flex items-center gap-1.5 underline underline-offset-2">
                      <span>PRICE OFFER (Bank PO GST Bifurcation)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Statutory GST (70% Goods @ 5% + 30% Services @ 18%) is strictly computed on the <strong>100% Full Project Cost</strong> (₹{formatINR(bankCost)}) including subsidy.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                    GST on 100% Full Cost (Pre-Subsidy)
                  </span>
                </div>

                <div className="border border-slate-300 rounded-lg overflow-hidden shadow-xs">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-900 font-bold text-[11px]">
                        <th className="py-2 px-2.5 text-center border-r border-slate-300 w-12">SL. No.</th>
                        <th className="py-2 px-3 border-r border-slate-300">Product Description</th>
                        <th className="py-2 px-2.5 text-center border-r border-slate-300 w-28">Price (INR)</th>
                        <th className="py-2 px-2 text-center border-r border-slate-300 w-20">CGST</th>
                        <th className="py-2 px-2 text-center border-r border-slate-300 w-20">SGST</th>
                        <th className="py-2 px-3 text-center w-28">TOTAL Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-800">
                      <tr>
                        <td className="py-2 px-2.5 text-center font-bold border-r border-slate-200">1</td>
                        <td className="py-2 px-3 border-r border-slate-200 font-semibold">
                          Supply of {capacity}kW Grid Connected Roof Top Solar PV System
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold border-r border-slate-200">
                          {formatINR(gst.goodsBase)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono border-r border-slate-200">
                          <div className="font-bold">{formatINR(gst.goodsCgst)}</div>
                          <div className="text-[10px] text-slate-500 font-semibold">2.5%</div>
                        </td>
                        <td className="py-2 px-2 text-center font-mono border-r border-slate-200">
                          <div className="font-bold">{formatINR(gst.goodsSgst)}</div>
                          <div className="text-[10px] text-slate-500 font-semibold">2.5%</div>
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-900">
                          {formatINR(gst.goodsTotal)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-2.5 text-center font-bold border-r border-slate-200">2</td>
                        <td className="py-2 px-3 border-r border-slate-200 font-semibold text-[11px] leading-snug">
                          Design, Engineering, I&amp;C with Testing of {capacity}kw Solar PV System
                        </td>
                        <td className="py-2 px-2.5 text-center font-mono font-bold border-r border-slate-200">
                          {formatINR(gst.servicesBase)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono border-r border-slate-200">
                          <div className="font-bold">{formatINR(gst.servicesCgst)}</div>
                          <div className="text-[10px] text-slate-500 font-semibold">9%</div>
                        </td>
                        <td className="py-2 px-2 text-center font-mono border-r border-slate-200">
                          <div className="font-bold">{formatINR(gst.servicesSgst)}</div>
                          <div className="text-[10px] text-slate-500 font-semibold">9%</div>
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-900">
                          {formatINR(gst.servicesTotal)}
                        </td>
                      </tr>
                      <tr className="bg-slate-50 font-bold">
                        <td className="border-r border-slate-200"></td>
                        <td className="py-2 px-3 text-left border-r border-slate-200 font-bold">Total amount</td>
                        <td className="py-2 px-2.5 text-center font-mono border-r border-slate-200">{formatINR(gst.totalBase)}</td>
                        <td className="border-r border-slate-200"></td>
                        <td className="border-r border-slate-200"></td>
                        <td className="py-2 px-3 text-center font-mono font-extrabold text-slate-900">{formatINR(gst.totalProjectCost)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bill of Materials (BOM) Editor */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">Bill of Materials / BOQ (Page 5 Table)</h3>
                    <p className="text-[11px] text-slate-400">Total {formData.bom.length} items configured</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBomItem}
                    className="flex items-center space-x-1 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition"
                  >
                    <Plus size={13} />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {formData.bom.map((item, idx) => (
                    <div key={item.id || idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2 text-xs">
                      <span className="w-5 text-center font-bold text-slate-400">{idx + 1}.</span>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleUpdateBomItem(idx, 'description', e.target.value)}
                        className="flex-1 px-2.5 py-1 border border-slate-300 rounded text-slate-800 focus:outline-none focus:bg-white"
                      />
                      <input
                        type="text"
                        value={item.qty}
                        onChange={(e) => handleUpdateBomItem(idx, 'qty', e.target.value)}
                        className="w-20 px-2 py-1 text-center font-bold border border-slate-300 rounded text-slate-900 focus:outline-none focus:bg-white"
                        placeholder="Qty"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteBomItem(idx)}
                        className="p-1 text-slate-400 hover:text-red-500 rounded"
                        title="Delete item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Advance Payment Receipt Voucher Section */}
              <div className="pt-5 border-t border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
                      <Receipt size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Official Advance Payment Voucher (Receipt Generator)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Matches official Srimaan receipt voucher format with round seal &amp; logo.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLivePreview(formData, 'receipt')}
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-lg shadow-xs transition cursor-pointer"
                  >
                    <Receipt size={13} />
                    <span>Preview Receipt (1P)</span>
                  </button>
                </div>

                <div className="p-4 bg-amber-50/40 border border-amber-200/80 rounded-xl space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    {/* Advance Amount */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-bold text-slate-900">
                          Advance Amount Received (₹) <span className="text-red-500">*</span>
                        </label>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => updateReceiptField('advanceAmount', Math.round((formData.pricing.bankCost || customerCost) * 0.2))}
                            className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded"
                            title="20% Booking Token (Full Cost)"
                          >
                            20%
                          </button>
                          <button
                            type="button"
                            onClick={() => updateReceiptField('advanceAmount', Math.round((formData.pricing.bankCost || customerCost) * 0.1))}
                            className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded"
                            title="10% Advance Token (Full Cost)"
                          >
                            10%
                          </button>
                        </div>
                      </div>
                      <input
                        id="field-receipt-advanceAmount"
                        type="number"
                        min="0"
                        step="1000"
                        value={formData.receipt?.advanceAmount !== undefined ? formData.receipt.advanceAmount : Math.round((formData.pricing.bankCost || customerCost) * 0.1)}
                        onChange={(e) => {
                          const valStr = e.target.value;
                          updateReceiptField('advanceAmount', valStr === '' ? '' : parseFloat(valStr));
                        }}
                        placeholder="e.g. 22000"
                        className={toneCls('receipt.advanceAmount', 'w-full px-3 py-2 border-2 rounded-lg text-slate-900 font-mono font-bold text-sm focus:outline-none')}
                      />
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Balance due: <strong className="font-mono text-slate-800">₹{formatINR(Math.max(0, (formData.pricing.bankCost || customerCost) - Number(formData.receipt?.advanceAmount !== undefined ? formData.receipt.advanceAmount : Math.round((formData.pricing.bankCost || customerCost) * 0.1))))}</strong> (computed on full project cost)
                      </span>
                    </div>

                    {/* Receipt Number */}
                    <div>
                      <SmartFieldLabel
                        fieldPath="receipt.receiptNo"
                        label="Receipt Number"
                        required
                        quotation={formData}
                        onMarkVerified={handleMarkFieldVerified}
                        onUseAlternative={handleUseAlternative}
                      />
                      <input
                        id="field-receipt-receiptNo"
                        type="text"
                        value={formData.receipt?.receiptNo ?? formData.masterRefNo ?? 'SSS-2026-27-001'}
                        onChange={(e) => updateReceiptField('receiptNo', e.target.value)}
                        placeholder="e.g. SSS-2026-27-001"
                        className={toneCls('receipt.receiptNo', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono font-bold text-xs focus:outline-none')}
                      />
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        Voucher / Receipt serial number
                      </span>
                    </div>

                    {/* Receipt Date */}
                    <div>
                      <SmartFieldLabel
                        fieldPath="receipt.receiptDate"
                        label="Receipt Date"
                        required
                        quotation={formData}
                        onMarkVerified={handleMarkFieldVerified}
                        onUseAlternative={handleUseAlternative}
                      />
                      <input
                        id="field-receipt-receiptDate"
                        type="text"
                        value={formData.receipt?.receiptDate || formData.date || ''}
                        onChange={(e) => updateReceiptField('receiptDate', e.target.value)}
                        placeholder="DD/MM/YYYY"
                        className={toneCls('receipt.receiptDate', 'w-full px-3 py-2 border rounded-lg text-slate-900 text-xs focus:outline-none')}
                      />
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        Date payment was acknowledged
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {/* Payment Mode */}
                    <div>
                      <label className="block font-bold text-slate-900 mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={formData.receipt?.paymentMode || 'Bank Transfer / RTGS / NEFT / UPI'}
                        onChange={(e) => updateReceiptField('paymentMode', e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 text-xs bg-white focus:outline-none"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Check / Cheque">Check / Cheque</option>
                        <option value="Debit / Credit Card">Debit / Credit Card</option>
                        <option value="Bank Transfer / RTGS / NEFT / UPI">Bank Transfer / RTGS / NEFT / UPI</option>
                      </select>
                    </div>

                    {/* Transaction / UTR Ref */}
                    <div>
                      <label className="block font-bold text-slate-900 mb-1">
                        Bank / UPI / Cheque Reference No.
                      </label>
                      <input
                        type="text"
                        value={formData.receipt?.txnReference || ''}
                        onChange={(e) => updateReceiptField('txnReference', e.target.value)}
                        placeholder="e.g. UPI / UTR 432910482910 or Cheque # 001928"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono text-xs bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    {/* Reason For Payment */}
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-900 mb-1">
                        Reason For Payment (Scope Note)
                      </label>
                      <input
                        type="text"
                        value={formData.receipt?.reasonForPayment || 'Start the work of Enhancement of contract load and Feasibility permission.'}
                        onChange={(e) => updateReceiptField('reasonForPayment', e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 text-xs bg-white focus:outline-none"
                      />
                    </div>

                    {/* Receiver Info */}
                    <div>
                      <label className="block font-bold text-slate-900 mb-1">
                        Receiver Name &amp; Phone
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={formData.receipt?.receiverName || 'T.RAVINDRA CHARY'}
                          onChange={(e) => updateReceiptField('receiverName', e.target.value)}
                          placeholder="Receiver Name"
                          className="w-1/2 px-2 py-2 border border-slate-300 rounded-lg text-slate-900 text-xs bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          value={formData.receipt?.receiverPhone || '9347416140'}
                          onChange={(e) => updateReceiptField('receiverPhone', e.target.value)}
                          placeholder="Mobile"
                          className="w-1/2 px-2 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono text-xs bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MILESTONES, BANK & NOTES */}
          {activeTab === 'milestones' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Clock size={18} className="text-slate-600" />
                  <h2 className="text-sm font-bold text-slate-900">Quotation Metadata, Company &amp; Bank Info</h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Information appears on Page 1, Page 6 (NEFT bank details), and Page 7 (Terms).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Quotation Reference No. (Electricity Consumer UNC)
                    </label>
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ★ Electricity UNC
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.customer?.consumerNo || formData.refNo}
                      onChange={(e) => updateField(null, 'refNo', e.target.value)}
                      placeholder="e.g. 1004829104"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => updateField(null, 'refNo', String(Math.floor(Math.random() * 899999999) + 100000000))}
                      className="p-2 border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-600"
                      title="Generate new Ref No"
                    >
                      <RotateCcw size={14} />
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Always linked 1:1 to Customer Electricity Consumer Number (UNC / USC).
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Proposal Date
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.date}
                      onChange={(e) => updateField(null, 'date', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => updateField(null, 'date', formatDateToPDFStyle(new Date()))}
                      className="px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-600 font-medium text-[11px]"
                    >
                      Today
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Proposal Title
                  </label>
                  <input
                    type="text"
                    value={formData.proposalTitle}
                    onChange={(e) => updateField(null, 'proposalTitle', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                {/* Bank Account 1 */}
                <div className="col-span-1 sm:col-span-2 pt-2 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <span>Primary Bank Account (HDFC Bank)</span>
                  </h3>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={formData.bank?.bankName || ''}
                    onChange={(e) => updateField('bank', 'bankName', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Account Name
                  </label>
                  <input
                    type="text"
                    value={formData.bank?.accountName || ''}
                    onChange={(e) => updateField('bank', 'accountName', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={formData.bank?.accountNo || ''}
                    onChange={(e) => updateField('bank', 'accountNo', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={formData.bank?.ifscCode || ''}
                    onChange={(e) => updateField('bank', 'ifscCode', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                {/* Second Bank Account */}
                <div className="col-span-1 sm:col-span-2 pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <span>Second Bank Account (State Bank of India)</span>
                  </h3>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bank 2 Name
                  </label>
                  <input
                    type="text"
                    value={formData.bank2?.bankName || ''}
                    onChange={(e) => updateField('bank2', 'bankName', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bank 2 Account Name
                  </label>
                  <input
                    type="text"
                    value={formData.bank2?.accountName || ''}
                    onChange={(e) => updateField('bank2', 'accountName', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bank 2 Account Number
                  </label>
                  <input
                    type="text"
                    value={formData.bank2?.accountNo || ''}
                    onChange={(e) => updateField('bank2', 'accountNo', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bank 2 IFSC Code
                  </label>
                  <input
                    type="text"
                    value={formData.bank2?.ifscCode || ''}
                    onChange={(e) => updateField('bank2', 'ifscCode', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: DISCOM, FEASIBILITY, DCR & NET METER DETAILS */}
          {activeTab === 'discom' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-6">
              <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <Layers size={18} className="text-teal-700" />
                    <h2 className="text-sm font-bold text-slate-900">
                      DISCOM Synchronization, Feasibility, DCR &amp; Net-Meter Details
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Populated directly from Feasibility, DCR Certificates, Inverter Nameplates, Net Meters &amp; Geo-Tagged Photos. Used strictly for DISCOM Annexures — does not alter commercial pricing or system capacity.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleGenerateDocument('discom')}
                  className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                >
                  Preview DISCOM (3P)
                </button>
              </div>

              {/* Feasibility & Feeder Particulars */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-100 pb-1">
                  Feasibility &amp; Utility Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.regNo"
                      label="Feasibility / Net Meter Reg. No."
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-regNo"
                      type="text"
                      value={formData.discom?.regNo || ''}
                      onChange={(e) => updateDiscomField('regNo', e.target.value)}
                      placeholder="e.g. FEAS-2026-0012"
                      className={toneCls('discom.regNo', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono focus:outline-none')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.regDate"
                      label="Feasibility Approval / Reg. Date"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-regDate"
                      type="text"
                      value={formData.discom?.regDate || ''}
                      onChange={(e) => updateDiscomField('regDate', e.target.value)}
                      placeholder="DD-MM-YYYY"
                      className={toneCls('discom.regDate')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.poleNumber"
                      label="Feeder / Pole Number"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-poleNumber"
                      type="text"
                      value={formData.discom?.poleNumber || ''}
                      onChange={(e) => updateDiscomField('poleNumber', e.target.value)}
                      placeholder="e.g. P-104/B"
                      className={toneCls('discom.poleNumber')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.distributionSection"
                      label="DISCOM Section / Sub-Division"
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-distributionSection"
                      type="text"
                      value={formData.discom?.distributionSection || ''}
                      onChange={(e) => updateDiscomField('distributionSection', e.target.value)}
                      placeholder="e.g. Khammam Rural Section"
                      className={toneCls('discom.distributionSection')}
                    />
                  </div>
                </div>
              </div>

              {/* Existing Meter vs New Net Meter */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-100 pb-1">
                  Existing Meter &amp; Bi-Directional Net Meter
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.oldMeterSerial"
                      label="Existing Meter Serial No. (Old Meter)"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-oldMeterSerial"
                      type="text"
                      value={formData.discom?.oldMeterSerial || ''}
                      onChange={(e) => updateDiscomField('oldMeterSerial', e.target.value)}
                      placeholder="From Electricity Bill"
                      className={toneCls('discom.oldMeterSerial', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono focus:outline-none')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.newMeterSerial"
                      label="New Net Meter Serial No."
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-newMeterSerial"
                      type="text"
                      value={formData.discom?.newMeterSerial || ''}
                      onChange={(e) => updateDiscomField('newMeterSerial', e.target.value)}
                      placeholder="From Net Meter photo"
                      className={toneCls('discom.newMeterSerial', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono focus:outline-none')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.newMeterMake"
                      label="Net Meter Manufacturer"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-newMeterMake"
                      type="text"
                      value={formData.discom?.newMeterMake || ''}
                      onChange={(e) => updateDiscomField('newMeterMake', e.target.value)}
                      placeholder="e.g. Secure Meters Ltd"
                      className={toneCls('discom.newMeterMake')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.newMeterCapacity"
                      label="Net Meter Rating / Capacity"
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-newMeterCapacity"
                      type="text"
                      value={formData.discom?.newMeterCapacity || ''}
                      onChange={(e) => updateDiscomField('newMeterCapacity', e.target.value)}
                      placeholder="e.g. 10-60A / 240V"
                      className={toneCls('discom.newMeterCapacity')}
                    />
                  </div>
                </div>
              </div>

              {/* Inverter & DCR Module Serials */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-100 pb-1">
                  Installed Inverter &amp; DCR Solar Module Serial Numbers
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.inverterMake"
                      label="Installed Inverter Make &amp; Model (DISCOM)"
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-inverterMake"
                      type="text"
                      value={formData.discom?.inverterMake || ''}
                      onChange={(e) => updateDiscomField('inverterMake', e.target.value)}
                      placeholder="e.g. Sungrow — SG5KTL-D"
                      className={toneCls('discom.inverterMake')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.inverterSerial"
                      label="Inverter Serial Number"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-inverterSerial"
                      type="text"
                      value={formData.discom?.inverterSerial || ''}
                      onChange={(e) => updateDiscomField('inverterSerial', e.target.value)}
                      placeholder="e.g. SG2026TEST00981"
                      className={toneCls('discom.inverterSerial', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono focus:outline-none')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.inverterCapacity"
                      label="Inverter Rated Capacity (DISCOM)"
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-inverterCapacity"
                      type="text"
                      value={formData.discom?.inverterCapacity || ''}
                      onChange={(e) => updateDiscomField('inverterCapacity', e.target.value)}
                      placeholder="e.g. 3 kW / 5 kW"
                      className={toneCls('discom.inverterCapacity')}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <SmartFieldLabel
                        fieldPath="discom.inverterInputVolt"
                        label="DC Input Volt"
                        quotation={formData}
                        onMarkVerified={handleMarkFieldVerified}
                      />
                      <input
                        id="field-discom-inverterInputVolt"
                        type="text"
                        value={formData.discom?.inverterInputVolt ?? '550 V'}
                        onChange={(e) => updateDiscomField('inverterInputVolt', e.target.value)}
                        placeholder="550 V"
                        className={toneCls('discom.inverterInputVolt')}
                      />
                    </div>
                    <div>
                      <SmartFieldLabel
                        fieldPath="discom.inverterOutputVolt"
                        label="AC Output Volt"
                        quotation={formData}
                        onMarkVerified={handleMarkFieldVerified}
                      />
                      <input
                        id="field-discom-inverterOutputVolt"
                        type="text"
                        value={formData.discom?.inverterOutputVolt ?? '240 V'}
                        onChange={(e) => updateDiscomField('inverterOutputVolt', e.target.value)}
                        placeholder="240 V"
                        className={toneCls('discom.inverterOutputVolt')}
                      />
                    </div>
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.moduleMake"
                      label="DCR Module Manufacturer (DISCOM)"
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-moduleMake"
                      type="text"
                      value={formData.discom?.moduleMake || ''}
                      onChange={(e) => updateDiscomField('moduleMake', e.target.value)}
                      placeholder="e.g. Waaree Energies"
                      className={toneCls('discom.moduleMake')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.moduleWattage"
                      label="DCR Module Wattage (DISCOM)"
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-moduleWattage"
                      type="text"
                      value={formData.discom?.moduleWattage || ''}
                      onChange={(e) => updateDiscomField('moduleWattage', e.target.value)}
                      placeholder="e.g. 600 Wp"
                      className={toneCls('discom.moduleWattage')}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <SmartFieldLabel
                      fieldPath="discom.moduleSerials"
                      label="Individual DCR Panel Serial Numbers (one per line or comma-separated)"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      rightSlot={
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                          {((Array.isArray(formData.discom?.moduleSerials) ? formData.discom.moduleSerials : []).filter((s) => String(s || '').trim() !== '').length)} / {formData.system?.panelsCount || Math.max(1, Math.round((Number(formData.system?.capacityKw || 3) * 1000) / (Number(formData.system?.panelWattage) || 600)))} Panels
                        </span>
                      }
                    />
                    <textarea
                      id="field-discom-moduleSerials"
                      rows={3}
                      value={(Array.isArray(formData.discom?.moduleSerials) ? formData.discom.moduleSerials : []).join('\n')}
                      onChange={(e) =>
                        updateDiscomField(
                          'moduleSerials',
                          e.target.value.split(/[\r\n,]+/).map((s) => s.trim())
                        )
                      }
                      onBlur={(e) =>
                        updateDiscomField(
                          'moduleSerials',
                          e.target.value
                            .split(/[\r\n,]+/)
                            .map((s) => s.trim())
                            .filter(Boolean)
                        )
                      }
                      placeholder="Enter or auto-fill module serial numbers..."
                      className={toneCls('discom.moduleSerials', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono text-xs focus:outline-none')}
                    />
                  </div>
                </div>
              </div>

              {/* Site GPS Coordinates */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-100 pb-1">
                  Geo-Tagged Site Coordinates (Part B)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.latitude"
                      label="Latitude"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-latitude"
                      type="text"
                      value={formData.discom?.latitude || ''}
                      onChange={(e) => updateDiscomField('latitude', e.target.value)}
                      placeholder="e.g. 17.247222° N"
                      className={toneCls('discom.latitude', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono focus:outline-none')}
                    />
                  </div>

                  <div>
                    <SmartFieldLabel
                      fieldPath="discom.longitude"
                      label="Longitude"
                      required
                      quotation={formData}
                      onMarkVerified={handleMarkFieldVerified}
                      onUseAlternative={handleUseAlternative}
                    />
                    <input
                      id="field-discom-longitude"
                      type="text"
                      value={formData.discom?.longitude || ''}
                      onChange={(e) => updateDiscomField('longitude', e.target.value)}
                      placeholder="e.g. 80.151389° E"
                      className={toneCls('discom.longitude', 'w-full px-3 py-2 border rounded-lg text-slate-900 font-mono focus:outline-none')}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Proposal Metrics Sidebar (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                LIVE PROPOSAL METRICS
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Auto-Calculated
              </span>
            </div>

            {/* System Size Box */}
            <div className="text-center py-2 border-b border-slate-100">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                SYSTEM SIZE
              </div>
              <div className="text-4xl font-extrabold text-slate-900 tracking-tight mt-1">
                {capacity} <span className="text-2xl font-bold text-slate-600">kWp</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {panels} Solar Modules • {formData.system.moduleBrand?.split('(')[0]?.trim() || "Mono PERC"}
              </div>
            </div>

            {/* Dual Commercial Breakdown */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-700 font-medium">
                <span className="flex items-center gap-1">
                  <Building2 size={13} className="text-slate-500" />
                  <span>Bank PO Cost:</span>
                </span>
                <span className="font-mono font-bold text-slate-900">₹{formatINR(bankCost)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pl-4">
                <span>• Bank PO Net Loan:</span>
                <span className="font-mono font-medium text-slate-600">₹{formatINR(bankNet)}</span>
              </div>

              <div className="flex items-center justify-between text-slate-700 font-medium pt-1 border-t border-slate-100">
                <span className="flex items-center gap-1">
                  <User size={13} className="text-emerald-600" />
                  <span>Customer Quote Cost:</span>
                </span>
                <span className="font-mono font-bold text-emerald-800">₹{formatINR(customerCost)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pl-4">
                <span>• Customer Base Value:</span>
                <span className="font-mono">₹{formatINR(customerGst.subTotalBase)}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pl-4">
                <span>• Total GST (5% + 18%):</span>
                <span className="font-mono font-semibold text-slate-600">₹{formatINR(customerGst.totalGst)}</span>
              </div>

              <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-100">
                <span>{isDomestic ? 'Government Subsidy:' : 'Govt Subsidy (Commercial):'}</span>
                <span className={`font-mono font-bold ${isDomestic ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {isDomestic ? `- ₹${formatINR(subsidy)}` : 'NIL (₹0)'}
                </span>
              </div>
              {!isDomestic && (
                <div className="text-[10px] text-amber-700 bg-amber-50 rounded px-2 py-1 border border-amber-200 mt-1 leading-snug">
                  40% Accelerated Depreciation (Sec 32 IT Act) applies
                </div>
              )}
            </div>

            {/* Net Investment Dark Box */}
            <div className="bg-[#0b132b] rounded-xl p-4 text-white text-center shadow-md">
              <div className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                CUSTOMER NET INVESTMENT
              </div>
              <div className="text-3xl font-extrabold text-white mt-1">
                ₹{formatINR(customerNet)}
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5 font-medium">
                Client's actual out-of-pocket
              </div>
              <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-300">
                <span>Bank PO: <strong className="text-white">₹{formatINR(bankCost)}</strong></span>
                <span>Bank Net: <strong className="text-white">₹{formatINR(bankNet)}</strong></span>
              </div>
            </div>

            {/* Payback & Savings Stats */}
            <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
              <div>
                <span className="text-slate-400 block text-[10px]">Est. Annual Savings:</span>
                <span className="font-bold text-emerald-600 text-sm">
                  ₹{formatINR(formData.pricing.annualSavings)} <span className="text-[10px] font-normal text-slate-400">/yr</span>
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Capital Payback Period:</span>
                <span className="font-bold text-amber-600 text-sm">
                  {formData.pricing.paybackYears} Years
                </span>
              </div>
            </div>

            {/* Independent Document Readiness & Generation Checklist */}
            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Document Readiness &amp; Output:
              </div>

              {[
                { key: 'bank', title: 'Bank Quotation (7P)', actionLabel: 'Generate' },
                { key: 'customer', title: 'Customer Quotation (5P)', actionLabel: 'Generate' },
                { key: 'receipt', title: 'Payment Receipt (1P)', actionLabel: 'Generate' },
                { key: 'invoice', title: 'GST Invoice (1P)', actionLabel: 'Generate' },
                { key: 'discom', title: 'DISCOM Report (3P)', actionLabel: 'Generate' },
                { key: 'excel', title: 'DISCOM Excel Export', actionLabel: 'Export' }
              ].map((docItem) => {
                const r = docReadiness[docItem.key];
                const badgeCls =
                  r.status === 'ready'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : r.status === 'verify'
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-orange-50 text-orange-800 border-orange-300';
                const statusLabel =
                  r.status === 'ready'
                    ? 'Ready'
                    : r.status === 'verify'
                    ? `${r.verifyFields.length} Verify`
                    : `${r.missingFields.length} Missing`;

                return (
                  <div
                    key={docItem.key}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{docItem.title}</div>
                      <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${badgeCls}`}>
                        {r.status === 'ready' ? 'Ready to Generate' : r.status === 'verify' ? `Verification Required (${statusLabel})` : `Missing (${statusLabel})`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleGenerateDocument(docItem.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer transition ${
                        r.status === 'ready'
                          ? 'bg-[#0b132b] hover:bg-slate-800 text-white'
                          : r.status === 'verify'
                          ? 'bg-amber-600 hover:bg-amber-700 text-white'
                          : 'bg-orange-100 hover:bg-orange-200 text-orange-950 border border-orange-300'
                      }`}
                    >
                      {docItem.key === 'excel' ? (
                        <span className="inline-flex items-center gap-1">
                          <Download size={11} />
                          <span>Export</span>
                        </span>
                      ) : r.status === 'missing' ? (
                        'Complete'
                      ) : r.status === 'verify' ? (
                        'Verify'
                      ) : (
                        docItem.actionLabel
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <SmartAutoFillModal
        isOpen={isSmartAutoFillOpen}
        onClose={() => setIsSmartAutoFillOpen(false)}
        currentQuotation={formData}
        onUpdateSessionPhotos={(photos) => setSessionInstallPhotos(photos)}
        onExtractionComplete={({ updatedQuotation, summary }) => {
          const touched = new Set([...(summary?.autoFilledPaths || []), ...(summary?.verifyPaths || [])]);
          let finalQuotation = updatedQuotation;
          if ((touched.has('system.panelWattage') || touched.has('system.panelsCount')) && Array.isArray(updatedQuotation?.bom) && updatedQuotation.bom.length > 0) {
            const pWatt = Number(updatedQuotation.system?.panelWattage) || 600;
            const pCount = Number(updatedQuotation.system?.panelsCount) || 5;
            const mBrand = updatedQuotation.system?.moduleBrand || 'Waaree Energies';
            const nextBom = updatedQuotation.bom.map((row, idx) =>
              idx === 0
                ? {
                    ...row,
                    qty: `${pCount} Nos`,
                    desc: `Solar PV module: ${pWatt}Wp TOPCon / Mono PERC DCR (${mBrand})`
                  }
                : row
            );
            finalQuotation = { ...updatedQuotation, bom: nextBom };
          }
          setFormData(finalQuotation);
          setExtractionSummary(summary);
          setDocValidationAlert('');
          setPendingGenerateConfirm(null);
        }}
      />
    </div>
  );
};
