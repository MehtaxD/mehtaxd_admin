"use client";

import { useEffect, useState } from "react";
import { nestjsApi, type AdminOrderSummary } from "@/lib/nestjs-api";
import styles from "./admin-sales-summary.module.css";

type State =
  | { status: "loading" | "error" }
  | { status: "ready"; rows: AdminOrderSummary[] };

export function AdminSalesSummary({ detailed = false }: { detailed?: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    nestjsApi.orders.summary(controller.signal).then(
      (rows) => {
        if (!controller.signal.aborted) setState({ status: "ready", rows });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: "error" });
      },
    );
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setState({ status: "loading" });
    setRevision((previous) => previous + 1);
  }

  return (
    <section className={styles.summary} aria-labelledby="sales-summary-heading" aria-busy={state.status === "loading"}>
      <header className={styles.heading}>
        <div>
          <h2 id="sales-summary-heading">Order totals</h2>
          <p>All time · MehtaXD orders</p>
        </div>
        <button type="button" className="adminButton" onClick={refresh} disabled={state.status === "loading"}>Refresh totals</button>
      </header>
      {state.status === "loading" && <p role="status">Loading order totals…</p>}
      {state.status === "error" && <p role="alert">Order totals couldn’t load. Use Refresh totals to try again.</p>}
      {state.status === "ready" && (state.rows.length > 0
        ? state.rows.map((row) => <CurrencySummary key={row.currency} row={row} detailed={detailed} />)
        : <p role="status">No orders yet.</p>)}
      {detailed && state.status === "ready" && (
        <p className={styles.note}>Paid sales include Store Credit. Calculating profit requires fulfillment costs and payment fees.</p>
      )}
    </section>
  );
}

function CurrencySummary({ row, detailed }: { row: AdminOrderSummary; detailed: boolean }) {
  const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: row.currency });
  const money = (minor: number) => formatter.format(minor / 100);
  const metrics = [
    { label: "Orders placed", value: row.ordersPlaced.toLocaleString(), detail: "Includes unpaid orders" },
    { label: "Paid orders", value: row.paidOrders.toLocaleString(), detail: "Orders with completed payment" },
    { label: "Net paid sales", value: money(row.grossPaidMinor - row.refundedMinor), detail: "Paid order totals after refunds" },
    { label: "Store Credit used", value: money(row.storeCreditMinor), detail: "Included in paid sales" },
  ];
  if (detailed) metrics.push(
    { label: "Gross paid sales", value: money(row.grossPaidMinor), detail: "Before refunds" },
    { label: "Refunds", value: money(row.refundedMinor), detail: "Returned from paid orders" },
    { label: "Other payments", value: money(row.grossPaidMinor - row.storeCreditMinor), detail: "Before refunds, excluding Store Credit" },
  );

  return (
    <div className={styles.currency}>
      <h3>{row.currency}</h3>
      <dl className={styles.metrics}>
        {metrics.map(({ label, value, detail }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><strong>{value}</strong><span>{detail}</span></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
