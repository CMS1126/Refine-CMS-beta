import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Wipe existing data in dependency order
  await prisma.payment.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.patientPackage.deleteMany();
  await prisma.patientNote.deleteMany();
  await prisma.package.deleteMany();
  await prisma.service.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.user.deleteMany();

  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@clinic.local";
  const adminPass = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";

  const [adminHash, staffHash] = await Promise.all([
    bcrypt.hash(adminPass, 12),
    bcrypt.hash("Staff@12345", 12),
  ]);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      name: "Clinic Admin",
      nameKm: "អ្នកគ្រប់គ្រងគ្លីនិក",
      passwordHash: adminHash,
      role: "ADMIN",
      phone: "+855 12 200 100",
      specialty: "Administration",
    },
  });

  const drDara = await prisma.user.create({
    data: {
      email: "dara.sok@clinic.local",
      name: "Dr. Dara Sok",
      nameKm: "វេជ្ជ. សុខ តារា",
      passwordHash: staffHash,
      role: "DOCTOR",
      phone: "+855 12 301 401",
      specialty: "Dermatology & Laser",
    },
  });

  const drSreymom = await prisma.user.create({
    data: {
      email: "sreymom.chan@clinic.local",
      name: "Dr. Sreymom Chan",
      nameKm: "វេជ្ជ. ចាន់ ស្រីមុំ",
      passwordHash: staffHash,
      role: "DOCTOR",
      phone: "+855 12 301 402",
      specialty: "Aesthetic Injectables",
    },
  });

  const sophea = await prisma.user.create({
    data: {
      email: "sophea.lim@clinic.local",
      name: "Sophea Lim",
      nameKm: "លឹម សុភា",
      passwordHash: staffHash,
      role: "THERAPIST",
      phone: "+855 17 445 201",
      specialty: "Facial & Skin Therapy",
    },
  });

  const bopha = await prisma.user.create({
    data: {
      email: "bopha.keo@clinic.local",
      name: "Bopha Keo",
      nameKm: "កែវ បុប្ផា",
      passwordHash: staffHash,
      role: "RECEPTION",
      phone: "+855 17 445 202",
      specialty: "Front Desk & Billing",
    },
  });

  const services = await Promise.all([
    prisma.service.create({
      data: {
        code: "SRV-001",
        name: "PicoSure Laser Toning",
        nameKm: "ឡាស៊ែរ PicoSure បំបាត់ស្នាម",
        category: "Laser",
        durationMin: 45,
        price: 180,
        description: "Pigmentation & melasma toning with minimal downtime.",
      },
    }),
    prisma.service.create({
      data: {
        code: "SRV-002",
        name: "HydraFacial Deep Cleanse",
        nameKm: "សម្អាតមុខ HydraFacial",
        category: "Facial",
        durationMin: 60,
        price: 95,
        description: "Multi-step vortex exfoliation, extraction, and hydration.",
      },
    }),
    prisma.service.create({
      data: {
        code: "SRV-003",
        name: "Botox Jawline & Forehead",
        nameKm: "ចាក់ Botox បន្តឹងស្បែក",
        category: "Injectables",
        durationMin: 30,
        price: 260,
        description: "Precision neuromodulator treatment by aesthetic physician.",
      },
    }),
    prisma.service.create({
      data: {
        code: "SRV-004",
        name: "HIFU Facial Lifting",
        nameKm: "លើកមុខ HIFU",
        category: "Lifting",
        durationMin: 75,
        price: 350,
        description: "Non-surgical SMAS ultrasound lifting and contouring.",
      },
    }),
    prisma.service.create({
      data: {
        code: "SRV-005",
        name: "PRP Skin Rejuvenation",
        nameKm: "ព្យាបាលស្បែក PRP",
        category: "Regenerative",
        durationMin: 60,
        price: 220,
        description: "Autologous platelet-rich plasma microneedling therapy.",
      },
    }),
    prisma.service.create({
      data: {
        code: "SRV-006",
        name: "Chemical Peel Brightening",
        nameKm: "លាបថ្នាំជម្រុះកោសិកាចាស់",
        category: "Facial",
        durationMin: 40,
        price: 75,
        description: "Gentle AHA/BHA brightening peel for radiant skin.",
      },
    }),
  ]);

  const [pkgGlow, pkgLaser] = await Promise.all([
    prisma.package.create({
      data: {
        code: "PKG-GLOW5",
        name: "Radiant Glow 5-Session Pack",
        nameKm: "កញ្ចប់ថែរក្សាស្បែកភ្លឺ ៥ ដង",
        description: "5 HydraFacial or Brightening Peel sessions",
        totalSessions: 5,
        price: 420,
        validityDays: 180,
      },
    }),
    prisma.package.create({
      data: {
        code: "PKG-PICO6",
        name: "Pico Laser 6-Session Pack",
        nameKm: "កញ្ចប់ឡាស៊ែរ Pico ៦ ដង",
        description: "6 PicoSure laser toning sessions",
        totalSessions: 6,
        price: 920,
        validityDays: 365,
      },
    }),
  ]);

  // 8 Cambodian patients
  const patientsData = [
    {
      code: "PT-1001",
      fullName: "Chanthou Meas",
      fullNameKm: "មាស ចន្ធូ",
      phone: "+855 12 811 201",
      email: "chanthou.m@example.com",
      gender: "FEMALE",
      skinType: "Combination",
      allergies: "None",
      address: "BKK1, Chamkar Mon, Phnom Penh",
      balance: 0,
    },
    {
      code: "PT-1002",
      fullName: "Vannak Pich",
      fullNameKm: "ពេជ្រ វណ្ណៈ",
      phone: "+855 17 922 304",
      email: "vannak.p@example.com",
      gender: "MALE",
      skinType: "Oily",
      allergies: "Salicylic acid sensitivity",
      address: "Toul Kork, Phnom Penh",
      balance: 120,
    },
    {
      code: "PT-1003",
      fullName: "Sreyneath Heng",
      fullNameKm: "ហេង ស្រីនាថ",
      phone: "+855 77 501 889",
      email: "sreyneath.h@example.com",
      gender: "FEMALE",
      skinType: "Dry / Sensitive",
      allergies: "Fragrance",
      address: "Daun Penh, Phnom Penh",
      balance: 0,
    },
    {
      code: "PT-1004",
      fullName: "Kosal Nhem",
      fullNameKm: "ញ៉ែម កុសល",
      phone: "+855 92 614 772",
      gender: "MALE",
      skinType: "Normal",
      address: "Sen Sok, Phnom Penh",
      balance: 180,
    },
    {
      code: "PT-1005",
      fullName: "Maly Touch",
      fullNameKm: "ទូច ម៉ាលី",
      phone: "+855 15 339 112",
      email: "maly.touch@example.com",
      gender: "FEMALE",
      skinType: "Combination",
      allergies: "Lidocaine (mild)",
      address: "Chroy Changvar, Phnom Penh",
      balance: 0,
    },
    {
      code: "PT-1006",
      fullName: "Ratanak Ouk",
      fullNameKm: "អ៊ុក រតនៈ",
      phone: "+855 89 774 510",
      gender: "FEMALE",
      skinType: "Oily / Acne-prone",
      address: "7 Makara, Phnom Penh",
      balance: 95,
    },
    {
      code: "PT-1007",
      fullName: "Pisey Vong",
      fullNameKm: "វង្ស ពិសី",
      phone: "+855 11 402 918",
      email: "pisey.v@example.com",
      gender: "FEMALE",
      skinType: "Dry",
      address: "Meanchey, Phnom Penh",
      balance: 0,
    },
    {
      code: "PT-1008",
      fullName: "Sovannara Kim",
      fullNameKm: "គឹម សុវណ្ណារ៉ា",
      phone: "+855 16 289 640",
      gender: "MALE",
      skinType: "Normal",
      address: "Russey Keo, Phnom Penh",
      balance: 0,
    },
  ];

  const patients = [];
  for (const p of patientsData) {
    patients.push(await prisma.patient.create({ data: p }));
  }

  // Patient notes & packages
  await prisma.patientNote.createMany({
    data: [
      {
        patientId: patients[0].id,
        authorId: drDara.id,
        content: "Responding well to PicoSure toning; apply SPF50 daily.",
      },
      {
        patientId: patients[1].id,
        authorId: sophea.id,
        content: "Avoid BHA peel due to salicylic acid sensitivity.",
      },
      {
        patientId: patients[2].id,
        authorId: drSreymom.id,
        content: "Scheduled follow-up for HIFU jawline review in 4 weeks.",
      },
    ],
  });

  await prisma.patientPackage.createMany({
    data: [
      {
        patientId: patients[0].id,
        packageId: pkgLaser.id,
        remainingSessions: 4,
        expiresAt: new Date(Date.now() + 180 * 86400000),
      },
      {
        patientId: patients[2].id,
        packageId: pkgGlow.id,
        remainingSessions: 3,
        expiresAt: new Date(Date.now() + 120 * 86400000),
      },
    ],
  });

  // Appointments (today & upcoming)
  const now = new Date();
  const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3600000);

  await prisma.appointment.createMany({
    data: [
      {
        patientId: patients[0].id,
        staffId: drDara.id,
        serviceId: services[0].id,
        scheduledAt: hoursFromNow(2),
        durationMin: 45,
        status: "CONFIRMED",
        room: "Laser Suite 1",
      },
      {
        patientId: patients[1].id,
        staffId: sophea.id,
        serviceId: services[1].id,
        scheduledAt: hoursFromNow(4),
        durationMin: 60,
        status: "CONFIRMED",
        room: "Facial Room A",
      },
      {
        patientId: patients[2].id,
        staffId: drSreymom.id,
        serviceId: services[3].id,
        scheduledAt: hoursFromNow(24),
        durationMin: 75,
        status: "PENDING",
        room: "Treatment Suite 2",
      },
      {
        patientId: patients[3].id,
        staffId: drDara.id,
        serviceId: services[0].id,
        scheduledAt: hoursFromNow(26),
        durationMin: 45,
        status: "CONFIRMED",
        room: "Laser Suite 1",
      },
      {
        patientId: patients[4].id,
        staffId: drSreymom.id,
        serviceId: services[2].id,
        scheduledAt: hoursFromNow(48),
        durationMin: 30,
        status: "CONFIRMED",
        room: "Consult Room 1",
      },
      {
        patientId: patients[5].id,
        staffId: sophea.id,
        serviceId: services[5].id,
        scheduledAt: hoursFromNow(-24),
        durationMin: 40,
        status: "COMPLETED",
        room: "Facial Room B",
      },
    ],
  });

  // Invoices & payments
  const inv1 = await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-0001",
      patientId: patients[0].id,
      subtotal: 180,
      discount: 0,
      total: 180,
      paidAmount: 180,
      status: "PAID",
      items: {
        create: [
          {
            serviceId: services[0].id,
            description: services[0].name,
            quantity: 1,
            unitPrice: 180,
            total: 180,
          },
        ],
      },
      payments: {
        create: [
          {
            amount: 180,
            method: "ABA",
            reference: "ABA-998120",
          },
        ],
      },
    },
  });

  const inv2 = await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-0002",
      patientId: patients[1].id,
      subtotal: 220,
      discount: 0,
      total: 220,
      paidAmount: 100,
      status: "PARTIAL",
      items: {
        create: [
          {
            serviceId: services[4].id,
            description: services[4].name,
            quantity: 1,
            unitPrice: 220,
            total: 220,
          },
        ],
      },
      payments: {
        create: [
          {
            amount: 100,
            method: "KHQR",
            reference: "KHQR-44102",
          },
        ],
      },
    },
  });

  await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-0003",
      patientId: patients[3].id,
      subtotal: 180,
      discount: 0,
      total: 180,
      paidAmount: 0,
      status: "UNPAID",
      items: {
        create: [
          {
            serviceId: services[0].id,
            description: services[0].name,
            quantity: 1,
            unitPrice: 180,
            total: 180,
          },
        ],
      },
    },
  });

  await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-0004",
      patientId: patients[5].id,
      subtotal: 95,
      discount: 0,
      total: 95,
      paidAmount: 0,
      status: "UNPAID",
      items: {
        create: [
          {
            serviceId: services[1].id,
            description: services[1].name,
            quantity: 1,
            unitPrice: 95,
            total: 95,
          },
        ],
      },
    },
  });

  // Inventory items
  await prisma.inventoryItem.createMany({
    data: [
      {
        sku: "SKU-HYD-01",
        name: "HydraFacial Activ-4 Serum",
        nameKm: "សេរ៉ូម HydraFacial Activ-4",
        category: "Consumables",
        quantity: 18,
        unit: "bottle",
        reorderLevel: 6,
        unitCost: 32,
        supplier: "Phnom Penh MedSupply",
      },
      {
        sku: "SKU-BOT-100",
        name: "Botulinum Toxin 100U Vial",
        nameKm: "ថ្នាំ Botox 100U",
        category: "Injectables",
        quantity: 4,
        unit: "vial",
        reorderLevel: 5,
        unitCost: 145,
        supplier: "Aesthetic Asia Co.",
      },
      {
        sku: "SKU-SPF-50",
        name: "Post-Laser Repair SPF50+ Cream",
        nameKm: "គ្រីមការពារកម្តៅថ្ងៃ SPF50+",
        category: "Skincare Retail",
        quantity: 26,
        unit: "tube",
        reorderLevel: 10,
        unitCost: 14,
        supplier: "DermaCare KH",
      },
      {
        sku: "SKU-NUM-10",
        name: "Topical Lidocaine Cream 10.56%",
        nameKm: "គ្រីមស្ពឹក Lidocaine",
        category: "Consumables",
        quantity: 3,
        unit: "jar",
        reorderLevel: 5,
        unitCost: 28,
        supplier: "Phnom Penh MedSupply",
      },
      {
        sku: "SKU-GLV-M",
        name: "Nitrile Exam Gloves (Medium)",
        nameKm: "ស្រោមដៃពេទ្យ Nitrile",
        category: "Medical Supplies",
        quantity: 42,
        unit: "box",
        reorderLevel: 15,
        unitCost: 6.5,
        supplier: "Cambodia MedLine",
      },
    ],
  });

  console.log("Seeded Clinic CMS:", {
    admin: admin.email,
    staff: 4,
    patients: patients.length,
    services: services.length,
    invoices: [inv1.invoiceNumber, inv2.invoiceNumber].length + 2,
    bopha: bopha.email,
  });
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
