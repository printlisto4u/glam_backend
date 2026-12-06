/**
 * Default quotation template: the fixed parts of the 4-page tender-style quotation.
 * Admin can edit every piece per quotation and "Save as default template" to replace this.
 *
 * Text may contain tokens, replaced when the PDF is generated:
 *  {product} {systemType} {docNo} {date} {dateSlash} {buyerName} {buyerGstin} {companyName} {companyGstin}
 *
 * General Terms & Conditions are intentionally NOT included. Users can add their own pages/tables.
 */
const COLS_PART_A = [
  { key: 'sn', label: 'Sr.' },
  { key: 'sku', label: 'Model No.' },
  { key: 'name', label: 'Description' },
  { key: 'qty', label: 'Qty' },
  { key: 'unit', label: 'Unit' },
  { key: 'rate', label: 'Unit Rate (\u20B9)' },
  { key: 'amount', label: 'Amount (\u20B9)' },
];

const COLS_PART_B = [
  { key: 'sn', label: 'Sr.' },
  { key: 'name', label: 'Scope of Work' },
  { key: 'qty', label: 'Qty' },
  { key: 'amount', label: 'Amount (\u20B9)' },
];

const DEFAULT_TEMPLATE = {
  subtitle: 'Capital Goods \u2013 Supply, Installation, Testing & Commissioning of {product} {systemType} Air-Conditioning System',
  productName: 'Fujitsu General VRF',
  systemType: 'Hot & Cold',
  introNote:
    'We are pleased to submit this Quotation to you for the supply, installation, testing and commissioning of the {product} {systemType} air-conditioning system detailed herein, against your enquiry referred below, at the prices and on the terms and conditions of this Quotation and its Annexure. Please acknowledge acceptance by signing the Customer\u2019s Acceptance at the end of this Quotation.',
  details: [
    { label: 'Quotation Type', value: 'Capital Goods (Supply + Installation)' },
    { label: 'Revision No.', value: 'R0 (Original)' },
    { label: 'Project', value: '{product} {systemType} System' },
    { label: 'Make', value: 'Fujitsu General' },
    { label: 'Price Basis', value: 'F.O.R. Project Site, Patna' },
    { label: 'Currency', value: 'Indian Rupees (INR)' },
  ],
  parts: [
    {
      code: 'A',
      title: 'Supply of {product} System \u2013 {systemType}',
      description: 'Outdoor units + indoor units + accessories',
      boqHeading: '2.1 Part A \u2013 Supply of Equipment ({product} System \u2013 {systemType})',
      summaryLabel: 'Equipment',
      hsn: '8415',
      lumpSum: false,
      columns: COLS_PART_A,
      totalLabel: 'Total for Equipment (Taxable Value)',
      grandLabel: 'Grand Total for Equipment \u2013 Part A',
      footnote: '* Quantities and model specifications are as per the approved BOQ. Any additional accessories or capacity changes will be billed as per actuals.',
    },
    {
      code: 'B',
      title: 'Low-Side Installation, Testing & Commissioning',
      description: 'Lump sum, inclusive of all taxes',
      boqHeading: '2.2 Part B \u2013 Low-Side Installation, Testing & Commissioning',
      summaryLabel: 'Low-Side Installation, Testing & Commissioning',
      hsn: '9954',
      lumpSum: true,
      columns: COLS_PART_B,
      totalLabel: '',
      grandLabel: 'Total \u2013 Part B (Lump Sum, inclusive of all taxes)',
      footnote: 'Copper piping, duct work and grilles/diffusers are lump-sum items. Final routing and quantities shall be as per the drawings approved by the Buyer; no extra claim shall be admissible for the scope described above.',
    },
  ],
  sections: [
    {
      type: 'table',
      title: '',
      columns: [
        { label: '#', align: 'center', weight: 0.4 },
        { label: 'Reference Document', align: 'left', weight: 3 },
        { label: 'Enquiry / Offer Reference', align: 'left', weight: 2 },
        { label: 'Annexure', align: 'center', weight: 1 },
      ],
      rows: [['1', 'Techno-commercial offer \u2013 {product} {systemType} System', '', 'Annexure 1']],
    },
    { type: 'summary', title: '', note: 'Prices are firm, F.O.R. project site, inclusive of packing, freight, transit insurance and unloading at site.' },
    { type: 'priceSchedule', title: '1. PRICE SCHEDULE', note: '* HSN/SAC indicative; the correct HSN/SAC and applicable GST rate will be stated on each tax invoice.' },
    { type: 'boq', title: '2. BILL OF QUANTITIES & RATES' },
    {
      type: 'clauses',
      title: '3. COMMERCIAL TERMS',
      rows: [
        { label: '3.1 Price', text: 'Firm and fixed until completion of the order, F.O.R. project site, inclusive of packing, freight, transit insurance, loading and unloading at site. No escalation shall be payable on any account.' },
        { label: '3.2 Taxes', text: 'Part A: CGST @ 9% + SGST @ 9% as shown. Part B: lump sum inclusive of all taxes. Any statutory change in GST rates within the contractual completion period shall be to the Buyer\u2019s account against documentary evidence. The Vendor shall file its GST returns on time; any input tax credit loss due to the Vendor\u2019s default shall be recoverable from the Vendor. TDS, if applicable, shall be deducted as per law.' },
        { label: '3.3 Delivery', text: 'Complete Part A equipment to be delivered at site within 4 weeks of receipt of the order and receipt of 100% advance payment. Time is of the essence of the contract.' },
        { label: '3.4 Installation & Commissioning', text: 'Part B work to begin within 7 days of site readiness and receipt of advance, and be completed, including testing and commissioning, within 6 weeks of equipment delivery.' },
        { label: '3.5 Payment Terms', text: '100% payment in advance along with the order, as per agreed terms, by RTGS/NEFT to the Vendor\u2019s bank account stated in Clause 6, against the documents listed in Clause 5.' },
        { label: '3.6 Warranty', text: 'Complete system: 12 months from the date of commissioning or 18 months from the date of supply, whichever is earlier, against defects in design, material and workmanship. Compressor warranty as per the manufacturer\u2019s standard policy; warranty cards to be registered in the Buyer\u2019s name. Installation work (piping, brazing, insulation, ducting) warranted against leakage and workmanship defects for 12 months from commissioning.' },
        { label: '3.7 After-Sales Service', text: 'Free service during the warranty period, including periodic preventive maintenance at least once every quarter. Breakdown response within 24 hours of complaint.' },
        { label: '3.8 Contact for this order', text: 'Commercial: {companyName}, +91 82956220112 / +91 7274044919. Site: Site In-charge, +91 7274044919.' },
      ],
    },
    {
      type: 'table',
      title: '4. SCOPE & RESPONSIBILITY MATRIX',
      columns: [
        { label: '#', align: 'center', weight: 0.4 },
        { label: 'Activity', align: 'left', weight: 5 },
        { label: '{companyName} (Vendor)', align: 'center', weight: 1.4 },
        { label: '{buyerName} (Buyer)', align: 'center', weight: 1.4 },
      ],
      rows: [
        ['1', 'Supply of outdoor units, indoor units and accessories as per BOQ', 'Yes', '-'],
        ['2', 'Transportation, transit insurance and unloading at site', 'Yes', '-'],
        ['3', 'Safe storage space at site', '-', 'Yes'],
        ['4', 'Copper piping, fittings, insulation and brazing', 'Yes', '-'],
        ['5', 'Duct work, aluminium-coated grilles, diffusers and canvassing', 'Yes', '-'],
        ['6', 'Ancillary work for installation', 'Yes', '-'],
        ['7', 'Pressure test, vacuuming, leak test and refrigerant top-up', 'Yes', '-'],
        ['8', 'ODU structure / mounting platform', '-', 'Yes'],
        ['9', 'Civil work (core cutting, chasing, masonry, making good)', '-', 'Yes'],
        ['10', 'Incoming power supply up to IDUs and ODUs, and electrical work', '-', 'Yes'],
        ['11', 'Testing & commissioning of the complete system', 'Yes', '-'],
        ['12', 'Training of Buyer\u2019s staff on operation and maintenance', 'Yes', '-'],
        ['13', 'As-built drawings, O&M manuals and warranty cards', 'Yes', '-'],
        ['14', 'Free service and preventive maintenance during warranty', 'Yes', '-'],
      ],
      note: 'The Vendor shall give the Buyer, in writing and within 7 days of order acceptance, the power requirement, ODU structure loads and other requirements, so that the Buyer\u2019s scope can be completed in time.',
    },
    {
      type: 'bullets',
      title: '5. DOCUMENTS TO ACCOMPANY EACH DISPATCH / INVOICE',
      items: [
        'Tax invoice quoting this Quotation number, HSN/SAC code and GST rate, in the name of {buyerName}, GSTIN {buyerGstin}.',
        'E-way bill, delivery challan and Lorry Receipt (LR) with vehicle number.',
        'Packing list with model numbers and serial numbers of all ODUs and IDUs.',
        'Manufacturer\u2019s warranty cards and test certificates.',
        'Testing & commissioning report, pressure/leak test records and as-built drawings (with the Part B commissioning invoice).',
        'O&M manuals and a list of recommended spares.',
      ],
    },
    { type: 'bank', title: '6. BANK DETAILS', note: 'Any change in the above bank details shall be acted upon only on receipt of a written request on the Vendor\u2019s letterhead, signed by its authorised signatory and confirmed by telephone.' },
    {
      type: 'bullets',
      title: '7. ENCLOSURES',
      items: ['Annexure 1 \u2013 Technical offer / specification sheet'],
    },
    {
      type: 'authorisation',
      title: 'AUTHORISATION FOR {companyName}',
      signers: [
        { role: 'Prepared by', dept: 'Purchase', name: 'Shubham Priyadarshi', date: '{dateSlash}' },
        { role: 'Checked by', dept: 'Accounts & Finance', name: 'Shivam Singh', date: '{dateSlash}' },
        { role: 'Approved by', dept: 'Director / Authorised Signatory', name: 'Glam Sugga Enterprises', date: '{dateSlash}' },
      ],
    },
    {
      type: 'acceptance',
      title: 'CUSTOMER\u2019S ACCEPTANCE',
      body: 'We, {buyerName}, hereby accept this Quotation No. {docNo} dated {date} together with all its terms, conditions and annexure.',
    },
  ],
};

module.exports = { DEFAULT_TEMPLATE, COLS_PART_A, COLS_PART_B };
