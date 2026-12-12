"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { type AdminRentalOrder, type RentalAction, RENTAL_DAY_MS, rentalDate, rentalDateInput, rentalOrderStatuses, rentalPlatforms } from "@/lib/admin-rentals";
import { type AdminOrder, nestjsApi } from "@/lib/nestjs-api";
import styles from "@/app/admin/rentals/rentals.module.css";

const historyLabels: Record<string, string> = {
  rental_access_sent: "Access sent",
  rental_access_removed: "Access removed",
  rental_timing_corrected: "Timing corrected",
};

export function RentalOrderPanel({ rental, history, onChange }: {
  rental: AdminRentalOrder;
  history?: AdminOrder["rentalHistory"];
  onChange: (updated: AdminRentalOrder) => void;
}) {
  const [action, setAction] = useState<RentalAction | null>(null);
  const [start, setStart] = useState("");
  const [openedAt, setOpenedAt] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function prepare(next: RentalAction) {
    setError("");
    setNotice("");
    setOpenedAt(Date.now());
    setStart(next === "correct" && rental.startsAt ? rentalDateInput(rental.startsAt) : "");
    setAction(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || pending) return;
    setPending(true);
    setError("");
    try {
      const data = new FormData(event.currentTarget);
      const reason = String(data.get("reason") ?? "").trim();
      const date = start ? new Date(`${start}:00+05:30`) : null;
      if (date && (!Number.isFinite(date.getTime()) || date.getTime() > Date.now())) {
        throw new Error("Enter the time access was sent. It must be now or earlier.");
      }
      if (action === "correct" && !reason) throw new Error("Enter a reason for the correction.");
      const row = await nestjsApi.rentals.orderAction(rental.orderId, action, {
        ...(date ? { startsAt: date.toISOString() } : {}),
        ...(reason ? { reason } : {}),
      });
      onChange(row);
      setAction(null);
      setNotice(action === "activate" ? "Access sent time recorded." : action === "remove" ? "Access removal recorded." : "Rental timing corrected.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The rental could not be updated.");
    } finally {
      setPending(false);
    }
  }

  const startMs = start ? Date.parse(`${start}:00+05:30`) : openedAt;
  const canCorrect = Boolean(rental.startsAt) && ["active", "needs_access_removal"].includes(rental.status);
  const canRemove = rental.status === "needs_access_removal";

  return (
    <section className="adminPanel adminSection" aria-labelledby="rental-access-heading">
      <div className="adminPanelHead">
        <h2 id="rental-access-heading">Rental access</h2>
        <Link href="/admin/rentals/orders">Rental orders</Link>
      </div>
      <div className={styles.form}>
        <div className={styles.fieldGrid}>
          <div><strong>{rental.name}</strong><div>{rentalPlatforms[rental.platform]} · {rental.days} {rental.days === 1 ? "day" : "days"}</div></div>
          <div><strong>{rentalOrderStatuses[rental.status]}</strong><div>Starts {rentalDate(rental.startsAt)}</div><div>Ends {rentalDate(rental.endsAt)}</div></div>
        </div>
        {notice ? <div className="adminSuccess" role="status">{notice}</div> : null}
        {action ? (
          <form className="adminForm" onSubmit={save}>
            {action === "remove" ? (
              <label className={styles.check}><input type="checkbox" required /> I verified that the renter’s access was revoked.</label>
            ) : (
              <>
                <label className="adminField">
                  Sent at (IST)
                  <input
                    type="datetime-local"
                    required={action === "correct"}
                    value={start}
                    max={rentalDateInput(openedAt)}
                    onChange={(event) => setStart(event.target.value)}
                  />
                  {action === "activate" ? <span className="adminHint">Leave blank to start the clock when you save. Send access before recording this time.</span> : null}
                </label>
                {Number.isFinite(startMs) ? <div>Proposed start {rentalDate(startMs)}<br />Proposed end {rentalDate(startMs + rental.days * RENTAL_DAY_MS)}</div> : null}
                {action === "correct" ? <label className="adminField">Reason for correction<textarea name="reason" required maxLength={500} /></label> : null}
              </>
            )}
            {error ? <div className="adminNotice" role="alert">{error}</div> : null}
            <div className={styles.actions}>
              <button type="submit" className="adminButton primary" disabled={pending}>{pending ? "Saving…" : action === "activate" ? "Record access sent" : action === "remove" ? "Record access removed" : "Save correction"}</button>
              <button type="button" className="adminButton" disabled={pending} onClick={() => setAction(null)}>Cancel</button>
            </div>
          </form>
        ) : (
          <div className={styles.actions}>
            {rental.status === "needs_delivery" ? <button type="button" className="adminButton primary" onClick={() => prepare("activate")}>Access sent</button> : null}
            {canRemove ? <button type="button" className="adminButton primary" onClick={() => prepare("remove")}>Access removed</button> : null}
            {canCorrect ? <button type="button" className="adminButton" onClick={() => prepare("correct")}>Correct start time</button> : null}
          </div>
        )}
        {history?.length ? (
          <details>
            <summary>Rental history</summary>
            <ol className="adminOrderEvents">
              {history.map((entry) => (
                <li key={entry.id}>
                  <strong>{historyLabels[entry.eventType] ?? "Rental updated"}</strong>
                  <small>{rentalDate(entry.createdAt)}</small>
                  {entry.actorUserId ? <span>Admin {entry.actorUserId}</span> : null}
                  {entry.metadata?.reason ? <span>{entry.metadata.reason}</span> : null}
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </div>
    </section>
  );
}
