import { config } from "dotenv";
config({ path: "../../.env" });
import { hashSync } from "bcryptjs";
import { createDb } from "./index.js";
import {
  tenants,
  users,
  manufacturers,
  products,
  orders,
  orderItems,
  rmas,
  rmaItems,
  warrantyClaims,
  vendorCredits,
  activityLog,
} from "./schema/index.js";

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function dateStr(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0]!;
}

async function seed() {
  const db = createDb(process.env.DATABASE_URL!);
  const passwordHash = hashSync("demo1234", 10);

  console.log("Seeding database...\n");

  // ── Tenant ──────────────────────────────────────────────
  const [tenant] = await db
    .insert(tenants)
    .values({
      name: "Rocky Mountain HVAC Supply",
      slug: "rocky-mountain",
      settings: {
        returnWindowDays: 30,
        requirePhotos: true,
        autoApproveUnder: 500,
        branding: { primaryColor: "#1e40af", logo: "/logos/rocky-mountain.svg" },
      },
    })
    .returning();
  const tid = tenant!.id;
  console.log(`✓ Tenant: ${tenant!.name} (${tenant!.slug})`);

  // ── Users ───────────────────────────────────────────────
  const [admin, csr, customer] = await db
    .insert(users)
    .values([
      {
        tenantId: tid,
        email: "admin@rocky.test",
        name: "Sarah Chen",
        role: "admin" as const,
        passwordHash,
      },
      {
        tenantId: tid,
        email: "csr@rocky.test",
        name: "Mike Torres",
        role: "csr" as const,
        passwordHash,
      },
      {
        tenantId: tid,
        email: "customer@rocky.test",
        name: "Jim's Plumbing LLC",
        role: "customer" as const,
        passwordHash,
      },
    ])
    .returning();
  console.log(`✓ Users: ${admin!.name}, ${csr!.name}, ${customer!.name}`);

  // ── Manufacturers ───────────────────────────────────────
  const [rheem, carrier, watts] = await db
    .insert(manufacturers)
    .values([
      {
        tenantId: tid,
        name: "Rheem Manufacturing",
        code: "RHM",
        contactEmail: "warranty@rheem.example.com",
        warrantyPolicies: {
          "water-heater": { months: 24 },
          "tankless-heater": { months: 24 },
        },
      },
      {
        tenantId: tid,
        name: "Carrier Global",
        code: "CRR",
        contactEmail: "claims@carrier.example.com",
        warrantyPolicies: {
          "ac-unit": { months: 12 },
          compressor: { months: 12 },
          "air-handler": { months: 12 },
        },
      },
      {
        tenantId: tid,
        name: "Watts Water Technologies",
        code: "WTS",
        contactEmail: "returns@watts.example.com",
        warrantyPolicies: {
          valve: { months: 18 },
          regulator: { months: 18 },
        },
      },
    ])
    .returning();
  console.log(
    `✓ Manufacturers: ${rheem!.name}, ${carrier!.name}, ${watts!.name}`,
  );

  // ── Products ────────────────────────────────────────────
  const productRows = await db
    .insert(products)
    .values([
      // Rheem
      {
        tenantId: tid,
        manufacturerId: rheem!.id,
        sku: "RHM-WH-50G",
        name: "50-Gal Gas Water Heater",
        category: "water-heater",
        warrantyMonths: 24,
        unitPrice: "849.99",
      },
      {
        tenantId: tid,
        manufacturerId: rheem!.id,
        sku: "RHM-WH-40E",
        name: "40-Gal Electric Water Heater",
        category: "water-heater",
        warrantyMonths: 24,
        unitPrice: "629.00",
      },
      {
        tenantId: tid,
        manufacturerId: rheem!.id,
        sku: "RHM-TL-199",
        name: "199K BTU Tankless Water Heater",
        category: "tankless-heater",
        warrantyMonths: 24,
        unitPrice: "1249.00",
      },
      // Carrier
      {
        tenantId: tid,
        manufacturerId: carrier!.id,
        sku: "CRR-AC-3T",
        name: "3-Ton Split AC Unit",
        category: "ac-unit",
        warrantyMonths: 12,
        unitPrice: "2399.00",
      },
      {
        tenantId: tid,
        manufacturerId: carrier!.id,
        sku: "CRR-CP-SCR",
        name: "Scroll Compressor 3-Phase",
        category: "compressor",
        warrantyMonths: 12,
        unitPrice: "1875.00",
      },
      {
        tenantId: tid,
        manufacturerId: carrier!.id,
        sku: "CRR-AH-2T",
        name: "2-Ton Air Handler",
        category: "air-handler",
        warrantyMonths: 12,
        unitPrice: "1150.00",
      },
      {
        tenantId: tid,
        manufacturerId: carrier!.id,
        sku: "CRR-TH-WIFI",
        name: "Wi-Fi Programmable Thermostat",
        category: "thermostat",
        warrantyMonths: 12,
        unitPrice: "189.99",
      },
      // Watts
      {
        tenantId: tid,
        manufacturerId: watts!.id,
        sku: "WTS-PRV-075",
        name: '3/4" Pressure Reducing Valve',
        category: "valve",
        warrantyMonths: 18,
        unitPrice: "64.50",
      },
      {
        tenantId: tid,
        manufacturerId: watts!.id,
        sku: "WTS-PRV-050",
        name: '1/2" Pressure Relief Valve',
        category: "valve",
        warrantyMonths: 18,
        unitPrice: "42.75",
      },
      {
        tenantId: tid,
        manufacturerId: watts!.id,
        sku: "WTS-BFP-100",
        name: '1" Backflow Preventer',
        category: "regulator",
        warrantyMonths: 18,
        unitPrice: "158.00",
      },
    ])
    .returning();
  const p = Object.fromEntries(productRows.map((r) => [r.sku, r]));
  console.log(`✓ Products: ${productRows.length} items`);

  // ── Orders ──────────────────────────────────────────────
  const orderRows = await db
    .insert(orders)
    .values([
      {
        tenantId: tid,
        orderNumber: "ORD-2025-0100",
        customerId: customer!.id,
        orderDate: dateStr(180),
        status: "fulfilled" as const,
      },
      {
        tenantId: tid,
        orderNumber: "ORD-2025-0147",
        customerId: customer!.id,
        orderDate: dateStr(120),
        status: "fulfilled" as const,
      },
      {
        tenantId: tid,
        orderNumber: "ORD-2025-0203",
        customerId: customer!.id,
        orderDate: dateStr(90),
        status: "fulfilled" as const,
      },
      {
        tenantId: tid,
        orderNumber: "ORD-2025-0289",
        customerId: customer!.id,
        orderDate: dateStr(45),
        status: "fulfilled" as const,
      },
      {
        tenantId: tid,
        orderNumber: "ORD-2025-0315",
        customerId: customer!.id,
        orderDate: dateStr(21),
        status: "fulfilled" as const,
      },
    ])
    .returning();
  const ord = Object.fromEntries(orderRows.map((r) => [r.orderNumber, r]));
  console.log(`✓ Orders: ${orderRows.length}`);

  // ── Order Items ─────────────────────────────────────────
  const orderItemRows = await db
    .insert(orderItems)
    .values([
      // ORD-0100: big HVAC job (6 months ago)
      {
        orderId: ord["ORD-2025-0100"]!.id,
        productId: p["CRR-AC-3T"]!.id,
        quantity: 2,
        unitPrice: "2399.00",
        serialNumber: "CRR-AC-2025-00441",
      },
      {
        orderId: ord["ORD-2025-0100"]!.id,
        productId: p["CRR-CP-SCR"]!.id,
        quantity: 1,
        unitPrice: "1875.00",
        serialNumber: "CRR-CP-2025-00228",
      },
      {
        orderId: ord["ORD-2025-0100"]!.id,
        productId: p["CRR-TH-WIFI"]!.id,
        quantity: 2,
        unitPrice: "189.99",
      },
      // ORD-0147: water heater install (4 months ago)
      {
        orderId: ord["ORD-2025-0147"]!.id,
        productId: p["RHM-WH-50G"]!.id,
        quantity: 1,
        unitPrice: "849.99",
        serialNumber: "RHM-WH-2025-01192",
      },
      {
        orderId: ord["ORD-2025-0147"]!.id,
        productId: p["WTS-PRV-075"]!.id,
        quantity: 2,
        unitPrice: "64.50",
      },
      {
        orderId: ord["ORD-2025-0147"]!.id,
        productId: p["WTS-PRV-050"]!.id,
        quantity: 1,
        unitPrice: "42.75",
      },
      // ORD-0203: tankless job (3 months ago)
      {
        orderId: ord["ORD-2025-0203"]!.id,
        productId: p["RHM-TL-199"]!.id,
        quantity: 1,
        unitPrice: "1249.00",
        serialNumber: "RHM-TL-2025-00387",
      },
      {
        orderId: ord["ORD-2025-0203"]!.id,
        productId: p["WTS-BFP-100"]!.id,
        quantity: 1,
        unitPrice: "158.00",
      },
      // ORD-0289: restocking (45 days ago)
      {
        orderId: ord["ORD-2025-0289"]!.id,
        productId: p["WTS-PRV-075"]!.id,
        quantity: 4,
        unitPrice: "64.50",
      },
      {
        orderId: ord["ORD-2025-0289"]!.id,
        productId: p["WTS-PRV-050"]!.id,
        quantity: 6,
        unitPrice: "42.75",
      },
      {
        orderId: ord["ORD-2025-0289"]!.id,
        productId: p["CRR-TH-WIFI"]!.id,
        quantity: 3,
        unitPrice: "189.99",
      },
      // ORD-0315: recent order (3 weeks ago)
      {
        orderId: ord["ORD-2025-0315"]!.id,
        productId: p["RHM-WH-40E"]!.id,
        quantity: 1,
        unitPrice: "629.00",
        serialNumber: "RHM-WH-2025-01580",
      },
      {
        orderId: ord["ORD-2025-0315"]!.id,
        productId: p["CRR-AH-2T"]!.id,
        quantity: 1,
        unitPrice: "1150.00",
        serialNumber: "CRR-AH-2025-00612",
      },
    ])
    .returning();

  // Index order items by a key we can look up
  const oiByProduct = new Map<string, (typeof orderItemRows)[number][]>();
  for (const oi of orderItemRows) {
    const key = oi.productId;
    if (!oiByProduct.has(key)) oiByProduct.set(key, []);
    oiByProduct.get(key)!.push(oi);
  }
  console.log(`✓ Order items: ${orderItemRows.length}`);

  // ── Helper: log an activity ─────────────────────────────
  async function log(
    tenantIdForLog: string,
    entityType: string,
    entityId: string,
    action: string,
    performedBy: string | null,
    metadata: Record<string, unknown>,
    createdAt?: Date,
  ) {
    await db.insert(activityLog).values({
      tenantId: tenantIdForLog,
      entityType,
      entityId,
      action,
      performedBy,
      metadata,
      ...(createdAt ? { createdAt } : {}),
    });
  }

  // ── RMA 1: draft ────────────────────────────────────────
  const [rma1] = await db
    .insert(rmas)
    .values({
      tenantId: tid,
      rmaNumber: "RMA-2025-0001",
      customerId: customer!.id,
      status: "draft",
      notes: "Thermostat display stopped working after power surge",
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    })
    .returning();

  await db.insert(rmaItems).values({
    rmaId: rma1!.id,
    orderItemId: oiByProduct.get(p["CRR-TH-WIFI"]!.id)?.[0]?.id,
    productId: p["CRR-TH-WIFI"]!.id,
    quantity: 1,
    reason: "defective",
    reasonDetail: "LCD display is blank, unresponsive to touch after power surge on job site",
  });

  await log(tid, "rma", rma1!.id, "created", customer!.id, {
    status: "draft",
  }, daysAgo(2));

  console.log(`✓ RMA-2025-0001: draft`);

  // ── RMA 2: under_review ─────────────────────────────────
  const [rma2] = await db
    .insert(rmas)
    .values({
      tenantId: tid,
      rmaNumber: "RMA-2025-0002",
      customerId: customer!.id,
      status: "under_review",
      submittedAt: daysAgo(5),
      notes: "Water heater leaking from bottom drain valve",
      createdAt: daysAgo(7),
      updatedAt: daysAgo(5),
    })
    .returning();

  await db.insert(rmaItems).values([
    {
      rmaId: rma2!.id,
      orderItemId: oiByProduct.get(p["RHM-WH-50G"]!.id)?.[0]?.id,
      productId: p["RHM-WH-50G"]!.id,
      quantity: 1,
      reason: "defective",
      reasonDetail: "Slow leak from drain valve, visible rust on bottom plate",
      imageUrls: [
        "/uploads/rma-2025-0002/leak-bottom.jpg",
        "/uploads/rma-2025-0002/rust-detail.jpg",
      ],
    },
    {
      rmaId: rma2!.id,
      orderItemId: oiByProduct.get(p["WTS-PRV-075"]!.id)?.[0]?.id,
      productId: p["WTS-PRV-075"]!.id,
      quantity: 1,
      reason: "defective",
      reasonDetail: "PRV weeping continuously, replaced with new unit on site",
      imageUrls: ["/uploads/rma-2025-0002/prv-weeping.jpg"],
    },
  ]);

  await log(tid, "rma", rma2!.id, "created", customer!.id, {
    status: "draft",
  }, daysAgo(7));
  await log(tid, "rma", rma2!.id, "status_changed", customer!.id, {
    oldStatus: "draft",
    newStatus: "submitted",
  }, daysAgo(5));
  await log(tid, "rma", rma2!.id, "status_changed", csr!.id, {
    oldStatus: "submitted",
    newStatus: "under_review",
    notes: "Reviewing photos — possible warranty claim for water heater",
  }, daysAgo(5));

  console.log(`✓ RMA-2025-0002: under_review`);

  // ── RMA 3: disposition_assigned ─────────────────────────
  const [rma3] = await db
    .insert(rmas)
    .values({
      tenantId: tid,
      rmaNumber: "RMA-2025-0003",
      customerId: customer!.id,
      status: "disposition_assigned",
      submittedAt: daysAgo(20),
      notes: "AC unit compressor failure and overstock valves from ORD-0289",
      createdAt: daysAgo(22),
      updatedAt: daysAgo(12),
    })
    .returning();

  await db.insert(rmaItems).values([
    {
      rmaId: rma3!.id,
      orderItemId: oiByProduct.get(p["CRR-CP-SCR"]!.id)?.[0]?.id,
      productId: p["CRR-CP-SCR"]!.id,
      quantity: 1,
      reason: "warranty_claim",
      reasonDetail: "Compressor seized after 5 months, unit throwing fault code E4",
      imageUrls: ["/uploads/rma-2025-0003/compressor-fault.jpg"],
      disposition: "return_to_vendor",
      dispositionAssignedBy: csr!.id,
      dispositionAssignedAt: daysAgo(12),
    },
    {
      rmaId: rma3!.id,
      orderItemId: oiByProduct.get(p["WTS-PRV-050"]!.id)?.[0]?.id,
      productId: p["WTS-PRV-050"]!.id,
      quantity: 4,
      reason: "overstock",
      reasonDetail: "Project cancelled, valves unopened in original packaging",
      disposition: "restock",
      dispositionAssignedBy: csr!.id,
      dispositionAssignedAt: daysAgo(12),
    },
  ]);

  await log(tid, "rma", rma3!.id, "created", customer!.id, {
    status: "draft",
  }, daysAgo(22));
  await log(tid, "rma", rma3!.id, "status_changed", customer!.id, {
    oldStatus: "draft",
    newStatus: "submitted",
  }, daysAgo(20));
  await log(tid, "rma", rma3!.id, "status_changed", csr!.id, {
    oldStatus: "submitted",
    newStatus: "under_review",
  }, daysAgo(18));
  await log(tid, "rma", rma3!.id, "status_changed", csr!.id, {
    oldStatus: "under_review",
    newStatus: "approved",
  }, daysAgo(16));
  await log(tid, "rma", rma3!.id, "status_changed", csr!.id, {
    oldStatus: "approved",
    newStatus: "receiving",
  }, daysAgo(14));
  await log(tid, "rma", rma3!.id, "status_changed", csr!.id, {
    oldStatus: "receiving",
    newStatus: "inspecting",
  }, daysAgo(13));
  await log(tid, "rma", rma3!.id, "disposition_assigned", csr!.id, {
    items: {
      compressor: "return_to_vendor",
      valves: "restock",
    },
  }, daysAgo(12));
  await log(tid, "rma", rma3!.id, "status_changed", csr!.id, {
    oldStatus: "inspecting",
    newStatus: "disposition_assigned",
  }, daysAgo(12));

  console.log(`✓ RMA-2025-0003: disposition_assigned`);

  // ── RMA 4: completed ────────────────────────────────────
  const [rma4] = await db
    .insert(rmas)
    .values({
      tenantId: tid,
      rmaNumber: "RMA-2025-0004",
      customerId: customer!.id,
      status: "completed",
      submittedAt: daysAgo(60),
      resolvedAt: daysAgo(30),
      notes: "Tankless water heater error code 11 — gas valve failure under warranty",
      createdAt: daysAgo(62),
      updatedAt: daysAgo(30),
    })
    .returning();

  const [rma4Item] = await db
    .insert(rmaItems)
    .values({
      rmaId: rma4!.id,
      orderItemId: oiByProduct.get(p["RHM-TL-199"]!.id)?.[0]?.id,
      productId: p["RHM-TL-199"]!.id,
      quantity: 1,
      reason: "warranty_claim",
      reasonDetail:
        "Error code 11 on display, gas valve not opening. Unit is 3 months old.",
      imageUrls: [
        "/uploads/rma-2025-0004/error-code-11.jpg",
        "/uploads/rma-2025-0004/unit-label.jpg",
      ],
      disposition: "return_to_vendor",
      dispositionAssignedBy: csr!.id,
      dispositionAssignedAt: daysAgo(45),
    })
    .returning();

  await log(tid, "rma", rma4!.id, "created", customer!.id, {
    status: "draft",
  }, daysAgo(62));
  await log(tid, "rma", rma4!.id, "status_changed", customer!.id, {
    oldStatus: "draft",
    newStatus: "submitted",
  }, daysAgo(60));
  await log(tid, "rma", rma4!.id, "status_changed", csr!.id, {
    oldStatus: "submitted",
    newStatus: "under_review",
  }, daysAgo(58));
  await log(tid, "rma", rma4!.id, "status_changed", csr!.id, {
    oldStatus: "under_review",
    newStatus: "approved",
  }, daysAgo(55));
  await log(tid, "rma", rma4!.id, "status_changed", csr!.id, {
    oldStatus: "approved",
    newStatus: "receiving",
  }, daysAgo(50));
  await log(tid, "rma", rma4!.id, "status_changed", csr!.id, {
    oldStatus: "receiving",
    newStatus: "inspecting",
  }, daysAgo(48));
  await log(tid, "rma", rma4!.id, "disposition_assigned", csr!.id, {
    disposition: "return_to_vendor",
    reason: "Gas valve failure under Rheem 24-month warranty",
  }, daysAgo(45));
  await log(tid, "rma", rma4!.id, "status_changed", csr!.id, {
    oldStatus: "inspecting",
    newStatus: "disposition_assigned",
  }, daysAgo(45));
  await log(tid, "rma", rma4!.id, "status_changed", admin!.id, {
    oldStatus: "disposition_assigned",
    newStatus: "completed",
    notes: "Warranty credit received from Rheem, replacement shipped to customer",
  }, daysAgo(30));

  console.log(`✓ RMA-2025-0004: completed`);

  // ── Warranty Claims ─────────────────────────────────────
  // Claim 1: vendor_approved (for RMA-4 tankless heater — resolved)
  const [wc1] = await db
    .insert(warrantyClaims)
    .values({
      tenantId: tid,
      rmaItemId: rma4Item!.id,
      manufacturerId: rheem!.id,
      claimNumber: "WC-2025-0001",
      status: "vendor_approved",
      vendorClaimRef: "RHM-CLM-2025-44819",
      expectedCreditAmount: "1249.00",
      actualCreditAmount: "1200.00",
      submittedAt: daysAgo(44),
      resolvedAt: daysAgo(32),
      createdAt: daysAgo(44),
      updatedAt: daysAgo(32),
    })
    .returning();

  await log(tid, "warranty_claim", wc1!.id, "created", csr!.id, {
    claimNumber: "WC-2025-0001",
    manufacturer: "Rheem",
  }, daysAgo(44));
  await log(tid, "warranty_claim", wc1!.id, "status_changed", csr!.id, {
    oldStatus: "pending",
    newStatus: "submitted_to_vendor",
  }, daysAgo(44));
  await log(tid, "warranty_claim", wc1!.id, "status_changed", admin!.id, {
    oldStatus: "submitted_to_vendor",
    newStatus: "vendor_approved",
    vendorRef: "RHM-CLM-2025-44819",
    creditAmount: "1200.00",
  }, daysAgo(32));

  // Query the compressor rmaItem from RMA-3 for claim 2
  const { eq, and } = await import("drizzle-orm");
  const compressorRmaItems = await db
    .select()
    .from(rmaItems)
    .where(
      and(
        eq(rmaItems.rmaId, rma3!.id),
        eq(rmaItems.productId, p["CRR-CP-SCR"]!.id),
      ),
    );
  const compressorRmaItem = compressorRmaItems[0]!;

  // Claim 2: pending (for RMA-3 compressor — still in progress)
  const [wc2] = await db
    .insert(warrantyClaims)
    .values({
      tenantId: tid,
      rmaItemId: compressorRmaItem.id,
      manufacturerId: carrier!.id,
      claimNumber: "WC-2025-0002",
      status: "pending",
      expectedCreditAmount: "1875.00",
      createdAt: daysAgo(11),
      updatedAt: daysAgo(11),
    })
    .returning();

  await log(tid, "warranty_claim", wc2!.id, "created", csr!.id, {
    claimNumber: "WC-2025-0002",
    manufacturer: "Carrier",
    notes: "Compressor seized under warranty, awaiting Carrier review",
  }, daysAgo(11));

  console.log(`✓ Warranty claims: WC-2025-0001 (vendor_approved), WC-2025-0002 (pending)`);

  // ── Vendor Credits ──────────────────────────────────────
  const [vc1] = await db
    .insert(vendorCredits)
    .values({
      tenantId: tid,
      warrantyClaimId: wc1!.id,
      manufacturerId: rheem!.id,
      creditType: "warranty",
      amount: "450.00",
      status: "confirmed",
      invoiceRef: "RHM-CR-2025-0891",
      dueDate: dateStr(-15),
      createdAt: daysAgo(30),
      updatedAt: daysAgo(30),
    })
    .returning();

  await log(tid, "vendor_credit", vc1!.id, "created", admin!.id, {
    amount: "450.00",
    manufacturer: "Rheem",
    status: "confirmed",
    invoiceRef: "RHM-CR-2025-0891",
  }, daysAgo(30));

  const [vc2] = await db
    .insert(vendorCredits)
    .values({
      tenantId: tid,
      warrantyClaimId: wc1!.id,
      manufacturerId: rheem!.id,
      creditType: "warranty",
      amount: "1200.00",
      status: "expected",
      dueDate: dateStr(-30),
      createdAt: daysAgo(32),
      updatedAt: daysAgo(32),
    })
    .returning();

  await log(tid, "vendor_credit", vc2!.id, "created", admin!.id, {
    amount: "1200.00",
    manufacturer: "Rheem",
    status: "expected",
    notes: "Full warranty credit for tankless unit, pending Rheem payment",
  }, daysAgo(32));

  console.log(`✓ Vendor credits: $450 (confirmed), $1,200 (expected)`);

  // ═══════════════════════════════════════════════════════════
  // TENANT 2: Midwest Plumbing Distributors
  // ═══════════════════════════════════════════════════════════
  console.log("\n── Tenant 2 ──────────────────────────────────\n");

  const [mwTenant] = await db
    .insert(tenants)
    .values({
      name: "Midwest Plumbing Distributors",
      slug: "midwest-plumbing",
      settings: {
        returnWindowDays: 45,
        requirePhotos: false,
        branding: { primaryColor: "#059669", logo: "/logos/midwest.svg" },
      },
    })
    .returning();
  const mwId = mwTenant!.id;
  console.log(`✓ Tenant: ${mwTenant!.name} (${mwTenant!.slug})`);

  // ── Midwest Users ────────────────────────────────────────
  const [mwAdmin, mwCsr, mwCustomer1, mwCustomer2] = await db
    .insert(users)
    .values([
      {
        tenantId: mwId,
        email: "admin@midwest.test",
        name: "Karen Mitchell",
        role: "admin" as const,
        passwordHash,
      },
      {
        tenantId: mwId,
        email: "csr@midwest.test",
        name: "Dave Rodriguez",
        role: "csr" as const,
        passwordHash,
      },
      {
        tenantId: mwId,
        email: "customer1@midwest.test",
        name: "Lakeside Mechanical",
        role: "customer" as const,
        passwordHash,
      },
      {
        tenantId: mwId,
        email: "customer2@midwest.test",
        name: "Prairie State Plumbing",
        role: "customer" as const,
        passwordHash,
      },
    ])
    .returning();
  console.log(
    `✓ Users: ${mwAdmin!.name}, ${mwCsr!.name}, ${mwCustomer1!.name}, ${mwCustomer2!.name}`,
  );

  // ── Midwest Manufacturers ────────────────────────────────
  const [moenMfg, aoSmith, inSinkErator] = await db
    .insert(manufacturers)
    .values([
      {
        tenantId: mwId,
        name: "Moen Inc.",
        code: "MOE",
        contactEmail: "warranty@moen.example.com",
        warrantyPolicies: { faucet: { months: 60 }, "shower-valve": { months: 60 } },
      },
      {
        tenantId: mwId,
        name: "A.O. Smith",
        code: "AOS",
        contactEmail: "claims@aosmith.example.com",
        warrantyPolicies: { "water-heater": { months: 72 }, boiler: { months: 24 } },
      },
      {
        tenantId: mwId,
        name: "InSinkErator",
        code: "ISE",
        contactEmail: "returns@insinkerator.example.com",
        warrantyPolicies: { "garbage-disposal": { months: 48 }, "hot-water-dispenser": { months: 24 } },
      },
    ])
    .returning();
  console.log(
    `✓ Manufacturers: ${moenMfg!.name}, ${aoSmith!.name}, ${inSinkErator!.name}`,
  );

  // ── Midwest Products ─────────────────────────────────────
  const mwProducts = await db
    .insert(products)
    .values([
      {
        tenantId: mwId,
        manufacturerId: moenMfg!.id,
        sku: "MOE-7594SRS",
        name: "Arbor Pull-Down Kitchen Faucet",
        category: "faucet",
        warrantyMonths: 60,
        unitPrice: "289.00",
      },
      {
        tenantId: mwId,
        manufacturerId: moenMfg!.id,
        sku: "MOE-T2152",
        name: 'Brantford Posi-Temp Shower Valve',
        category: "shower-valve",
        warrantyMonths: 60,
        unitPrice: "164.50",
      },
      {
        tenantId: mwId,
        manufacturerId: moenMfg!.id,
        sku: "MOE-6610ORB",
        name: "Brantford Two-Handle Bathroom Faucet",
        category: "faucet",
        warrantyMonths: 60,
        unitPrice: "195.00",
      },
      {
        tenantId: mwId,
        manufacturerId: aoSmith!.id,
        sku: "AOS-GPVL-50",
        name: "ProLine 50-Gal Power Vent Water Heater",
        category: "water-heater",
        warrantyMonths: 72,
        unitPrice: "1149.00",
      },
      {
        tenantId: mwId,
        manufacturerId: aoSmith!.id,
        sku: "AOS-ENS-50",
        name: "Voltex Hybrid Electric Heat Pump 50-Gal",
        category: "water-heater",
        warrantyMonths: 72,
        unitPrice: "1599.00",
      },
      {
        tenantId: mwId,
        manufacturerId: inSinkErator!.id,
        sku: "ISE-EVOL-EXCEL",
        name: "Evolution Excel 1HP Garbage Disposal",
        category: "garbage-disposal",
        warrantyMonths: 48,
        unitPrice: "329.00",
      },
      {
        tenantId: mwId,
        manufacturerId: inSinkErator!.id,
        sku: "ISE-EVOL-COMP",
        name: "Evolution Compact 3/4HP Garbage Disposal",
        category: "garbage-disposal",
        warrantyMonths: 48,
        unitPrice: "219.00",
      },
      {
        tenantId: mwId,
        manufacturerId: inSinkErator!.id,
        sku: "ISE-HWT-F1000S",
        name: "Instant Hot Water Dispenser",
        category: "hot-water-dispenser",
        warrantyMonths: 24,
        unitPrice: "249.00",
      },
    ])
    .returning();
  const mp = Object.fromEntries(mwProducts.map((r) => [r.sku, r]));
  console.log(`✓ Products: ${mwProducts.length} items`);

  // ── Midwest Orders ───────────────────────────────────────
  const mwOrders = await db
    .insert(orders)
    .values([
      {
        tenantId: mwId,
        orderNumber: "MW-ORD-5001",
        customerId: mwCustomer1!.id,
        orderDate: dateStr(90),
        status: "fulfilled" as const,
      },
      {
        tenantId: mwId,
        orderNumber: "MW-ORD-5002",
        customerId: mwCustomer1!.id,
        orderDate: dateStr(60),
        status: "fulfilled" as const,
      },
      {
        tenantId: mwId,
        orderNumber: "MW-ORD-5010",
        customerId: mwCustomer2!.id,
        orderDate: dateStr(45),
        status: "fulfilled" as const,
      },
    ])
    .returning();
  const mwOrd = Object.fromEntries(mwOrders.map((r) => [r.orderNumber, r]));
  console.log(`✓ Orders: ${mwOrders.length}`);

  // ── Midwest Order Items ──────────────────────────────────
  const mwOrderItems = await db
    .insert(orderItems)
    .values([
      // MW-ORD-5001: kitchen remodel
      {
        orderId: mwOrd["MW-ORD-5001"]!.id,
        productId: mp["MOE-7594SRS"]!.id,
        quantity: 1,
        unitPrice: "289.00",
        serialNumber: "MOE-KF-2025-08811",
      },
      {
        orderId: mwOrd["MW-ORD-5001"]!.id,
        productId: mp["ISE-EVOL-EXCEL"]!.id,
        quantity: 1,
        unitPrice: "329.00",
        serialNumber: "ISE-EX-2025-04422",
      },
      {
        orderId: mwOrd["MW-ORD-5001"]!.id,
        productId: mp["ISE-HWT-F1000S"]!.id,
        quantity: 1,
        unitPrice: "249.00",
      },
      // MW-ORD-5002: bathroom reno
      {
        orderId: mwOrd["MW-ORD-5002"]!.id,
        productId: mp["MOE-T2152"]!.id,
        quantity: 2,
        unitPrice: "164.50",
      },
      {
        orderId: mwOrd["MW-ORD-5002"]!.id,
        productId: mp["MOE-6610ORB"]!.id,
        quantity: 1,
        unitPrice: "195.00",
      },
      // MW-ORD-5010: water heater install
      {
        orderId: mwOrd["MW-ORD-5010"]!.id,
        productId: mp["AOS-ENS-50"]!.id,
        quantity: 1,
        unitPrice: "1599.00",
        serialNumber: "AOS-HE-2025-12039",
      },
      {
        orderId: mwOrd["MW-ORD-5010"]!.id,
        productId: mp["ISE-EVOL-COMP"]!.id,
        quantity: 2,
        unitPrice: "219.00",
      },
    ])
    .returning();
  console.log(`✓ Order items: ${mwOrderItems.length}`);

  // ── Midwest RMA 1: submitted (faucet defect) ─────────────
  const [mwRma1] = await db
    .insert(rmas)
    .values({
      tenantId: mwId,
      rmaNumber: "MW-RMA-2025-0001",
      customerId: mwCustomer1!.id,
      status: "submitted",
      submittedAt: daysAgo(3),
      notes: "Kitchen faucet handle loose and dripping, finish peeling on spout",
      createdAt: daysAgo(4),
      updatedAt: daysAgo(3),
    })
    .returning();

  await db.insert(rmaItems).values({
    rmaId: mwRma1!.id,
    orderItemId: mwOrderItems.find((oi) => oi.productId === mp["MOE-7594SRS"]!.id)?.id,
    productId: mp["MOE-7594SRS"]!.id,
    quantity: 1,
    reason: "defective",
    reasonDetail: "Handle wobbles even when tightened, chrome finish bubbling on the spout neck",
    imageUrls: ["/uploads/mw-rma-0001/faucet-handle.jpg", "/uploads/mw-rma-0001/finish-peel.jpg"],
  });

  await log(mwId, "rma", mwRma1!.id, "created", mwCustomer1!.id, { status: "draft" }, daysAgo(4));
  await log(mwId, "rma", mwRma1!.id, "status_changed", mwCustomer1!.id, {
    oldStatus: "draft", newStatus: "submitted",
  }, daysAgo(3));
  console.log(`✓ MW-RMA-2025-0001: submitted (Lakeside Mechanical — faucet defect)`);

  // ── Midwest RMA 2: approved (water heater warranty) ──────
  const [mwRma2] = await db
    .insert(rmas)
    .values({
      tenantId: mwId,
      rmaNumber: "MW-RMA-2025-0002",
      customerId: mwCustomer2!.id,
      status: "approved",
      submittedAt: daysAgo(14),
      notes: "Heat pump water heater error code — unit under 72-month warranty",
      createdAt: daysAgo(16),
      updatedAt: daysAgo(10),
    })
    .returning();

  const [mwRma2Item] = await db
    .insert(rmaItems)
    .values({
      rmaId: mwRma2!.id,
      orderItemId: mwOrderItems.find((oi) => oi.productId === mp["AOS-ENS-50"]!.id)?.id,
      productId: mp["AOS-ENS-50"]!.id,
      quantity: 1,
      reason: "warranty_claim",
      reasonDetail: "Error code F16 — compressor not engaging, unit only 2 months old",
      imageUrls: ["/uploads/mw-rma-0002/error-display.jpg"],
    })
    .returning();

  await log(mwId, "rma", mwRma2!.id, "created", mwCustomer2!.id, { status: "draft" }, daysAgo(16));
  await log(mwId, "rma", mwRma2!.id, "status_changed", mwCustomer2!.id, {
    oldStatus: "draft", newStatus: "submitted",
  }, daysAgo(14));
  await log(mwId, "rma", mwRma2!.id, "status_changed", mwCsr!.id, {
    oldStatus: "submitted", newStatus: "under_review",
  }, daysAgo(12));
  await log(mwId, "rma", mwRma2!.id, "status_changed", mwCsr!.id, {
    oldStatus: "under_review", newStatus: "approved",
    notes: "Verified under A.O. Smith 72-month warranty",
  }, daysAgo(10));
  console.log(`✓ MW-RMA-2025-0002: approved (Prairie State — heat pump warranty)`);

  // ── Midwest RMA 3: completed (overstock disposals) ───────
  const [mwRma3] = await db
    .insert(rmas)
    .values({
      tenantId: mwId,
      rmaNumber: "MW-RMA-2025-0003",
      customerId: mwCustomer1!.id,
      status: "completed",
      submittedAt: daysAgo(30),
      resolvedAt: daysAgo(20),
      notes: "Overstock from cancelled bathroom renovation — all items unopened",
      createdAt: daysAgo(32),
      updatedAt: daysAgo(20),
    })
    .returning();

  await db.insert(rmaItems).values([
    {
      rmaId: mwRma3!.id,
      orderItemId: mwOrderItems.find((oi) => oi.productId === mp["MOE-T2152"]!.id)?.id,
      productId: mp["MOE-T2152"]!.id,
      quantity: 2,
      reason: "overstock",
      reasonDetail: "Project cancelled, both valves in sealed packaging",
      disposition: "restock",
      dispositionAssignedBy: mwCsr!.id,
      dispositionAssignedAt: daysAgo(22),
    },
    {
      rmaId: mwRma3!.id,
      orderItemId: mwOrderItems.find((oi) => oi.productId === mp["MOE-6610ORB"]!.id)?.id,
      productId: mp["MOE-6610ORB"]!.id,
      quantity: 1,
      reason: "overstock",
      reasonDetail: "Unopened, customer chose different finish",
      disposition: "restock",
      dispositionAssignedBy: mwCsr!.id,
      dispositionAssignedAt: daysAgo(22),
    },
  ]);

  await log(mwId, "rma", mwRma3!.id, "created", mwCustomer1!.id, { status: "draft" }, daysAgo(32));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwCustomer1!.id, {
    oldStatus: "draft", newStatus: "submitted",
  }, daysAgo(30));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwCsr!.id, {
    oldStatus: "submitted", newStatus: "under_review",
  }, daysAgo(28));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwCsr!.id, {
    oldStatus: "under_review", newStatus: "approved",
  }, daysAgo(26));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwCsr!.id, {
    oldStatus: "approved", newStatus: "receiving",
  }, daysAgo(25));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwCsr!.id, {
    oldStatus: "receiving", newStatus: "inspecting",
  }, daysAgo(23));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwCsr!.id, {
    oldStatus: "inspecting", newStatus: "disposition_assigned",
  }, daysAgo(22));
  await log(mwId, "rma", mwRma3!.id, "status_changed", mwAdmin!.id, {
    oldStatus: "disposition_assigned", newStatus: "completed",
    notes: "All items restocked, customer account credited $524.00",
  }, daysAgo(20));
  console.log(`✓ MW-RMA-2025-0003: completed (Lakeside Mechanical — overstock restock)`);

  console.log("\n✓ Seed complete!\n");
  console.log("  Login credentials:");
  console.log("  ─────────────────────────────────────────────");
  console.log("  Rocky Mountain HVAC Supply (rocky-mountain):");
  console.log("    admin@rocky.test      / demo1234  (admin)");
  console.log("    csr@rocky.test        / demo1234  (csr)");
  console.log("    customer@rocky.test   / demo1234  (customer)");
  console.log("");
  console.log("  Midwest Plumbing Distributors (midwest-plumbing):");
  console.log("    admin@midwest.test    / demo1234  (admin)");
  console.log("    csr@midwest.test      / demo1234  (csr)");
  console.log("    customer1@midwest.test / demo1234  (customer)");
  console.log("    customer2@midwest.test / demo1234  (customer)");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
