/**
 * Dedicated 11-Slot Employee Upload Configuration grouped into 4 Sections.
 * Each slot maps automatically to one of the 10 backend parser categories
 * (Aadhaar Front and Aadhaar Back both feed the 'aadhaar' parser & aggregator).
 */

export const UPLOAD_SECTIONS = Object.freeze([
  {
    id: 'customer_documents',
    title: 'CUSTOMER DOCUMENTS',
    subtitle: 'Identity, installation service number, and site address proof',
    slots: [
      {
        slotId: 'electricity_bill',
        parserCategoryId: 'electricity_bill',
        label: 'Electricity Bill',
        description: 'Extracts USC No., customer name, site address, sanctioned load, phase & old meter.',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'electricity_bill'
      },
      {
        slotId: 'aadhaar_front',
        parserCategoryId: 'aadhaar',
        label: 'Aadhaar Card — Front',
        description: 'Supporting customer name verification (UID & DOB discarded automatically).',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'aadhaar_front'
      },
      {
        slotId: 'aadhaar_back',
        parserCategoryId: 'aadhaar',
        label: 'Aadhaar Card — Back',
        description: 'Supporting residential address & PIN verification (UID discarded automatically).',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'aadhaar_back'
      },
      {
        slotId: 'pan',
        parserCategoryId: 'pan',
        label: 'PAN Card',
        description: 'Supporting customer name cross-check (PAN number is discarded).',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'pan'
      }
    ]
  },
  {
    id: 'approval_documents',
    title: 'APPROVAL DOCUMENTS',
    subtitle: 'DISCOM feasibility registration and inspection records',
    slots: [
      {
        slotId: 'feasibility',
        parserCategoryId: 'feasibility',
        label: 'Feasibility',
        description: 'Extracts feasibility registration number, approval date & reference status.',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'feasibility'
      },
      {
        slotId: 'feasibility_report',
        parserCategoryId: 'feasibility_report',
        label: 'Feasibility Report',
        description: 'Extracts DISCOM section/sub-division, pole/feeder & technical feasibility details.',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'feasibility_report'
      }
    ]
  },
  {
    id: 'equipment_documents',
    title: 'EQUIPMENT DOCUMENTS',
    subtitle: 'Solar DCR module labels, inverter nameplate, and bi-directional net meter',
    slots: [
      {
        slotId: 'dcr_numbers',
        parserCategoryId: 'dcr_numbers',
        label: 'DCR Numbers',
        description: 'Upload one or more panel label photos or PDFs to extract & deduplicate serials.',
        buttonLabel: '+ Upload Files',
        multiple: true,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF (Multi-file)',
        iconKey: 'dcr_numbers'
      },
      {
        slotId: 'inverter_number',
        parserCategoryId: 'inverter_number',
        label: 'Inverter Number',
        description: 'Extracts inverter make, model, serial number, capacity & AC/DC voltage ratings.',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'inverter_number'
      },
      {
        slotId: 'net_meter',
        parserCategoryId: 'net_meter',
        label: 'Net Meter Number',
        description: 'Extracts new net meter make, serial number & capacity for DISCOM reporting.',
        buttonLabel: '+ Upload File',
        multiple: false,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF',
        iconKey: 'net_meter'
      }
    ]
  },
  {
    id: 'installation_documents',
    title: 'INSTALLATION DOCUMENTS',
    subtitle: 'Site installation photos and GPS geo-tagged commissioning images',
    slots: [
      {
        slotId: 'installation_photo',
        parserCategoryId: 'installation_photo',
        label: 'Installation Photo',
        description: 'Attached in session preview and extracts EXIF GPS coordinates or printed watermark lat/long & timestamp.',
        buttonLabel: '+ Upload Photos',
        multiple: true,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP (Images only)',
        iconKey: 'installation_photo'
      },
      {
        slotId: 'geo_tagged_photo',
        parserCategoryId: 'geo_tagged_photo',
        label: 'Geo-Tagged Photo',
        description: 'Reads EXIF GPS coordinates or printed watermark lat/long & capture timestamp.',
        buttonLabel: '+ Upload Photos',
        multiple: true,
        requiresOcr: true,
        supportedFormatsText: 'JPG, JPEG, PNG, WEBP, PDF (Multi-photo)',
        iconKey: 'geo_tagged_photo'
      }
    ]
  }
]);

export const ALL_UPLOAD_SLOTS = Object.freeze(
  UPLOAD_SECTIONS.flatMap((section) =>
    section.slots.map((slot) => ({
      ...slot,
      sectionId: section.id,
      sectionTitle: section.title
    }))
  )
);
