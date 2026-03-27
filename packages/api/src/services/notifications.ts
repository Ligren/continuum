/**
 * Mock email notification service.
 *
 * In production, replace the `sendEmail` function with a real provider:
 *
 *   import { Resend } from 'resend';
 *   const resend = new Resend(process.env.RESEND_API_KEY);
 *   await resend.emails.send({ from, to, subject, html });
 *
 * Or with SendGrid:
 *
 *   import sgMail from '@sendgrid/mail';
 *   sgMail.setApiKey(process.env.SENDGRID_API_KEY);
 *   await sgMail.send({ from, to, subject, html });
 */

interface EmailPayload {
  to: string;
  subject: string;
  body: string;
}

function sendEmail(payload: EmailPayload): void {
  const border = "─".repeat(60);
  console.log(`
┌${border}┐
│  📧  EMAIL NOTIFICATION (mock)
├${border}┤
│  To:      ${payload.to}
│  Subject: ${payload.subject}
├${border}┤
${payload.body
  .split("\n")
  .map((line) => `│  ${line}`)
  .join("\n")}
└${border}┘
`);
}

// ── RMA notifications ─────────────────────────────────────

export function notifyRmaSubmitted(params: {
  customerEmail: string;
  customerName: string;
  rmaNumber: string;
  itemCount: number;
  tenantName: string;
}) {
  sendEmail({
    to: params.customerEmail,
    subject: `Return ${params.rmaNumber} received — ${params.tenantName}`,
    body: `Hi ${params.customerName},

We've received your return request ${params.rmaNumber} with ${params.itemCount} item${params.itemCount === 1 ? "" : "s"}.

Our team will review it shortly. You can track the status
of your return at any time in your customer portal.

What happens next:
  1. A team member will review your return request
  2. If approved, you'll receive shipping instructions
  3. Once we receive and inspect the items, we'll process
     your refund or replacement

Thank you for your patience.

— ${params.tenantName}`,
  });
}

export function notifyRmaApproved(params: {
  customerEmail: string;
  customerName: string;
  rmaNumber: string;
  tenantName: string;
  notes?: string;
}) {
  sendEmail({
    to: params.customerEmail,
    subject: `Return ${params.rmaNumber} approved — ${params.tenantName}`,
    body: `Hi ${params.customerName},

Great news! Your return request ${params.rmaNumber} has been approved.

${params.notes ? `Note from our team: ${params.notes}\n` : ""}Next steps:
  1. Ship the items to our warehouse using the return label
     provided in your portal
  2. Once received, our team will inspect the items
  3. We'll update you on the disposition of each item

You can track progress in real time in your customer portal.

— ${params.tenantName}`,
  });
}

export function notifyRmaRejected(params: {
  customerEmail: string;
  customerName: string;
  rmaNumber: string;
  tenantName: string;
  reason?: string;
}) {
  sendEmail({
    to: params.customerEmail,
    subject: `Return ${params.rmaNumber} update — ${params.tenantName}`,
    body: `Hi ${params.customerName},

We've reviewed your return request ${params.rmaNumber} and
unfortunately we're unable to approve it at this time.

${params.reason ? `Reason: ${params.reason}\n` : ""}If you believe this is an error or have additional information
to support your request, please contact our support team.

— ${params.tenantName}`,
  });
}

export function notifyDispositionAssigned(params: {
  customerEmail: string;
  customerName: string;
  rmaNumber: string;
  productName: string;
  disposition: string;
  tenantName: string;
}) {
  const dispositionLabel: Record<string, string> = {
    restock: "will be restocked and your account credited",
    repair: "will be sent for repair",
    return_to_vendor: "is being returned to the manufacturer under warranty",
    scrap: "has been marked for disposal",
  };

  const outcome =
    dispositionLabel[params.disposition] ?? `has been assigned: ${params.disposition}`;

  sendEmail({
    to: params.customerEmail,
    subject: `Item update for ${params.rmaNumber} — ${params.tenantName}`,
    body: `Hi ${params.customerName},

We have an update on your return ${params.rmaNumber}.

${params.productName} ${outcome}.

${params.disposition === "return_to_vendor" ? "A warranty claim has been filed with the manufacturer.\nWe'll keep you posted on the outcome.\n" : ""}You can view the full details in your customer portal.

— ${params.tenantName}`,
  });
}

// ── Warranty claim notifications ──────────────────────────

export function notifyWarrantyClaimApproved(params: {
  customerEmail: string;
  customerName: string;
  rmaNumber: string;
  claimNumber: string;
  manufacturerName: string;
  productName: string;
  creditAmount?: string;
  tenantName: string;
}) {
  sendEmail({
    to: params.customerEmail,
    subject: `Warranty claim ${params.claimNumber} approved — ${params.tenantName}`,
    body: `Hi ${params.customerName},

The warranty claim for your ${params.productName} has been
approved by ${params.manufacturerName}.

  Claim:   ${params.claimNumber}
  RMA:     ${params.rmaNumber}
  Product: ${params.productName}
${params.creditAmount ? `  Credit:  $${params.creditAmount}\n` : ""}
We're processing the credit and will update your account
accordingly.

— ${params.tenantName}`,
  });
}

export function notifyCreditReceived(params: {
  adminEmail: string;
  adminName: string;
  claimNumber: string;
  manufacturerName: string;
  amount: string;
  tenantName: string;
}) {
  sendEmail({
    to: params.adminEmail,
    subject: `Credit received: $${params.amount} from ${params.manufacturerName}`,
    body: `Hi ${params.adminName},

A vendor credit has been received and applied:

  Claim:        ${params.claimNumber}
  Manufacturer: ${params.manufacturerName}
  Amount:       $${params.amount}

This credit is now marked as received in the system.
Please verify it against your accounts receivable records.

— ${params.tenantName} (automated)`,
  });
}
