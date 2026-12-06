/**
 * Seed script (idempotent).
 *   npm run seed        -> first admin (from SEED_ADMIN_* env), default settings, leave types
 *   npm run seed:demo   -> additionally a demo employee + sample categories
 */
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const { User, Setting, LeaveType, Category, Product, Customer, Supplier } = require('../models');

const DEMO = process.argv.includes('--demo');

const LEAVE_TYPES = [
  { name: 'Casual Leave', code: 'CL', annualQuota: 12, isPaid: true },
  { name: 'Sick Leave', code: 'SL', annualQuota: 6, isPaid: true },
  { name: 'Paid Leave', code: 'PL', annualQuota: 12, isPaid: true, carryForward: true },
  { name: 'Unpaid Leave', code: 'UL', annualQuota: 0, isPaid: false },
  { name: 'Half Day', code: 'HD', annualQuota: 0, isPaid: true, isHalfDay: true },
];

const CATEGORIES = [
  { name: 'Crystal Chandeliers', shortName: 'Chandeliers', slug: 'chandeliers', order: 1, isFeatured: true },
  { name: 'Pendant & Decorative Lights', shortName: 'Pendant Lights', slug: 'pendant-lights', order: 2, isFeatured: true },
  { name: 'Royal Wall Sconces', shortName: 'Wall Lights', slug: 'wall-lights', order: 3, isFeatured: true },
  { name: 'Table & Floor Lamps', shortName: 'Table & Floor', slug: 'table-floor-lamps', order: 4, isFeatured: true },
  { name: 'Track & Magnetic Lights', shortName: 'Magnetic Track', slug: 'track-magnetic', order: 5, isFeatured: true },
  { name: 'Outdoor & Architectural', shortName: 'Outdoor & Facade', slug: 'outdoor-architectural', order: 6, isFeatured: true },
];

async function seedAdmin() {
  const email = env.SEED_ADMIN_EMAIL.toLowerCase();
  if (!email || !env.SEED_ADMIN_PASSWORD) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env before seeding');
  }
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin already exists: ${email} (unchanged)`);
    return;
  }
  await User.create({
    name: env.SEED_ADMIN_NAME,
    email,
    phone: env.SEED_ADMIN_PHONE || undefined,
    passwordHash: await User.hashPassword(env.SEED_ADMIN_PASSWORD),
    role: 'admin',
    employeeCode: 'GSE-ADMIN',
    designation: 'Administrator',
    isActive: true,
  });
  console.log(`Admin created: ${email}`);
}

async function seedSettings() {
  const st = await Setting.get();
  const c = st.company || {};
  const set = {};
  // Fill company details from the owner's documents, only where still empty
  if (!c.gstin) set['company.gstin'] = '10CCSPK6392R2ZP';
  if (!c.pan) set['company.pan'] = 'CCSPK6392R';
  if (!c.name || c.name === 'Glam Sugga Enterprises') set['company.name'] = 'GLAM SUGGA ENTERPRISES';
  set['company.address'] = 'Boring Canal Road, Beside S.K. Puri Park, Patna - 800001, Bihar, India';
  set['company.phone'] = ['8295620112', '7274044919'];
  set['company.state'] = 'Bihar';
  set['company.stateCode'] = '10';
  // Bank details read from the owner's document. VERIFY in Settings: wrong details would misdirect payments.
  if (!c.bank || !c.bank.accountNumber) {
    set['company.bank'] = { name: 'ICICI Bank', accountName: 'GLAM SUGGA ENTERPRISES', accountNumber: '634905500601', ifsc: 'ICIC0006349' };
  }
  set['numbering.prefix'] = 'GSE';
  set['numbering.pad'] = 3;
  await Setting.updateOne({ key: 'main' }, { $set: set });
  console.log('Settings ready');
}

async function seedLeaveTypes() {
  for (const t of LEAVE_TYPES) {
    await LeaveType.updateOne({ code: t.code }, { $setOnInsert: t }, { upsert: true });
  }
  console.log(`Leave types ready (${LEAVE_TYPES.length})`);
}

/** Sample catalogue taken from the owner's Connplex purchase order: Outdoor / Indoor units + accessories. */
const R = (rupees) => Math.round(rupees * 100);
const HVAC = [
  { cat: ['Outdoor Units', 'outdoor-units', 1], items: [
    ['AJG108JATAH', 'AJG108JATAH - 12 HP - VC5', 245000], ['AJH162LELBH', 'AJH162LELBH - 18 HP - J4L', 320000], ['AJH108LELBH', 'AJH108LELBH - 12 HP - J4L', 245000]] },
  { cat: ['Indoor Units', 'indoor-units', 2], items: [
    ['AUXD18GALH', 'AUXD18GALH - 1.5 TR Regular Cassette Type IDU', 38000], ['AUXA36GALH', 'AUXA36GALH - 3.0 TR Regular Cassette Type IDU', 44000],
    ['AUXA45GALH', 'AUXA45GALH - 3.5 TR Regular Cassette Type IDU', 46500], ['AUXA54GALH', 'AUXA54GALH - 4.0 TR Regular Cassette Type IDU', 49500]] },
  { cat: ['Accessories', 'hvac-accessories', 3], items: [
    ['UTG-UGGA-W', 'UTG-UGGA-W - Grille kit (Regular Cassette)', 7900], ['UTP-AX054A', 'UTP-AX054A - Indoor Separation tube', 4300],
    ['UTP-AX090A', 'UTP-AX090A - Indoor Separation tube', 4300], ['UTP-AX180A', 'UTP-AX180A - Indoor Separation tube', 4300],
    ['UTP-AX567A', 'UTP-AX567A - Indoor Separation tube', 4300], ['UTY-LNHGZ1', 'UTY-LNHGZ1 - Cordless remote', 1500],
    ['UTY-LRHGB1', 'UTY-LRHGB1 - IR Receiver kit (Regular Cassette)', 2100]] },
];

async function seedCatalog() {
  let n = 0;
  for (const g of HVAC) {
    const [name, slug, order] = g.cat;
    await Category.updateOne({ slug }, { $setOnInsert: { name, shortName: name, slug, order: 10 + order, isActive: true, isFeatured: false } }, { upsert: true });
    const cat = await Category.findOne({ slug });
    for (const [sku, pname, price] of g.items) {
      const pslug = pname.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
      const r = await Product.updateOne(
        { sku },
        { $setOnInsert: { sku, name: pname, slug: pslug, category: cat._id, brand: 'Fujitsu General', unit: 'Nos', hsn: '8415', gstPercent: 18, price: R(price), mrp: R(price), stock: 0, isActive: true, showOnWebsite: false } },
        { upsert: true }
      );
      if (r.upsertedCount) n += 1;
    }
  }
  console.log(`Catalogue ready (${n} new products)`);

  await Supplier.updateOne(
    { name: 'HVAC INDIA PVT LTD, PATNA' },
    { $setOnInsert: { name: 'HVAC INDIA PVT LTD, PATNA', phone: '8295620112', gstin: '10CCSPK6392R2ZZ', address: { line1: 'Patna (Fujitsu General VRF - Authorised Channel)', city: 'Patna', state: 'Bihar', stateCode: '10' } } },
    { upsert: true }
  );
  await Customer.updateOne(
    { name: 'Connplex Cinema Limited' },
    { $setOnInsert: { name: 'Connplex Cinema Limited', phone: '7274044919', address: { line1: '2nd Floor, Vijay Heights, Opp Prema Kia Dasrath, Sipara', city: 'Patna', state: 'Bihar', stateCode: '10', pincode: '800002' } } },
    { upsert: true }
  );
  console.log('Sample supplier and customer ready');
}

async function seedDemo() {
  for (const c of CATEGORIES) {
    await Category.updateOne({ slug: c.slug }, { $setOnInsert: c }, { upsert: true });
  }
  console.log(`Categories ready (${CATEGORIES.length})`);

  const email = 'employee.demo@glamsugga.com';
  if (!(await User.findOne({ email }))) {
    await User.create({
      name: 'Demo Employee',
      email,
      phone: '9000000001',
      passwordHash: await User.hashPassword('Employee@12345'),
      role: 'employee',
      employeeCode: 'GSE-0001',
      designation: 'Showroom Executive',
      joiningDate: new Date(),
    });
    console.log(`Demo employee created: ${email} / Employee@12345`);
  }
}

async function main() {
  await connectDB();
  await seedAdmin();
  await seedSettings();
  await seedLeaveTypes();
  await seedCatalog();
  if (DEMO) await seedDemo();
  await mongoose.connection.close();
  console.log('Seed complete');
}

main().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
