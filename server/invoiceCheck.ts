import { serviceRpc } from "./serviceRpc.ts";
import { stripe, stripeKey, isLiveKey, paymentRecord, StripeError } from "./stripe.ts";

interface Invoice {
  invoice_id: string;
  amount_paid: number;
  currency: string;
  subscription_id: string | null;
  stripe_customer_id: string | null;
}

// The pre-migration customer still has invoices on the original merchant.
// Never search the merchant's other customers or expose invoice identifiers.
async function compare(row: Invoice) {
  const customer = row.stripe_customer_id;
  if (
    !customer ||
    !/^in_[A-Za-z0-9]+$/.test(row.invoice_id) ||
    !row.subscription_id ||
    !/^sub_[A-Za-z0-9]+$/.test(row.subscription_id)
  )
    return "different";
  try {
    const legacy = process.env.STRIPE_MERCHANT === "fabric" && customer === process.env.STRIPE_LEGACY_CUSTOMER;
    const key = legacy ? process.env.STRIPE_SECRET_KEY : stripeKey();
    if (!key || !isLiveKey(key)) return "unavailable";
    const invoice = await stripe("GET", "invoices/" + row.invoice_id, {}, key);
    const payment = paymentRecord(invoice);
    return invoice.status === "paid" &&
      payment.livemode &&
      payment.id === row.invoice_id &&
      payment.customer === customer &&
      payment.subscription === row.subscription_id &&
      payment.amount_paid === row.amount_paid &&
      payment.currency === row.currency
      ? "matched"
      : "different";
  } catch (error) {
    return error instanceof StripeError && error.status === 404 ? "different" : "unavailable";
  }
}

export async function invoiceCheck() {
  const rows = await serviceRpc<Invoice[]>("ezjobs_invoice_checks", {}, 4000);
  const results = await Promise.all(rows.map(compare));
  return {
    checkedAt: new Date().toISOString(),
    total: rows.length,
    matched: results.filter((r) => r === "matched").length,
    different: results.filter((r) => r === "different").length,
    unavailable: results.filter((r) => r === "unavailable").length,
  };
}
