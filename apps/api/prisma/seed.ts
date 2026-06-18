import { PrismaClient, UserRole, ScheduleClass, StorageCondition, PaymentMethod } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding pharmacy database...');

  const branch = await prisma.branch.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: {
      name: 'Main Pharmacy — Kampala',
      code: 'MAIN',
      address: 'Plot 12, Kampala Road, Kampala',
      phone: '+256700000001',
    },
  });

  const passwordHash = await bcrypt.hash('Admin@123', 10);

  const admin = await prisma.staff.upsert({
    where: { email: 'admin@pharmacy.ug' },
    update: {},
    create: {
      fullName: 'System Administrator',
      email: 'admin@pharmacy.ug',
      passwordHash,
      role: UserRole.ADMIN,
      branchId: branch.id,
      registrationNumber: 'ADM-001',
    },
  });

  const pharmacist = await prisma.staff.upsert({
    where: { email: 'pharmacist@pharmacy.ug' },
    update: {},
    create: {
      fullName: 'Dr. Sarah Nakato',
      email: 'pharmacist@pharmacy.ug',
      passwordHash,
      role: UserRole.PHARMACIST,
      branchId: branch.id,
      registrationNumber: 'PC/UG/12345',
      registrationExpiry: new Date('2027-12-31'),
    },
  });

  await prisma.staff.upsert({
    where: { email: 'cashier@pharmacy.ug' },
    update: {},
    create: {
      fullName: 'James Okello',
      email: 'cashier@pharmacy.ug',
      passwordHash,
      role: UserRole.CASHIER,
      branchId: branch.id,
    },
  });

  const categories = await Promise.all(
    ['Antibiotics', 'Analgesics', 'Antihypertensives', 'Antidiabetics', 'Vaccines', 'OTC'].map((name) =>
      prisma.productCategory.upsert({
        where: { name },
        update: {},
        create: { name },
      }),
    ),
  );

  const supplier = await prisma.supplier.upsert({
    where: { id: 'seed-supplier-1' },
    update: {},
    create: {
      id: 'seed-supplier-1',
      name: 'Quality Medicines Ltd',
      contactPerson: 'Peter Muwonge',
      email: 'orders@qualitymeds.ug',
      phone: '+256700000100',
      leadTimeDays: 5,
      creditTermsDays: 30,
      performanceScore: 4.8,
      isPreferred: true,
    },
  });

  const location = await prisma.stockLocation.create({
    data: { name: 'Main Store', branchId: branch.id, isDefault: true },
  });

  const products = [
    { name: 'Amoxicillin 500mg Capsules', genericName: 'Amoxicillin', sku: 'AMX-500', category: 'Antibiotics', price: 3500, rx: true, reorder: 20 },
    { name: 'Paracetamol 500mg Tablets', genericName: 'Paracetamol', sku: 'PCM-500', category: 'Analgesics', price: 500, rx: false, reorder: 100 },
    { name: 'Metformin 500mg Tablets', genericName: 'Metformin', sku: 'MET-500', category: 'Antidiabetics', price: 1200, rx: true, reorder: 30 },
    { name: 'Amlodipine 5mg Tablets', genericName: 'Amlodipine', sku: 'AML-5', category: 'Antihypertensives', price: 2000, rx: true, reorder: 25 },
    { name: 'Insulin Glargine 100IU/ml', genericName: 'Insulin Glargine', sku: 'INS-GLA', category: 'Antidiabetics', price: 85000, rx: true, reorder: 5, cold: true },
    { name: 'BCG Vaccine', genericName: 'BCG', sku: 'VAC-BCG', category: 'Vaccines', price: 15000, rx: true, reorder: 10, cold: true },
    { name: 'Morphine 10mg Tablets', genericName: 'Morphine', sku: 'MOR-10', category: 'Analgesics', price: 5000, rx: true, reorder: 5, schedule: ScheduleClass.SCHEDULE_II },
  ];

  for (const p of products) {
    const cat = categories.find((c) => c.name === p.category);
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        name: p.name,
        genericName: p.genericName,
        sku: p.sku,
        categoryId: cat?.id,
        supplierId: supplier.id,
        reorderLevel: p.reorder,
        reorderQuantity: p.reorder * 2,
        sellingPrice: p.price,
        requiresPrescription: p.rx,
        scheduleClass: (p as { schedule?: ScheduleClass }).schedule || ScheduleClass.NONE,
        storageCondition: p.cold ? StorageCondition.REFRIGERATED : StorageCondition.AMBIENT,
      },
    });

    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 1);

    await prisma.stockBatch.create({
      data: {
        productId: product.id,
        supplierId: supplier.id,
        locationId: location.id,
        batchNumber: `BATCH-${p.sku}-001`,
        expiryDate: expiry,
        quantityReceived: p.reorder * 3,
        quantityRemaining: p.reorder * 3,
        costPrice: p.price * 0.65,
      },
    });
  }

  const patient = await prisma.patient.create({
    data: {
      fullName: 'Grace Namukasa',
      dateOfBirth: new Date('1985-03-15'),
      sex: 'F',
      phoneNumber: '0772123456',
      nhifNumber: 'NHIF-12345678',
      chronicConditions: ['Diabetes Type 2', 'Hypertension'],
      knownAllergies: ['Penicillin'],
      nextOfKinName: 'John Namukasa',
      nextOfKinPhone: '0772987654',
      consentDate: new Date(),
      consentMethod: 'Written',
    },
  });

  const prescriber = await prisma.prescriber.create({
    data: { fullName: 'Dr. Moses Kato', licenseNo: 'MD/UG/9876', facility: 'Mulago Hospital' },
  });

  await prisma.prescription.create({
    data: {
      patientId: patient.id,
      prescriberId: prescriber.id,
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      isControlled: false,
      diagnosis: 'Type 2 Diabetes',
      items: {
        create: [
          { drugName: 'Metformin 500mg', dosage: '500mg', frequency: 'BD', quantityOrdered: 60, instructions: 'Take with meals' },
          { drugName: 'Amlodipine 5mg', dosage: '5mg', frequency: 'OD', quantityOrdered: 30, instructions: 'Take in the morning' },
        ],
      },
    },
  });

  await prisma.drugInteraction.create({
    data: {
      drugAId: (await prisma.product.findUnique({ where: { sku: 'MET-500' } }))!.id,
      drugBId: (await prisma.product.findUnique({ where: { sku: 'AML-5' } }))!.id,
      severity: 'MILD',
      description: 'Monitor blood pressure when combining Metformin with Amlodipine',
    },
  });

  await prisma.scheduledReport.create({
    data: {
      name: 'Weekly Management Report',
      reportType: 'MANAGEMENT_SUMMARY',
      schedule: '0 8 * * 1',
      recipients: ['manager@pharmacy.ug'],
    },
  });

  console.log('Seed complete!');
  console.log('Login: admin@pharmacy.ug / Admin@123');
  console.log('       pharmacist@pharmacy.ug / Admin@123');
  console.log('       cashier@pharmacy.ug / Admin@123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
