#!/usr/bin/env node
import { config } from "dotenv";
config({ path: "../../.env" });

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createDb } from "@continuum/db";
import {
  tenants,
  users,
  rmas,
  rmaItems,
  products,
  manufacturers,
  orders,
  orderItems,
  warrantyClaims,
  vendorCredits,
  activityLog,
} from "@continuum/db";
import {
  RmaStatus,
  RMA_TRANSITIONS,
  getStatusLabel,
  REASON_LABELS,
  DISPOSITION_LABELS,
  WARRANTY_CLAIM_STATUS_LABELS,
  CREDIT_STATUS_LABELS,
  CREDIT_TYPE_LABELS,
} from "@continuum/shared";
import {
  eq,
  and,
  desc,
  count,
  sum,
  avg,
  sql,
  ilike,
  isNotNull,
  gte,
} from "drizzle-orm";

// ── DB connection ────────────────────────────────────────

const db = createDb(process.env.DATABASE_URL!);

// ── Tenant resolution helper ─────────────────────────────

async function resolveTenant(slug: string) {
  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, slug));
  return tenant ?? null;
}

// ── MCP Server ───────────────────────────────────────────

const server = new McpServer({
  name: "continuum-logistics",
  version: "0.1.0",
});

// ═══════════════════════════════════════════════════════════
// TOOLS
// ═══════════════════════════════════════════════════════════

// 1. search_rmas ──────────────────────────────────────────

server.tool(
  "search_rmas",
  "Search Return Merchandise Authorizations (RMAs) for a tenant. Returns a list of returns with status, customer name, item count, and dates. Use this to find open returns, filter by status, or look up a specific RMA by number.",
  {
    tenantSlug: z.string().describe("Tenant subdomain slug, e.g. 'rocky-mountain'"),
    status: z.string().optional().describe("Filter by RMA status: draft, submitted, under_review, approved, receiving, inspecting, disposition_assigned, completed, rejected, cancelled"),
    customerName: z.string().optional().describe("Filter by customer name (partial match)"),
    rmaNumber: z.string().optional().describe("Filter by exact RMA number, e.g. 'RMA-2025-0003'"),
    limit: z.number().optional().default(20).describe("Max results to return"),
  },
  async ({ tenantSlug, status, customerName, rmaNumber, limit }) => {
    const tenant = await resolveTenant(tenantSlug);
    if (!tenant) return { content: [{ type: "text" as const, text: `Tenant "${tenantSlug}" not found.` }] };

    const conditions = [eq(rmas.tenantId, tenant.id)];
    if (status) conditions.push(eq(rmas.status, status as never));
    if (rmaNumber) conditions.push(eq(rmas.rmaNumber, rmaNumber));
    if (customerName) conditions.push(ilike(users.name, `%${customerName}%`));

    const rows = await db
      .select({
        rmaNumber: rmas.rmaNumber,
        status: rmas.status,
        customerName: users.name,
        customerEmail: users.email,
        notes: rmas.notes,
        submittedAt: rmas.submittedAt,
        resolvedAt: rmas.resolvedAt,
        createdAt: rmas.createdAt,
        itemCount: count(rmaItems.id),
      })
      .from(rmas)
      .innerJoin(users, eq(rmas.customerId, users.id))
      .leftJoin(rmaItems, eq(rmaItems.rmaId, rmas.id))
      .where(and(...conditions))
      .groupBy(rmas.id, users.name, users.email)
      .orderBy(desc(rmas.createdAt))
      .limit(limit);

    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify({ tenant: tenant.name, rmaCount: rows.length, rmas: rows }, null, 2),
      }],
    };
  },
);

// 2. get_rma_details ──────────────────────────────────────

server.tool(
  "get_rma_details",
  "Get full details of a specific RMA including all items, their dispositions, linked warranty claims, and the complete activity timeline. Use this when you need the complete picture of a single return.",
  {
    tenantSlug: z.string().describe("Tenant subdomain slug"),
    rmaNumber: z.string().describe("RMA number, e.g. 'RMA-2025-0003'"),
  },
  async ({ tenantSlug, rmaNumber }) => {
    const tenant = await resolveTenant(tenantSlug);
    if (!tenant) return { content: [{ type: "text" as const, text: `Tenant "${tenantSlug}" not found.` }] };

    const [rma] = await db
      .select()
      .from(rmas)
      .where(and(eq(rmas.tenantId, tenant.id), eq(rmas.rmaNumber, rmaNumber)));

    if (!rma) return { content: [{ type: "text" as const, text: `RMA "${rmaNumber}" not found.` }] };

    const [items, customer, activity, claims] = await Promise.all([
      db
        .select({
          productName: products.name,
          productSku: products.sku,
          manufacturerName: manufacturers.name,
          quantity: rmaItems.quantity,
          reason: rmaItems.reason,
          reasonDetail: rmaItems.reasonDetail,
          disposition: rmaItems.disposition,
          serialNumber: orderItems.serialNumber,
          orderNumber: orders.orderNumber,
        })
        .from(rmaItems)
        .innerJoin(products, eq(rmaItems.productId, products.id))
        .innerJoin(manufacturers, eq(products.manufacturerId, manufacturers.id))
        .leftJoin(orderItems, eq(rmaItems.orderItemId, orderItems.id))
        .leftJoin(orders, eq(orderItems.orderId, orders.id))
        .where(eq(rmaItems.rmaId, rma.id)),
      db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, rma.customerId)).then((r) => r[0]),
      db
        .select({
          action: activityLog.action,
          metadata: activityLog.metadata,
          createdAt: activityLog.createdAt,
          performedBy: users.name,
        })
        .from(activityLog)
        .leftJoin(users, eq(activityLog.performedBy, users.id))
        .where(and(eq(activityLog.entityType, "rma"), eq(activityLog.entityId, rma.id)))
        .orderBy(desc(activityLog.createdAt)),
      db
        .select({
          claimNumber: warrantyClaims.claimNumber,
          status: warrantyClaims.status,
          manufacturerName: manufacturers.name,
          expectedCredit: warrantyClaims.expectedCreditAmount,
          actualCredit: warrantyClaims.actualCreditAmount,
        })
        .from(warrantyClaims)
        .innerJoin(manufacturers, eq(warrantyClaims.manufacturerId, manufacturers.id))
        .innerJoin(rmaItems, eq(warrantyClaims.rmaItemId, rmaItems.id))
        .where(eq(rmaItems.rmaId, rma.id)),
    ]);

    const result = {
      tenant: tenant.name,
      rmaNumber: rma.rmaNumber,
      status: rma.status,
      statusLabel: getStatusLabel(rma.status as never),
      customer,
      notes: rma.notes,
      submittedAt: rma.submittedAt,
      resolvedAt: rma.resolvedAt,
      createdAt: rma.createdAt,
      items,
      warrantyClaims: claims,
      activityTimeline: activity,
    };

    return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
  },
);

// 3. get_warranty_claims ──────────────────────────────────

server.tool(
  "get_warranty_claims",
  "Get warranty claims for a tenant, optionally filtered by status or manufacturer. Returns claim details with manufacturer, product, RMA reference, expected and actual credit amounts.",
  {
    tenantSlug: z.string().describe("Tenant subdomain slug"),
    status: z.string().optional().describe("Filter: pending, submitted_to_vendor, vendor_approved, vendor_denied, credit_received"),
    manufacturerName: z.string().optional().describe("Filter by manufacturer name (partial match)"),
  },
  async ({ tenantSlug, status, manufacturerName }) => {
    const tenant = await resolveTenant(tenantSlug);
    if (!tenant) return { content: [{ type: "text" as const, text: `Tenant "${tenantSlug}" not found.` }] };

    const conditions = [eq(warrantyClaims.tenantId, tenant.id)];
    if (status) conditions.push(eq(warrantyClaims.status, status as never));
    if (manufacturerName) conditions.push(ilike(manufacturers.name, `%${manufacturerName}%`));

    const rows = await db
      .select({
        claimNumber: warrantyClaims.claimNumber,
        status: warrantyClaims.status,
        manufacturerName: manufacturers.name,
        productName: products.name,
        productSku: products.sku,
        rmaNumber: rmas.rmaNumber,
        expectedCreditAmount: warrantyClaims.expectedCreditAmount,
        actualCreditAmount: warrantyClaims.actualCreditAmount,
        vendorClaimRef: warrantyClaims.vendorClaimRef,
        createdAt: warrantyClaims.createdAt,
      })
      .from(warrantyClaims)
      .innerJoin(manufacturers, eq(warrantyClaims.manufacturerId, manufacturers.id))
      .innerJoin(rmaItems, eq(warrantyClaims.rmaItemId, rmaItems.id))
      .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
      .innerJoin(products, eq(rmaItems.productId, products.id))
      .where(and(...conditions))
      .orderBy(desc(warrantyClaims.createdAt));

    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify({ tenant: tenant.name, claimCount: rows.length, claims: rows }, null, 2),
      }],
    };
  },
);

// 4. get_vendor_credit_summary ────────────────────────────

server.tool(
  "get_vendor_credit_summary",
  "Get a financial summary of vendor credits for a tenant. Shows totals by status (expected, confirmed, received, applied, disputed) and by manufacturer. Use this to answer questions about money owed by vendors.",
  {
    tenantSlug: z.string().describe("Tenant subdomain slug"),
    manufacturerName: z.string().optional().describe("Filter by manufacturer name"),
  },
  async ({ tenantSlug, manufacturerName }) => {
    const tenant = await resolveTenant(tenantSlug);
    if (!tenant) return { content: [{ type: "text" as const, text: `Tenant "${tenantSlug}" not found.` }] };

    const conditions = [eq(vendorCredits.tenantId, tenant.id)];
    if (manufacturerName) conditions.push(ilike(manufacturers.name, `%${manufacturerName}%`));

    const [byStatus, byManufacturer] = await Promise.all([
      db
        .select({
          status: vendorCredits.status,
          total: sum(vendorCredits.amount),
          count: count(),
        })
        .from(vendorCredits)
        .innerJoin(manufacturers, eq(vendorCredits.manufacturerId, manufacturers.id))
        .where(and(...conditions))
        .groupBy(vendorCredits.status),
      db
        .select({
          manufacturerName: manufacturers.name,
          total: sum(vendorCredits.amount),
          count: count(),
        })
        .from(vendorCredits)
        .innerJoin(manufacturers, eq(vendorCredits.manufacturerId, manufacturers.id))
        .where(and(...conditions))
        .groupBy(manufacturers.name),
    ]);

    const totalExpected = byStatus
      .filter((s) => s.status === "expected" || s.status === "confirmed")
      .reduce((sum, s) => sum + parseFloat(s.total ?? "0"), 0);
    const totalReceived = byStatus
      .filter((s) => s.status === "received" || s.status === "applied")
      .reduce((sum, s) => sum + parseFloat(s.total ?? "0"), 0);

    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify({
          tenant: tenant.name,
          summary: { totalOutstanding: totalExpected, totalReceived, byStatus, byManufacturer },
        }, null, 2),
      }],
    };
  },
);

// 5. get_return_analytics ─────────────────────────────────

server.tool(
  "get_return_analytics",
  "Get return analytics for a tenant over a time period. Includes return counts by product category, top return reasons, average resolution time, and financial impact. Use this for trend analysis and identifying quality issues.",
  {
    tenantSlug: z.string().describe("Tenant subdomain slug"),
    period: z.enum(["7d", "30d", "90d"]).optional().default("30d").describe("Time period to analyze"),
  },
  async ({ tenantSlug, period }) => {
    const tenant = await resolveTenant(tenantSlug);
    if (!tenant) return { content: [{ type: "text" as const, text: `Tenant "${tenantSlug}" not found.` }] };

    const days = period === "7d" ? 7 : period === "90d" ? 90 : 30;
    const since = new Date();
    since.setDate(since.getDate() - days);

    const periodFilter = and(eq(rmas.tenantId, tenant.id), gte(rmas.createdAt, since));

    const [byCategory, byReason, resolutionTime, totalRmas] = await Promise.all([
      db
        .select({
          category: products.category,
          count: count(),
        })
        .from(rmaItems)
        .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
        .innerJoin(products, eq(rmaItems.productId, products.id))
        .where(periodFilter)
        .groupBy(products.category),
      db
        .select({
          reason: rmaItems.reason,
          count: count(),
        })
        .from(rmaItems)
        .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
        .where(periodFilter)
        .groupBy(rmaItems.reason)
        .orderBy(desc(count())),
      db
        .select({
          avgDays: avg(sql`EXTRACT(EPOCH FROM (${rmas.resolvedAt} - ${rmas.submittedAt})) / 86400`),
        })
        .from(rmas)
        .where(and(periodFilter, isNotNull(rmas.resolvedAt), isNotNull(rmas.submittedAt))),
      db.select({ count: count() }).from(rmas).where(periodFilter),
    ]);

    const reasonsWithLabels = byReason.map((r) => ({
      reason: r.reason,
      label: REASON_LABELS[r.reason as keyof typeof REASON_LABELS] ?? r.reason,
      count: r.count,
    }));

    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify({
          tenant: tenant.name,
          period: `Last ${days} days`,
          totalReturns: totalRmas[0]?.count ?? 0,
          avgResolutionDays: resolutionTime[0]?.avgDays
            ? Number(Number(resolutionTime[0].avgDays).toFixed(1))
            : null,
          returnsByCategory: byCategory,
          topReasons: reasonsWithLabels,
        }, null, 2),
      }],
    };
  },
);

// 6. lookup_product_warranty ──────────────────────────────

server.tool(
  "lookup_product_warranty",
  "Look up product details including manufacturer warranty policy and warranty duration. Use this to check if a product is likely still under warranty based on its warranty months and typical purchase timeframes.",
  {
    tenantSlug: z.string().describe("Tenant subdomain slug"),
    sku: z.string().optional().describe("Product SKU to look up"),
    productName: z.string().optional().describe("Product name (partial match)"),
  },
  async ({ tenantSlug, sku, productName }) => {
    const tenant = await resolveTenant(tenantSlug);
    if (!tenant) return { content: [{ type: "text" as const, text: `Tenant "${tenantSlug}" not found.` }] };

    const conditions = [eq(products.tenantId, tenant.id)];
    if (sku) conditions.push(eq(products.sku, sku));
    if (productName) conditions.push(ilike(products.name, `%${productName}%`));

    const rows = await db
      .select({
        sku: products.sku,
        name: products.name,
        category: products.category,
        warrantyMonths: products.warrantyMonths,
        unitPrice: products.unitPrice,
        manufacturerName: manufacturers.name,
        manufacturerCode: manufacturers.code,
        warrantyPolicies: manufacturers.warrantyPolicies,
      })
      .from(products)
      .innerJoin(manufacturers, eq(products.manufacturerId, manufacturers.id))
      .where(and(...conditions));

    const results = rows.map((r) => ({
      ...r,
      warrantyPeriod: r.warrantyMonths ? `${r.warrantyMonths} months` : "Not specified",
    }));

    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify({ tenant: tenant.name, products: results }, null, 2),
      }],
    };
  },
);

// ═══════════════════════════════════════════════════════════
// RESOURCES
// ═══════════════════════════════════════════════════════════

// 1. RMA state machine ────────────────────────────────────

server.resource(
  "rma-states",
  "continuum://schema/rma-states",
  { description: "The RMA lifecycle state machine — all statuses, valid transitions, and descriptions. Use this to understand the return workflow." },
  async () => {
    const states = Object.entries(RMA_TRANSITIONS).map(([status, transitions]) => ({
      status,
      label: getStatusLabel(status as never),
      validTransitions: transitions.map((t) => ({ status: t, label: getStatusLabel(t as never) })),
    }));
    return { contents: [{ uri: "continuum://schema/rma-states", text: JSON.stringify(states, null, 2), mimeType: "application/json" }] };
  },
);

// 2. Return reasons ───────────────────────────────────────

server.resource(
  "return-reasons",
  "continuum://schema/return-reasons",
  { description: "All valid return reason codes with human-readable labels." },
  async () => {
    const reasons = Object.entries(REASON_LABELS).map(([code, label]) => ({ code, label }));
    return { contents: [{ uri: "continuum://schema/return-reasons", text: JSON.stringify(reasons, null, 2), mimeType: "application/json" }] };
  },
);

// 3. Disposition types ────────────────────────────────────

server.resource(
  "disposition-types",
  "continuum://schema/disposition-types",
  { description: "All disposition types (restock, repair, return_to_vendor, scrap) with labels and descriptions." },
  async () => {
    const dispositions = Object.entries(DISPOSITION_LABELS).map(([code, label]) => ({
      code,
      label,
      description: {
        pending: "Awaiting disposition decision",
        restock: "Item is in good condition, will be returned to inventory",
        repair: "Item will be sent for repair before restocking",
        return_to_vendor: "Item will be returned to the manufacturer (often for warranty claims)",
        scrap: "Item is damaged beyond repair and will be disposed of",
      }[code] ?? "",
    }));
    return { contents: [{ uri: "continuum://schema/disposition-types", text: JSON.stringify(dispositions, null, 2), mimeType: "application/json" }] };
  },
);

// 4. Available tenants ────────────────────────────────────

server.resource(
  "tenants",
  "continuum://tenants",
  { description: "List of available tenant slugs. Use these as the tenantSlug parameter in tool calls." },
  async () => {
    const rows = await db
      .select({ name: tenants.name, slug: tenants.slug })
      .from(tenants)
      .orderBy(tenants.name);
    return { contents: [{ uri: "continuum://tenants", text: JSON.stringify(rows, null, 2), mimeType: "application/json" }] };
  },
);

// ═══════════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════════

const transport = new StdioServerTransport();
await server.connect(transport);
