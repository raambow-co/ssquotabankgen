import React, { useState, useEffect } from 'react';
import { formatINR, numberToWordsINR, calculateGSTBreakdown, isDomesticCategory, generateMasterRefNo, extractSequenceNumber } from '../utils/calculations';
import { INVOICE_CUSTOMER_FIELD_MAP, resolveSyncedCustomerField } from '../utils/customerSync';
import { extractNormalizedEquipmentSerials, buildGstInvoiceEquipmentPagination } from '../utils/documentValidation';
import { 
  FileText, 
  RotateCcw, 
  Pencil, 
  Printer, 
  Building2,
  Check
} from 'lucide-react';

export const GstInvoiceView = ({ quotation, onUpdateInvoice, onUpdateDiscom }) => {
  const customer = quotation?.customer || {};
  const system = quotation?.system || {};
  const pricing = quotation?.pricing || {};
  const initialInvoice = quotation?.invoice || {};

  // Total project cost for statutory GST invoice (Bank PO / Project Cost)
  const defaultCost = Number(
    pricing.bankCost !== undefined 
      ? pricing.bankCost 
      : (pricing.totalCost || pricing.customerCost || 220000)
  );

  const getInitialState = () => {
    const cost = Number(
      initialInvoice.totalCost !== undefined && initialInvoice.totalCost !== null && initialInvoice.totalCost !== ''
        ? initialInvoice.totalCost
        : defaultCost
    );

    const capacity = Number(system.capacityKw || 3);
    const panelsCount = Number(system.panelsCount || Math.max(1, Math.round((capacity * 1000) / (Number(system.panelWattage) || 600))));
    const moduleBrand = system.moduleBrand || "Waaree Energies 600Wp TOPCon";
    const inverterBrand = system.inverterBrand || `${capacity} KW On-Grid Inverter`;

    // Invoice No starts from SSS-YYYY-YY-PO# (Master Ref No), NOT the USC number!
    const defaultMasterPoNo = quotation?.masterRefNo || generateMasterRefNo(extractSequenceNumber(quotation));
    const isOldUscNumber = (val) => {
      if (!val) return true;
      if (val === customer.consumerNo || val === quotation?.refNo) return true;
      if (/^(TSNPDCL|TSSPDCL|APEPDCL|TG|AP)/i.test(val)) return true;
      return false;
    };
    const effectiveInvoiceNo = (initialInvoice.invoiceNo && !isOldUscNumber(initialInvoice.invoiceNo))
      ? initialInvoice.invoiceNo
      : defaultMasterPoNo;

    return {
      invoiceNo: effectiveInvoiceNo,
      invoiceDate: initialInvoice.invoiceDate || quotation?.date || '',
      customerName: resolveSyncedCustomerField(initialInvoice, 'customerName', customer.name || '', ''),
      addressLine1: resolveSyncedCustomerField(initialInvoice, 'addressLine1', customer.addressLine1 || customer.address || '', ''),
      district: resolveSyncedCustomerField(initialInvoice, 'district', customer.district || '', ''),
      state: resolveSyncedCustomerField(initialInvoice, 'state', customer.state || 'TELANGANA', 'TELANGANA'),
      pinCode: resolveSyncedCustomerField(initialInvoice, 'pinCode', customer.pinCode || customer.pincode || '', ''),
      mobile: resolveSyncedCustomerField(initialInvoice, 'mobile', customer.phone || customer.mobile || '', ''),
      consumerNo: resolveSyncedCustomerField(initialInvoice, 'consumerNo', customer.consumerNo || quotation?.refNo || '', ''),
      capacityKw: capacity,
      panelsCount: initialInvoice.panelsCount ?? panelsCount,
      moduleBrand: initialInvoice.moduleBrand || moduleBrand,
      inverterBrand: initialInvoice.inverterBrand || inverterBrand,
      servicesDescription: initialInvoice.servicesDescription || 'Galvanized Structure ,Polycab Cables,ACDB,DCDB Boxes,Junction Boxes, Earthing Kit,& Other accessories as required,Erection,Plumbing,Civil work,Transportation ,Installation and Commissioning Services',
      totalCost: cost,
      hsnGoods: initialInvoice.hsnGoods || '8504',
      sacServices: initialInvoice.sacServices || '9954',
      signatoryName: initialInvoice.signatoryName || 'T.RAVINDRA CHARY',
      companyName: initialInvoice.companyName || 'SRIMAAN SOLAR SOLUTIONS',
      companyAddress1: initialInvoice.companyAddress1 || '# 6-210,Sriramnagar Auto nagar,Warangal x road',
      companyAddress2: initialInvoice.companyAddress2 || 'Khammam-507003,Telangana,India',
      companyPhone: initialInvoice.companyPhone || '9347416140,9912416140',
      companyGstin: initialInvoice.companyGstin || '36ADPPT2441N1ZW',
      companyVendorRegNo: initialInvoice.companyVendorRegNo || 'TSRE250511',
      companyEmail: initialInvoice.companyEmail || 'Ravindrachary1972@gmail.com',
      companyStateName: initialInvoice.companyStateName || 'TELANGANA',
      companyStateCode: initialInvoice.companyStateCode || '36',
      billTo: initialInvoice.billTo || '',
      ...(initialInvoice._manualOverrides ? { _manualOverrides: { ...initialInvoice._manualOverrides } } : {})
    };
  };

  const [invoiceData, setInvoiceData] = useState(getInitialState);
  const [isInlineEditing, setIsInlineEditing] = useState(false);

  // Synchronize state if quotation prop or master customer fields change
  useEffect(() => {
    setInvoiceData(getInitialState());
  }, [
    quotation?.id,
    quotation?.date,
    quotation?.masterRefNo,
    quotation?.refNo,
    pricing.bankCost,
    pricing.totalCost,
    pricing.customerCost,
    customer.name,
    customer.addressLine1,
    customer.district,
    customer.state,
    customer.pinCode,
    customer.phone,
    customer.consumerNo
  ]);

  const handleChange = (field, value) => {
    setInvoiceData(prev => {
      const updated = { ...prev, [field]: value };
      if (field in INVOICE_CUSTOMER_FIELD_MAP) {
        updated._manualOverrides = {
          ...(prev._manualOverrides || {}),
          [field]: true
        };
      }
      if (onUpdateInvoice) {
        onUpdateInvoice(updated);
      }
      return updated;
    });
  };

  const handleReset = () => {
    const defaultMasterPoNo = quotation?.masterRefNo || generateMasterRefNo(extractSequenceNumber(quotation));
    const defaultState = {
      invoiceNo: defaultMasterPoNo,
      _manualOverrides: {},
      invoiceDate: quotation?.date || '',
      customerName: customer.name || '',
      addressLine1: customer.addressLine1 || customer.address || '',
      district: customer.district || '',
      state: customer.state || 'TELANGANA',
      pinCode: customer.pinCode || customer.pincode || '',
      mobile: customer.phone || customer.mobile || '',
      consumerNo: customer.consumerNo || quotation?.refNo || '',
      capacityKw: Number(system.capacityKw || 3),
      panelsCount: Number(system.panelsCount || Math.max(1, Math.round((Number(system.capacityKw || 3) * 1000) / (Number(system.panelWattage) || 600)))),
      moduleBrand: system.moduleBrand || "Waaree Energies 600Wp TOPCon",
      inverterBrand: system.inverterBrand || `${system.capacityKw || 3} KW On-Grid Inverter`,
      servicesDescription: 'Galvanized Structure ,Polycab Cables,ACDB,DCDB Boxes,Junction Boxes, Earthing Kit,& Other accessories as required,Erection,Plumbing,Civil work,Transportation ,Installation and Commissioning Services',
      totalCost: defaultCost,
      hsnGoods: '8504',
      sacServices: '9954',
      signatoryName: 'T.RAVINDRA CHARY',
      companyName: 'SRIMAAN SOLAR SOLUTIONS',
      companyAddress1: '# 6-210,Sriramnagar Auto nagar,Warangal x road',
      companyAddress2: 'Khammam-507003,Telangana,India',
      companyPhone: '9347416140,9912416140',
      companyGstin: '36ADPPT2441N1ZW',
      companyVendorRegNo: 'TSRE250511',
      companyEmail: 'Ravindrachary1972@gmail.com',
      companyStateName: 'TELANGANA',
      companyStateCode: '36',
      billTo: ''
    };
    setInvoiceData(defaultState);
    if (onUpdateInvoice) {
      onUpdateInvoice(defaultState);
    }
  };

  const {
    invoiceNo,
    invoiceDate,
    customerName,
    addressLine1,
    district,
    state,
    pinCode,
    mobile,
    consumerNo,
    capacityKw,
    panelsCount,
    moduleBrand,
    inverterBrand,
    servicesDescription,
    totalCost,
    hsnGoods,
    sacServices,
    signatoryName,
    companyName,
    companyAddress1,
    companyAddress2,
    companyPhone,
    companyGstin,
    companyVendorRegNo,
    companyEmail,
    companyStateName,
    companyStateCode,
    billTo
  } = invoiceData;

  // Compute statutory 70:30 GST breakdown strictly on 100% full invoice amount
  const gst = calculateGSTBreakdown(Number(totalCost) || 0);

  // Extract canonical Equipment Serial Numbers from shared quotation.discom state
  const {
    panelSerials,
    inverterSerial,
    countMismatch,
    expectedPanelsCount,
    hasDuplicateSerials,
    equipmentRows
  } = extractNormalizedEquipmentSerials(quotation);
  const equipmentPagination = buildGstInvoiceEquipmentPagination(equipmentRows);
  const annexurePages = [];
  const ANNEXURE_ROWS_PER_PAGE = 44;
  for (let i = 0; i < equipmentRows.length; i += ANNEXURE_ROWS_PER_PAGE) {
    annexurePages.push(equipmentRows.slice(i, i + ANNEXURE_ROWS_PER_PAGE));
  }

  const handleEditEquipmentSerial = (kind, index, nextVal) => {
    if (!onUpdateDiscom) return;
    const prevDiscom = quotation?.discom || {};
    if (kind === 'inverter') {
      onUpdateDiscom({
        ...prevDiscom,
        inverterSerial: nextVal
      });
      return;
    }
    const updatedPanelSerials = [...panelSerials];
    updatedPanelSerials[index] = nextVal;
    onUpdateDiscom({
      ...prevDiscom,
      moduleSerials: updatedPanelSerials.filter((s) => String(s ?? '').trim() !== '')
    });
  };

  const renderSerialValue = (row) => {
    if (isInlineEditing && onUpdateDiscom) {
      return (
        <input
          type="text"
          value={row.serial}
          onChange={(e) => handleEditEquipmentSerial(row.kind, row.index, e.target.value)}
          className="font-mono font-bold text-black border-b border-dashed border-amber-600 bg-amber-50/50 outline-none w-full px-1 text-[7.5pt]"
        />
      );
    }
    return <span className="font-mono font-bold text-black break-all">{row.serial}</span>;
  };

  const renderTwoColumnRows = (items) => {
    const half = Math.ceil(items.length / 2);
    const leftItems = items.slice(0, half);
    const rightItems = items.slice(half);
    return Array.from({ length: half }).map((_, idx) => {
      const left = leftItems[idx];
      const right = rightItems[idx];
      return (
        <tr key={`pair-${left?.sNo ?? idx}`} className="border-t border-black text-black">
          <td className="py-0.5 px-1.5 text-center font-bold border-r border-black w-8">
            {left ? left.sNo : ''}
          </td>
          <td className="py-0.5 px-1.5 text-left font-semibold border-r border-black w-24">
            {left ? left.equipment : ''}
          </td>
          <td className="py-0.5 px-1.5 text-left border-r-2 border-black">
            {left ? renderSerialValue(left) : ''}
          </td>
          <td className="py-0.5 px-1.5 text-center font-bold border-r border-black w-8">
            {right ? right.sNo : ''}
          </td>
          <td className="py-0.5 px-1.5 text-left font-semibold border-r border-black w-24">
            {right ? right.equipment : ''}
          </td>
          <td className="py-0.5 px-1.5 text-left">
            {right ? renderSerialValue(right) : ''}
          </td>
        </tr>
      );
    });
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* ============================================================== */}
      {/* INTERACTIVE CONTROLS TOOLBAR (Hidden when printing)           */}
      {/* ============================================================== */}
      <div className="no-print w-full max-w-[210mm] mb-3 flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white border border-slate-300 rounded-xl shadow-xs">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#0b1b3d] text-amber-400 font-bold">
            <FileText size={16} />
          </span>
          <div>
            <div className="text-xs font-black text-slate-900 flex flex-wrap items-center gap-1.5">
              <span>Official GST Tax Invoice Generator</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold border border-emerald-300">
                Invoice Total: ₹{formatINR(totalCost)}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-300">
                Serials: {panelSerials.length} Panel{panelSerials.length === 1 ? '' : 's'} + {inverterSerial ? '1 Inverter' : 'No Inverter'}
              </span>
              {(countMismatch || hasDuplicateSerials) && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold border border-amber-300">
                  Verify: {panelSerials.length}/{expectedPanelsCount} panels
                </span>
              )}
              {equipmentPagination.hasContinuation && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-bold border border-indigo-200">
                  {1 + equipmentPagination.continuationPages.length} Pages A4
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-500 font-medium">
              Statutory 70:30 Solar EPC Tax Invoice matching official government format.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsInlineEditing(!isInlineEditing)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              isInlineEditing 
                ? 'bg-amber-600 text-white shadow-xs' 
                : 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
            }`}
          >
            <Pencil size={13} />
            <span>{isInlineEditing ? '✓ Inline Edit: ON' : 'Quick Inline Edit'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition cursor-pointer"
            title="Reset to default quotation bank cost and values"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* MASTER A4 GST INVOICE SHEET (Prints 100% Authentically)        */}
      {/* ============================================================== */}
      <div className="a4-preview-sheet p-6 sm:p-8 bg-white text-black font-sans relative overflow-hidden w-[210mm] min-h-[297mm] mx-auto shadow-lg flex flex-col justify-between">
        {/* Outer Solid Master Border */}
        <div className="border-[2px] border-black flex flex-col p-0 overflow-hidden text-[9pt]">
          
          {/* Top Header: GST INVOICE */}
          <div className="py-1 px-3 border-b-2 border-black text-center bg-white">
            <h1 className="text-base sm:text-lg font-black tracking-widest uppercase font-serif text-black">
              GST INVOICE
            </h1>
          </div>

          {/* Company Details & Right Logo/Meta Grid */}
          <div className="grid grid-cols-12 border-b-2 border-black">
            {/* Left Box: Company Info (8 Cols) */}
            <div className="col-span-8 p-3 border-r-2 border-black flex flex-col justify-center space-y-1">
              {isInlineEditing ? (
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => handleChange('companyName', e.target.value)}
                  className="text-base sm:text-lg font-black tracking-wide text-[#c2410c] uppercase font-serif border-b border-dashed border-amber-600 bg-amber-50/50 outline-none w-full px-1"
                />
              ) : (
                <h2 className="text-base sm:text-lg font-black tracking-wide text-[#c2410c] uppercase font-serif">
                  {companyName}
                </h2>
              )}
              <div className="text-[9pt] leading-tight text-black font-bold space-y-0.5">
                {isInlineEditing ? (
                  <>
                    <input
                      type="text"
                      value={companyAddress1}
                      onChange={(e) => handleChange('companyAddress1', e.target.value)}
                      className="w-full border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                    />
                    <input
                      type="text"
                      value={companyAddress2}
                      onChange={(e) => handleChange('companyAddress2', e.target.value)}
                      className="w-full border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                    />
                    <div className="flex items-center gap-1">
                      <span>Mob. No</span>
                      <input
                        type="text"
                        value={companyPhone}
                        onChange={(e) => handleChange('companyPhone', e.target.value)}
                        className="flex-1 border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span>GSTIN :</span>
                      <input
                        type="text"
                        value={companyGstin}
                        onChange={(e) => handleChange('companyGstin', e.target.value)}
                        className="w-36 font-mono font-extrabold border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                      <span>VENDOR REG.NO :</span>
                      <input
                        type="text"
                        value={companyVendorRegNo}
                        onChange={(e) => handleChange('companyVendorRegNo', e.target.value)}
                        className="w-28 font-mono border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span>Email id :</span>
                      <input
                        type="text"
                        value={companyEmail}
                        onChange={(e) => handleChange('companyEmail', e.target.value)}
                        className="flex-1 border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-0.5 font-black">
                      <span>STATE NAME :</span>
                      <input
                        type="text"
                        value={companyStateName}
                        onChange={(e) => handleChange('companyStateName', e.target.value)}
                        className="w-28 border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                      <span>CODE :</span>
                      <input
                        type="text"
                        value={companyStateCode}
                        onChange={(e) => handleChange('companyStateCode', e.target.value)}
                        className="w-12 border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <p>{companyAddress1}</p>
                    <p>{companyAddress2}</p>
                    <p>Mob. No {companyPhone}</p>
                    <p className="pt-0.5 font-bold">
                      GSTIN : <strong className="font-mono text-black font-extrabold">{companyGstin}</strong> &nbsp;
                      <span>VENDOR REG.NO :{companyVendorRegNo}</span>
                    </p>
                    <p>Email id :{companyEmail}</p>
                    <p className="font-black text-black pt-0.5 tracking-wider">
                      STATE NAME : &nbsp;&nbsp; {companyStateName} &nbsp;&nbsp;&nbsp;&nbsp; CODE : {companyStateCode}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Right Box: Invoice No, Dated, Logo & Meta Lines (4 Cols) */}
            <div className="col-span-4 flex flex-col justify-between bg-white">
              {/* Invoice No & Dated Row */}
              <div className="grid grid-cols-2 divide-x-2 divide-black border-b border-black text-[8.5pt]">
                <div className="p-1.5 flex flex-col justify-center">
                  <span className="font-bold text-gray-700 text-[8pt]">Invoice No</span>
                  {isInlineEditing ? (
                    <input
                      type="text"
                      value={invoiceNo}
                      onChange={(e) => handleChange('invoiceNo', e.target.value)}
                      className="font-mono font-bold text-black border-b border-dashed border-amber-600 bg-amber-50/50 outline-none w-full px-0.5"
                    />
                  ) : (
                    <span className="font-mono font-bold text-black text-[9.5pt]">{invoiceNo}</span>
                  )}
                </div>
                <div className="p-1.5 flex flex-col justify-center text-center">
                  <span className="font-bold text-gray-700 text-[8pt]">Dated</span>
                  {isInlineEditing ? (
                    <input
                      type="text"
                      value={invoiceDate}
                      onChange={(e) => handleChange('invoiceDate', e.target.value)}
                      className="font-mono font-bold text-black border-b border-dashed border-amber-600 bg-amber-50/50 outline-none w-full text-center px-0.5"
                    />
                  ) : (
                    <span className="font-mono font-bold text-black text-[9.5pt]">{invoiceDate}</span>
                  )}
                </div>
              </div>

              {/* Logo Box */}
              <div className="p-2 flex flex-col items-center justify-center text-center flex-1">
                <div className="h-16 w-36 flex items-center justify-center">
                  <img
                    src="/assets/srimaan_receipt_logo.jpeg"
                    alt="Srimaan Solar Solutions"
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/assets/srimaan_logo.jpeg";
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Customer / Consignee & Bill To Section */}
          <div className="border-b-2 border-black">
            <div className="grid grid-cols-12">
              {/* Customer Particulars (Full 12 Cols) */}
              <div className="col-span-12 p-2.5 space-y-1">
                <div className="font-bold text-black text-[9pt]">
                  Customer Name Consignee (ship to)
                </div>
                <div className="font-bold text-black text-[9.5pt] uppercase">
                  {isInlineEditing ? (
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => handleChange('customerName', e.target.value)}
                      className="w-full font-black border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                    />
                  ) : (
                    customerName
                  )}
                </div>
                <div className="text-gray-900 font-semibold text-[8.5pt]">
                  {isInlineEditing ? (
                    <div className="grid grid-cols-12 gap-1.5">
                      <input
                        type="text"
                        value={addressLine1}
                        onChange={(e) => handleChange('addressLine1', e.target.value)}
                        placeholder="Address"
                        className="col-span-6 border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                      />
                      <input
                        type="text"
                        value={district}
                        onChange={(e) => handleChange('district', e.target.value)}
                        placeholder="District"
                        className="col-span-2 border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                      />
                      <input
                        type="text"
                        value={state}
                        onChange={(e) => handleChange('state', e.target.value)}
                        placeholder="State"
                        className="col-span-2 border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                      />
                      <input
                        type="text"
                        value={pinCode}
                        onChange={(e) => handleChange('pinCode', e.target.value)}
                        placeholder="PIN"
                        className="col-span-2 border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                      />
                    </div>
                  ) : (
                    `${addressLine1}, ${district}, ${state} - ${pinCode}`
                  )}
                </div>
                <div className="text-gray-900 font-bold text-[8.5pt] flex items-center gap-1 pt-1">
                  <span>Mobile:</span>
                  {isInlineEditing ? (
                    <input
                      type="text"
                      value={mobile}
                      onChange={(e) => handleChange('mobile', e.target.value)}
                      className="w-36 font-mono border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none font-bold"
                    />
                  ) : (
                    <span className="font-mono">{mobile}</span>
                  )}
                </div>
                <div className="pt-1 text-[8.5pt] font-black text-black flex items-center gap-1">
                  <span>BILL TO :</span>
                  {isInlineEditing ? (
                    <input
                      type="text"
                      value={billTo || `${customerName}${district ? `, ${district}` : ''}`}
                      onChange={(e) => handleChange('billTo', e.target.value)}
                      className="flex-1 font-bold border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                    />
                  ) : (
                    <span className="font-bold">{billTo || `${customerName}${district ? `, ${district}` : ''}`}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Consumer USC Identifier Strip (shown when present or inline editing) */}
            {(consumerNo || isInlineEditing) && (
              <div className="border-t-2 border-black px-2.5 py-1 bg-slate-50 font-mono font-bold text-black text-[9pt] flex items-center gap-2">
                <span className="text-[8pt] font-sans font-bold text-gray-700">USC / Service No:</span>
                {isInlineEditing ? (
                  <input
                    type="text"
                    value={consumerNo}
                    onChange={(e) => handleChange('consumerNo', e.target.value)}
                    placeholder="Enter USC / Consumer No"
                    className="border-b border-dashed border-amber-600 bg-amber-50 px-1 outline-none font-mono flex-1"
                  />
                ) : (
                  <span>{consumerNo}</span>
                )}
              </div>
            )}
          </div>

          {/* ============================================================== */}
          {/* INVOICE ITEMS & STATUTORY GST TABLE                           */}
          {/* ============================================================== */}
          <div className="flex flex-col justify-start border-b-2 border-black">
            <table className="w-full border-collapse text-[8.5pt]">
              <thead>
                <tr className="border-b-2 border-black bg-white text-black font-black uppercase text-[8.5pt]">
                  <th className="py-1 px-1.5 text-center border-r-2 border-black w-12">S.NO</th>
                  <th className="py-1 px-2.5 text-left border-r-2 border-black">Items Names</th>
                  <th className="py-1 px-2 text-center border-r-2 border-black w-24">Quantity</th>
                  <th className="py-1 px-2 text-center border-r-2 border-black w-20">HSN/SAC</th>
                  <th className="py-1 px-2.5 text-right w-28 pr-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black font-semibold text-black">
                {/* Item 1: Solar Modules & Inverter (70% Goods @ 5% GST) */}
                <tr>
                  <td className="py-2 px-1.5 text-center font-bold border-r-2 border-black align-top">
                    1
                  </td>
                  <td className="py-2 px-2.5 text-left border-r-2 border-black align-top space-y-3">
                    <div>
                      <div className="font-bold text-black flex items-center gap-1">
                        <span>Modules :</span>
                        {isInlineEditing ? (
                          <input
                            type="text"
                            value={moduleBrand}
                            onChange={(e) => handleChange('moduleBrand', e.target.value)}
                            className="flex-1 font-semibold border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                          />
                        ) : (
                          <span className="font-semibold text-gray-900">{moduleBrand}</span>
                        )}
                      </div>
                      <div className="text-[7.5pt] text-gray-600 font-medium">
                        Tier-1 High Efficiency DCR Solar Photovoltaic Modules
                      </div>
                    </div>

                    <div className="pt-2">
                      <div className="font-bold text-black flex items-center gap-1">
                        <span>Inverter :</span>
                        {isInlineEditing ? (
                          <input
                            type="text"
                            value={inverterBrand}
                            onChange={(e) => handleChange('inverterBrand', e.target.value)}
                            className="flex-1 font-semibold border-b border-dashed border-amber-600 bg-amber-50/50 px-1 outline-none"
                          />
                        ) : (
                          <span className="font-semibold text-gray-900">{inverterBrand}</span>
                        )}
                      </div>
                      <div className="text-[7.5pt] text-gray-600 font-medium">
                        Smart Grid-Tied Multi-MPPT Inverter with IoT Remote Monitoring
                      </div>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-center border-r-2 border-black align-top space-y-3 font-mono">
                    <div className="font-bold">
                      {isInlineEditing ? (
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            value={panelsCount}
                            onChange={(e) => handleChange('panelsCount', Number(e.target.value) || 0)}
                            className="w-12 text-center font-bold border-b border-dashed border-amber-600 bg-amber-50/50 outline-none"
                          />
                          <span>Nos</span>
                        </div>
                      ) : (
                        `${panelsCount} Nos`
                      )}
                    </div>
                    <div className="pt-5 font-bold">1 Unit</div>
                  </td>
                  <td className="py-2 px-2 text-center border-r-2 border-black align-top font-mono font-bold">
                    {isInlineEditing ? (
                      <input
                        type="text"
                        value={hsnGoods}
                        onChange={(e) => handleChange('hsnGoods', e.target.value)}
                        className="w-14 text-center font-mono font-bold border-b border-dashed border-amber-600 bg-amber-50/50 outline-none"
                      />
                    ) : (
                      hsnGoods
                    )}
                  </td>
                  <td className="py-2 px-2.5 text-right pr-3 font-mono font-bold align-top text-black">
                    {formatINR(gst.goodsBase)}
                  </td>
                </tr>

                {/* Item 2: Structure, BOS, Transport, Erection, I&C (30% Services @ 18% GST) */}
                <tr>
                  <td className="py-2 px-1.5 text-center font-bold border-r-2 border-black align-top">
                    2
                  </td>
                  <td className="py-2 px-2.5 text-left border-r-2 border-black align-top leading-tight text-[8pt]">
                    {isInlineEditing ? (
                      <textarea
                        rows={3}
                        value={servicesDescription}
                        onChange={(e) => handleChange('servicesDescription', e.target.value)}
                        className="w-full border border-dashed border-amber-600 bg-amber-50/50 p-1 outline-none text-[8pt] leading-tight"
                      />
                    ) : (
                      servicesDescription
                    )}
                  </td>
                  <td className="py-2 px-2 text-center border-r-2 border-black align-top font-mono font-bold">
                    1 Job
                  </td>
                  <td className="py-2 px-2 text-center border-r-2 border-black align-top font-mono font-bold">
                    {isInlineEditing ? (
                      <input
                        type="text"
                        value={sacServices}
                        onChange={(e) => handleChange('sacServices', e.target.value)}
                        className="w-14 text-center font-mono font-bold border-b border-dashed border-amber-600 bg-amber-50/50 outline-none"
                      />
                    ) : (
                      sacServices
                    )}
                  </td>
                  <td className="py-2 px-2.5 text-right pr-3 font-mono font-bold align-top text-black">
                    {formatINR(gst.servicesBase)}
                  </td>
                </tr>

                {/* CGST @ 2.5% on Goods */}
                <tr>
                  <td className="py-1 px-1.5 border-r-2 border-black"></td>
                  <td className="py-1 px-2.5 text-right font-black border-r-2 border-black pr-4">
                    CGST @ 2.5%
                  </td>
                  <td className="py-1 px-2 border-r-2 border-black"></td>
                  <td className="py-1 px-2 text-center border-r-2 border-black font-mono font-bold">
                    {hsnGoods}
                  </td>
                  <td className="py-1 px-2.5 text-right pr-3 font-mono font-bold text-black">
                    {formatINR(gst.goodsCgst)}
                  </td>
                </tr>

                {/* SGST @ 2.5% on Goods */}
                <tr>
                  <td className="py-1 px-1.5 border-r-2 border-black"></td>
                  <td className="py-1 px-2.5 text-right font-black border-r-2 border-black pr-4">
                    SGST @2.5%
                  </td>
                  <td className="py-1 px-2 border-r-2 border-black"></td>
                  <td className="py-1 px-2 text-center border-r-2 border-black font-mono font-bold">
                    {hsnGoods}
                  </td>
                  <td className="py-1 px-2.5 text-right pr-3 font-mono font-bold text-black">
                    {formatINR(gst.goodsSgst)}
                  </td>
                </tr>

                {/* CGST @ 9% on Services */}
                <tr>
                  <td className="py-1 px-1.5 border-r-2 border-black"></td>
                  <td className="py-1 px-2.5 text-right font-black border-r-2 border-black pr-4">
                    CGST @ 9%
                  </td>
                  <td className="py-1 px-2 border-r-2 border-black"></td>
                  <td className="py-1 px-2 text-center border-r-2 border-black font-mono font-bold">
                    {sacServices}
                  </td>
                  <td className="py-1 px-2.5 text-right pr-3 font-mono font-bold text-black">
                    {formatINR(gst.servicesCgst)}
                  </td>
                </tr>

                {/* SGST @ 9% on Services */}
                <tr>
                  <td className="py-1 px-1.5 border-r-2 border-black"></td>
                  <td className="py-1 px-2.5 text-right font-black border-r-2 border-black pr-4">
                    SGST @9%
                  </td>
                  <td className="py-1 px-2 border-r-2 border-black"></td>
                  <td className="py-1 px-2 text-center border-r-2 border-black font-mono font-bold">
                    {sacServices}
                  </td>
                  <td className="py-1 px-2.5 text-right pr-3 font-mono font-bold text-black">
                    {formatINR(gst.servicesSgst)}
                  </td>
                </tr>

                {/* Round off */}
                <tr>
                  <td className="py-1 px-1.5 border-r-2 border-black"></td>
                  <td className="py-1 px-2.5 text-right font-black border-r-2 border-black pr-4">
                    Round off
                  </td>
                  <td className="py-1 px-2 border-r-2 border-black"></td>
                  <td className="py-1 px-2 border-r-2 border-black"></td>
                  <td className="py-1 px-2.5 text-right pr-3 font-mono font-bold text-black">
                    0
                  </td>
                </tr>

                {/* Total */}
                <tr className="border-t-2 border-black border-b-2 border-b-black bg-slate-50 font-black text-black text-[9.5pt]">
                  <td className="py-1.5 px-1.5 text-center font-black border-r-2 border-black">
                    Total
                  </td>
                  <td className="py-1.5 px-2.5 border-r-2 border-black"></td>
                  <td className="py-1.5 px-2 border-r-2 border-black"></td>
                  <td className="py-1.5 px-2 border-r-2 border-black"></td>
                  <td className="py-1.5 px-2.5 text-right pr-3 font-mono font-black text-[10pt] text-black">
                    {isInlineEditing ? (
                      <input
                        type="number"
                        value={totalCost}
                        onChange={(e) => handleChange('totalCost', Number(e.target.value) || 0)}
                        className="w-24 text-right font-mono font-black border-b border-dashed border-amber-600 bg-amber-50/50 outline-none px-1"
                      />
                    ) : (
                      formatINR(gst.totalProjectCost)
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* SOLAR EQUIPMENT SERIAL NUMBER DETAILS */}
            <div className="flex flex-col justify-start">
              <div className="border-t-2 border-black bg-slate-100 px-2.5 py-1 flex items-center justify-between text-[8pt] font-black uppercase tracking-wider text-black">
                <span>SOLAR EQUIPMENT SERIAL NUMBER DETAILS</span>
                {equipmentRows.length > 0 && (
                  <span className="font-mono text-[7pt] font-bold normal-case text-gray-700">
                    {panelSerials.length} Module{panelSerials.length === 1 ? '' : 's'}
                    {inverterSerial ? ' + 1 Inverter' : ''}
                  </span>
                )}
              </div>

              {equipmentRows.length === 0 ? (
                <div className="border-t border-black px-2.5 py-2 text-[7.5pt] text-gray-600 font-medium italic bg-white">
                  No solar panel or inverter serial numbers recorded yet. Populate DCR Numbers &amp; Inverter Serial via Auto-Fill from Documents or the DISCOM &amp; Net-Meter tab.
                </div>
              ) : (
                <div className="border-t border-black px-2.5 py-2 text-[8pt] text-black font-bold bg-slate-50 flex items-center justify-between">
                  <span>
                    Note: Panel serial numbers ({panelSerials.length} Nos){inverterSerial ? ' and Inverter serial number' : ''} are displayed on the next page (Page 2).
                  </span>
                  <span className="uppercase tracking-wide text-[7.5pt] text-gray-700 font-extrabold">
                    See Page 2 (Annexure) →
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Amount Chargeable in Words */}
          <div className="py-1.5 px-3 border-b-2 border-black bg-white font-bold text-black text-[8.5pt]">
            <span>Amount Charageble (in words) : </span>
            <span className="font-extrabold uppercase font-mono text-[#0b1b3d]">
              Inr {numberToWordsINR(gst.totalProjectCost)}
            </span>
          </div>

          {/* Footer & Signatory Section */}
          <div className="grid grid-cols-12 text-[8pt]">
            {/* Left Box: Terms & Bank Accounts (6 Cols) */}
            <div className="col-span-6 divide-y-2 divide-black border-r-2 border-black">
              <div className="p-1.5 font-semibold text-gray-800 leading-tight">
                Bank: <strong className="text-black">HDFC Bank</strong> | A/c: <strong className="font-mono text-black">50200095253784</strong> | IFSC: <strong className="font-mono text-black">HDFC0001631</strong>
              </div>
              <div className="p-1.5 font-semibold text-gray-800 leading-tight">
                Bank: <strong className="text-black">State Bank of India</strong> | A/c: <strong className="font-mono text-black">44813579950</strong> | IFSC: <strong className="font-mono text-black">SBIN0065049</strong>
              </div>
              <div className="p-1.5 text-gray-700 leading-tight">
                {isDomesticCategory(customer?.category)
                  ? '1. Central Government DBT subsidy is directly credited to customer bank account.'
                  : '1. Commercial/Industrial EPC: Non-subsidized project eligible for 40% Accelerated Depreciation (Sec 32 IT Act).'}
              </div>
              <div className="p-1.5 text-gray-700 leading-tight">
                2. Warranty &amp; Performance terms as per official manufacturer EPC contract.
              </div>
            </div>

            {/* Right Box: Company Signatory & Seal (6 Cols) */}
            <div className="col-span-6 p-2 flex flex-col justify-between items-center text-center">
              <div className="font-extrabold text-black text-[8.5pt] tracking-wider uppercase">
                FOR : {companyName}
              </div>

              {/* Rubber Stamp Image */}
              <div className="h-24 w-24 my-1 flex items-center justify-center">
                <img
                  src="/assets/srimaan_seal.png"
                  alt="Srimaan Solar Seal"
                  className="max-h-full max-w-full object-contain mix-blend-multiply opacity-95 rotate-[-5deg]"
                />
              </div>

              <div className="border-t border-black w-3/4 pt-0.5 text-center">
                <div className="font-bold text-black text-[8.5pt] uppercase">
                  {isInlineEditing ? (
                    <input
                      type="text"
                      value={signatoryName}
                      onChange={(e) => handleChange('signatoryName', e.target.value)}
                      className="w-full text-center font-bold uppercase border-b border-dashed border-amber-600 bg-amber-50/50 outline-none"
                    />
                  ) : (
                    signatoryName
                  )}
                </div>
                <div className="text-[7.5pt] text-gray-600 font-bold uppercase">
                  Authorised Signatory
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* ============================================================== */}
      {/* PAGE 2+ ANNEXURE A4 SHEET(S): PANEL & INVERTER SERIAL NUMBERS   */}
      {/* ============================================================== */}
      {annexurePages.map((chunk, pageIdx) => (
        <div
          key={`gst-serial-annexure-${pageIdx + 2}`}
          className="a4-preview-sheet mt-6 print:mt-0 p-6 sm:p-8 bg-white text-black font-sans relative overflow-hidden w-[210mm] min-h-[297mm] mx-auto shadow-lg flex flex-col justify-between"
        >
          <div className="border-[2px] border-black h-full flex flex-col p-0 overflow-hidden text-[9pt]">
            {/* Top Header */}
            <div className="py-1.5 px-3 border-b-2 border-black flex items-center justify-between bg-white">
              <span className="text-xs sm:text-sm font-black tracking-wider uppercase font-serif text-black">
                GST INVOICE — SOLAR EQUIPMENT SERIAL NUMBER ANNEXURE
              </span>
              <span className="text-[8pt] font-mono font-bold text-black">
                Page {pageIdx + 2} of {1 + annexurePages.length}
              </span>
            </div>

            {/* Reference Summary Header */}
            <div className="grid grid-cols-12 border-b-2 border-black bg-slate-50 text-[8pt]">
              <div className="col-span-6 p-2 border-r-2 border-black space-y-0.5">
                <div className="font-black text-[#c2410c] uppercase">{companyName}</div>
                <div className="font-bold text-black">
                  Customer: <span className="uppercase">{customerName}</span>
                </div>
                {consumerNo && (
                  <div className="font-mono font-bold text-black">
                    USC / Consumer No.: {consumerNo}
                  </div>
                )}
              </div>
              <div className="col-span-6 p-2 space-y-0.5">
                <div className="font-mono font-bold text-black">
                  Invoice No: {invoiceNo} &nbsp;|&nbsp; Dated: {invoiceDate}
                </div>
                <div className="font-semibold text-gray-800">
                  Modules: {moduleBrand} ({panelsCount} Nos)
                </div>
                <div className="font-semibold text-gray-800">
                  Inverter: {inverterBrand}
                </div>
              </div>
            </div>

            {/* Panel & Inverter Serial Numbers Grid */}
            <div className="flex-1 flex flex-col justify-start border-b-2 border-black">
              <div className="bg-slate-100 border-b border-black px-2.5 py-1 flex items-center justify-between text-[8pt] font-black uppercase tracking-wider text-black">
                <span>
                  SOLAR PANEL &amp; INVERTER SERIAL NUMBERS (S.NO. {chunk[0]?.sNo}–{chunk[chunk.length - 1]?.sNo})
                </span>
                <span className="font-mono text-[7.5pt] font-bold normal-case">
                  Total Recorded: {panelSerials.length} Panel{panelSerials.length === 1 ? '' : 's'}{inverterSerial ? ' + 1 Inverter' : ''}
                </span>
              </div>

              <table className="w-full border-collapse text-[7.5pt]">
                <thead>
                  <tr className="bg-white border-b border-black font-black text-black text-[7.5pt]">
                    <th className="py-1 px-1.5 text-center border-r border-black w-9">S.No</th>
                    <th className="py-1 px-1.5 text-left border-r border-black w-28">Equipment</th>
                    <th className="py-1 px-1.5 text-left border-r-2 border-black">Serial Number</th>
                    <th className="py-1 px-1.5 text-center border-r border-black w-9">S.No</th>
                    <th className="py-1 px-1.5 text-left border-r border-black w-28">Equipment</th>
                    <th className="py-1 px-1.5 text-left">Serial Number</th>
                  </tr>
                </thead>
                <tbody className="bg-white text-black">
                  {renderTwoColumnRows(chunk)}
                </tbody>
              </table>
            </div>

            {/* Continuation Signatory Footer */}
            <div className="p-2.5 flex items-center justify-between text-[8pt] bg-white">
              <div className="text-gray-700 font-medium">
                Certified true schedule of Solar PV Module &amp; Inverter serial numbers supplied against Invoice No. <strong className="font-mono text-black">{invoiceNo}</strong>.
              </div>
              <div className="text-center pr-4 flex flex-col items-center">
                <div className="font-extrabold text-black uppercase text-[8pt]">
                  FOR : {companyName}
                </div>
                <div className="h-20 w-20 my-0.5 flex items-center justify-center">
                  <img
                    src="/assets/srimaan_seal.png"
                    alt="Srimaan Solar Seal"
                    className="max-h-full max-w-full object-contain mix-blend-multiply opacity-95 rotate-[-5deg]"
                  />
                </div>
                <div className="border-t border-black pt-0.5 font-bold text-black uppercase text-[8pt]">
                  {signatoryName} (Authorised Signatory)
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
