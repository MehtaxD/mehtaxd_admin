"use client";

import { useEffect, useState } from "react";
import { type AdminRentalRequests, type RentalRequestGroup, rentalMoney, rentalPlatforms } from "@/lib/admin-rentals";
import { nestjsApi } from "@/lib/nestjs-api";
import overview from "../../overview.module.css";
import styles from "../rentals.module.css";

const views = [
  ["active", "Active"],
  ["archived", "Archived"],
  ["spam", "Spam"],
] as const;

export default function RentalRequestsPage() {
  const [inbox, setInbox] = useState<AdminRentalRequests | null>(null);
  const [view, setView] = useState<RentalRequestGroup["status"]>("active");
  const [waiting, setWaiting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let current = true;
    nestjsApi.rentals.requests().then((data) => {
      if (current) setInbox(data);
    }).catch((cause: unknown) => {
      if (current) setError(cause instanceof Error ? cause.message : "Requests could not be loaded.");
    });
    return () => { current = false; };
  }, [refresh]);

  async function toggleIntake() {
    if (!inbox || waiting) return;
    setWaiting(true);
    setError("");
    setNotice("");
    try {
      const { paused } = await nestjsApi.rentals.setRequestsPaused(!inbox.paused);
      setInbox((current) => current && { ...current, paused });
      setNotice(paused ? "New rental requests are paused." : "Game requests are open.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request intake could not be updated.");
    } finally {
      setWaiting(false);
    }
  }

  async function moderate(group: RentalRequestGroup, action: "archive" | "spam" | "restore") {
    if (waiting) return;
    setWaiting(true);
    setError("");
    setNotice("");
    try {
      await nestjsApi.rentals.moderateRequests(group, action);
      const status = action === "archive" ? "archived" : action === "restore" ? "active" : "spam";
      setInbox((current) => current && {
        ...current,
        groups: current.groups.map((row) => row.title === group.title && row.platform === group.platform ? { ...row, status } : row),
      });
      setNotice(`${group.title} · ${rentalPlatforms[group.platform]} moved to ${status}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request group could not be updated.");
    } finally {
      setWaiting(false);
    }
  }

  const groups = inbox?.groups.filter((group) => group.status === view) ?? [];

  return (
    <>
      <header className={overview.pageHeader}>
        <div><h1>Rental requests</h1><p>See which games verified shoppers want to rent and their budgets by duration.</p></div>
        {inbox ? (
          <div className={styles.actions}>
            <span className={`adminBadge ${inbox.paused ? "inactive" : "active"}`}>{inbox.paused ? "Intake paused" : "Intake open"}</span>
            <button className="adminButton" type="button" disabled={waiting} onClick={toggleIntake}>{inbox.paused ? "Open intake" : "Pause intake"}</button>
          </div>
        ) : null}
      </header>
      {notice ? <p className="adminSuccess" role="status">{notice}</p> : null}
      {error ? (
        <div className="adminNotice" role="alert">
          {error}
          {!inbox ? <button type="button" className="adminButton" onClick={() => { setError(""); setRefresh((value) => value + 1); }}>Retry</button> : null}
        </div>
      ) : null}
      {inbox ? (
        <>
          <nav className="adminOrderQueues" aria-label="Request status">
            {views.map(([value, label]) => (
              <button key={value} type="button" className={view === value ? "active" : undefined} aria-pressed={view === value} onClick={() => setView(value)}>
                {label} <span>{inbox.groups.filter((group) => group.status === value).length}</span>
              </button>
            ))}
          </nav>
          {groups.length > 0 ? (
            <div className="adminOrderTableShell">
              <table className={`adminOrderTable ${styles.table}`}>
                <thead><tr><th scope="col">Game and platform</th><th scope="col">Verified shoppers</th><th scope="col">Last 30 days</th><th scope="col">Duration and median budget</th><th scope="col">Actions</th></tr></thead>
                <tbody>
                  {groups.map((group) => (
                    <tr key={`${group.title}:${group.platform}`}>
                      <td><strong>{group.title}</strong><small>{rentalPlatforms[group.platform]}</small></td>
                      <td>{group.buyers}</td>
                      <td>{group.last30Days}</td>
                      <td>{group.durations.map(({ days, count, medianBudgetMinor }) => <div key={days}>{days} {days === 1 ? "day" : "days"} · {count} · {medianBudgetMinor === null ? "No budget" : rentalMoney(medianBudgetMinor)}</div>)}</td>
                      <td>
                        <div className={styles.actions}>
                          {group.status === "active" ? (
                            <>
                              <button type="button" className="adminButton" disabled={waiting} onClick={() => moderate(group, "archive")}>Archive</button>
                              <button type="button" className="adminButton" disabled={waiting} onClick={() => moderate(group, "spam")}>Mark spam</button>
                            </>
                          ) : (
                            <button type="button" className="adminButton" disabled={waiting} onClick={() => moderate(group, "restore")}>Restore</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className={`adminPanel ${styles.empty}`}>No requests in this view.</div>}
        </>
      ) : !error ? <p role="status">Loading rental requests…</p> : null}
    </>
  );
}
