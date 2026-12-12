"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type AdminRentalOrder, RENTAL_DAY_MS, rentalDate, rentalOrderStatuses, rentalPlatforms } from "@/lib/admin-rentals";
import { nestjsApi } from "@/lib/nestjs-api";
import styles from "../rentals.module.css";

const queues = [
  ["all", "All"],
  ["needs_access_removal", "Needs access removal"],
  ["needs_delivery", "Needs delivery"],
  ["ending_soon", "Ending soon"],
  ["active", "Active"],
  ["unpaid", "Unpaid"],
  ["closed", "Closed"],
] as const;

type Queue = (typeof queues)[number][0];
const relativeDate = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function relativeDeadline(endsAt: string, checkedAt: number) {
  const minutes = (Date.parse(endsAt) - checkedAt) / 60_000;
  const [quantity, unit] = Math.abs(minutes) >= 1440 ? [minutes / 1440, "day"] as const
    : Math.abs(minutes) >= 60 ? [minutes / 60, "hour"] as const
    : [minutes, "minute"] as const;
  return relativeDate.format(Math.round(quantity), unit);
}

function matchesQueue(row: AdminRentalOrder, queue: Queue, checkedAt: number) {
  if (queue === "all") return true;
  if (queue === "ending_soon") return row.status === "active" && row.endsAt !== null && Date.parse(row.endsAt) <= checkedAt + RENTAL_DAY_MS;
  return row.status === queue;
}

export default function RentalOrdersPage() {
  const [orders, setOrders] = useState<AdminRentalOrder[]>([]);
  const [checkedAt, setCheckedAt] = useState(0);
  const [queue, setQueue] = useState<Queue>("all");
  const [game, setGame] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let current = true;
    let pending = false;
    async function load() {
      if (pending) return;
      pending = true;
      try {
        const rows = await nestjsApi.rentals.orders();
        if (current) {
          setOrders(rows);
          setCheckedAt(Date.now());
          setError("");
        }
      } catch (cause) {
        if (current) setError(cause instanceof Error ? cause.message : "Rental orders could not be loaded.");
      } finally {
        pending = false;
        if (current) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [refresh]);

  function reload() {
    setError("");
    setLoading(true);
    setRefresh((value) => value + 1);
  }

  const games = Array.from(new Set(orders.map((row) => row.name))).sort();
  const query = search.trim().toLowerCase();
  const matching = orders.filter((row) =>
    (!game || row.name === game) &&
    (!query || `${row.orderNumber} ${row.customerName ?? ""} ${row.customerEmail}`.toLowerCase().includes(query))
  );
  const statuses = Object.keys(rentalOrderStatuses);
  const visible = matching.filter((row) => matchesQueue(row, queue, checkedAt)).sort((a, b) =>
    statuses.indexOf(a.status) - statuses.indexOf(b.status) ||
    (Date.parse(a.endsAt ?? a.paidAt ?? "") || Number.MAX_SAFE_INTEGER) -
    (Date.parse(b.endsAt ?? b.paidAt ?? "") || Number.MAX_SAFE_INTEGER)
  );

  return (
    <>
      <header className="adminPageHead">
        <div><h1>Rental orders</h1><p>Track delivery and access removal separately from payment and refunds.</p></div>
        <button type="button" className="adminButton" disabled={loading} onClick={reload}>Refresh</button>
      </header>
      <nav className="adminOrderQueues" aria-label="Rental order queues">
        {queues.map(([value, label]) => (
          <button key={value} type="button" className={queue === value ? "active" : undefined} aria-pressed={queue === value} onClick={() => setQueue(value)}>
            {label} <span>{matching.filter((row) => matchesQueue(row, value, checkedAt)).length}</span>
          </button>
        ))}
      </nav>
      <div className={styles.filter}>
        <label className="adminField">Search orders<input type="search" placeholder="Order number or email" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="adminField">Game<select value={game} onChange={(event) => setGame(event.target.value)}><option value="">All games</option>{games.map((name) => <option key={name}>{name}</option>)}</select></label>
      </div>
      {error ? <p className="adminNotice" role="alert">{error}</p> : null}
      {loading ? (
        <p role="status">Loading rental orders…</p>
      ) : visible.length === 0 ? (
        <div className={`adminPanel ${styles.empty}`}>No rental orders in this view.</div>
      ) : (
        <div className="adminOrderTableShell">
          <table className={`adminOrderTable ${styles.table}`}>
            <thead><tr><th scope="col">Order and customer</th><th scope="col">Game</th><th scope="col">Status</th><th scope="col">Starts</th><th scope="col">Ends</th></tr></thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.orderId}>
                  <td><strong><Link href={`/admin/orders/${row.orderId}`}>{row.orderNumber}</Link></strong><small>{row.customerName || row.customerEmail}</small>{row.customerName ? <small>{row.customerEmail}</small> : null}</td>
                  <td><strong>{row.name}</strong><small>{rentalPlatforms[row.platform]} · {row.days} {row.days === 1 ? "day" : "days"}</small></td>
                  <td>{rentalOrderStatuses[row.status]}</td>
                  <td>{rentalDate(row.startsAt)}</td>
                  <td>{rentalDate(row.endsAt)}{row.endsAt && row.status !== "closed" ? <small>{relativeDeadline(row.endsAt, checkedAt)}</small> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
