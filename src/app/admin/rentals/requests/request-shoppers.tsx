"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rentalMoney, type RentalRequestGroup, type RentalRequestShoppers } from "@/lib/admin-rentals";
import { nestjsApi } from "@/lib/nestjs-api";
import styles from "../rentals.module.css";

export function RequestShoppers({ group }: { group: RentalRequestGroup }) {
  const { title, platform } = group;
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<RentalRequestShoppers | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    nestjsApi.rentals.requestShoppers({ title, platform }, page, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult(data); },
      () => { if (!controller.signal.aborted) setError(true); },
    );
    return () => controller.abort();
  }, [title, platform, page, attempt]);

  function navigate(nextPage: number) {
    setResult(null);
    setPage(nextPage);
  }

  if (error) return <div role="alert">Requester details couldn’t load. <button className="adminButton" onClick={() => { setError(false); setAttempt((value) => value + 1); }}>Retry</button></div>;
  if (!result) return <p role="status">Loading requester details…</p>;

  return (
    <section className={styles.requestShoppers} aria-label={`Requesters for ${title}`}>
      {result.shoppers.length === 0 ? <p>No requester details for this page.</p> : (
        <ul>
          {result.shoppers.map((shopper) => (
            <li key={shopper.customerId}>
              <Link href={`/admin/customers/${shopper.customerId}`}>{shopper.displayName || shopper.email || "Customer account"}</Link>
              <span>{shopper.days} {shopper.days === 1 ? "day" : "days"} · {shopper.maxBudgetMinor === null ? "No budget" : rentalMoney(shopper.maxBudgetMinor)}</span>
              <span>
                {shopper.contactMethod && shopper.contactValue
                  ? <><strong>{shopper.contactMethod === "discord" ? "Discord" : "WhatsApp"}</strong> {shopper.contactValue}</>
                  : "Contact not provided"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || result.hasNextPage) && <div className={styles.actions}>
        <button type="button" className="adminButton" disabled={page === 1} onClick={() => navigate(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button type="button" className="adminButton" disabled={!result.hasNextPage} onClick={() => navigate(page + 1)}>Next</button>
      </div>}
    </section>
  );
}
