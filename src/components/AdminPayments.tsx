import { useEffect, useState } from "react";
import { rpc } from "../lib/backend";

interface Receipt {
  month: string | null;
  plan: string | null;
  gross: number;
  discounts: number;
  accounts: number;
  invoices: number;
  latest: string | null;
}

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const amount = (pence: number) => gbp.format(pence / 100);

export default function AdminPayments() {
  const [rows, setRows] = useState<Receipt[]>();
  const [month, setMonth] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    rpc<Receipt[]>("ezjobs_admin_receipts").then(
      data => { if (current) setRows(data); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [attempt]);

  if (failed) return <p role="alert">Payments unavailable. <button onClick={() => retry(attempt + 1)}>Retry</button></p>;
  if (!rows) return <p role="status">Loading payments</p>;
  const period = rows.filter(r => r.month === (month || null));
  const total = period.find(r => !r.plan);
  if (!total) return <p role="alert">Payment totals unavailable.</p>;
  return <>
    <div className="monitor-controls">
      <span>Live GBP receipts · Excludes staff, tests, zero payments and refund adjustments</span>
      <select aria-label="Payment month" value={month} onChange={e => setMonth(e.target.value)}>
        <option value="">All time</option>
        {rows.filter(r => r.month && !r.plan).map(r =>
          <option key={r.month} value={r.month!}>{r.month} UTC</option>)}
      </select>
    </div>
    <div className="admin-kpis" aria-live="polite">
      <article className="admin-card"><span>Gross collected</span><strong>{amount(total.gross)}</strong></article>
      <article className="admin-card"><span>Paid invoices</span><strong>{total.invoices}</strong></article>
      <article className="admin-card"><span>Paying accounts</span><strong>{total.accounts}</strong></article>
      <a href="#coupons" className="admin-card"><span>Invoice discounts</span><strong>{amount(total.discounts)}</strong></a>
    </div>
    <section className="admin-card">
      <div className="panel-title"><h2>Payments by plan</h2><a href="#coupons" className="admin-action">Manage coupons</a></div>
      {total.invoices ? <table className="admin-table">
        <thead><tr><th>Plan</th><th>Latest payment (UTC)</th><th>Invoices</th><th>Discounts</th><th>Gross</th></tr></thead>
        <tbody>{period.filter(r => r.plan).map(r => <tr key={r.plan}>
          <td>{r.plan}</td><td>{r.latest?.slice(0,10)}</td><td>{r.invoices}</td>
          <td>{amount(r.discounts)}</td><td>{amount(r.gross)}</td>
        </tr>)}</tbody>
      </table> : <p>No eligible payments.</p>}
      <p>Months with receipts in the last year are available separately. Access and renewal status are in <a className="admin-action" href="#members">Members</a>.</p>
    </section>
  </>;
}
