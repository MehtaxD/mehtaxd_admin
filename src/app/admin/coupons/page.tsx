"use client";

import { type FormEvent, useEffect, useState } from "react";
import { type AdminCoupon, type CouponKind, readCouponInput } from "@/lib/admin-coupons";
import { nestjsApi } from "@/lib/nestjs-api";
import styles from "./coupons.module.css";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatExpiry = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function couponStatus(coupon: AdminCoupon, checkedAt: number) {
  if (!coupon.active) return "Disabled";
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) <= checkedAt) return "Expired";
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return "Limit reached";
  return "Active";
}

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [checkedAt, setCheckedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [kind, setKind] = useState<CouponKind>("percent");
  const [pending, setPending] = useState<string | null>(null);
  const [createFeedback, setCreateFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [listFeedback, setListFeedback] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    let current = true;
    nestjsApi.coupons.list().then((data) => {
      if (!current) return;
      setCoupons(data);
      setCheckedAt(Date.now());
    }).catch((error: unknown) => {
      if (current) setLoadError(error instanceof Error ? error.message : "Could not load coupons. Try again.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [refresh]);

  function reloadCoupons() {
    setLoadError("");
    setListFeedback(null);
    setLoading(true);
    setRefresh((value) => value + 1);
  }

  async function createCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending("create");
    setCreateFeedback(null);
    try {
      const coupon = await nestjsApi.coupons.create(readCouponInput(new FormData(form)));
      setCoupons((list) => [coupon, ...list.filter((item) => item.id !== coupon.id)]);
      form.reset();
      setKind("percent");
      setCreateFeedback({ text: `${coupon.code} is ready to use at checkout.` });
    } catch (error) {
      const conflict = error instanceof Error && "status" in error && error.status === 409;
      setCreateFeedback({
        text: conflict ? "This code already exists. Choose another code."
          : error instanceof Error ? error.message : "Could not create the coupon. Try again.",
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  async function toggleCoupon(coupon: AdminCoupon) {
    setPending(coupon.id);
    setListFeedback(null);
    try {
      const updated = await nestjsApi.coupons.setActive(coupon.id, !coupon.active);
      setCoupons((list) => list.map((item) => item.id === coupon.id ? updated : item));
      setListFeedback({ text: `${updated.code} ${updated.active ? "enabled" : "disabled"}.` });
    } catch (error) {
      setListFeedback({
        text: error instanceof Error ? error.message : "Could not update the coupon. Try again.",
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  async function updateFeaturedCoupon(coupon: AdminCoupon) {
    const featured = !coupon.featured;
    setPending(`feature:${coupon.id}`);
    setListFeedback(null);
    try {
      setCoupons(await nestjsApi.coupons.setFeatured(coupon.id, featured));
      setListFeedback({
        text: featured
          ? `${coupon.code} is featured in the sale strip.`
          : `${coupon.code} was removed from the sale strip.`,
      });
    } catch (error) {
      const rejected = featured && error instanceof Error && "status" in error && [400, 409, 422].includes(Number(error.status));
      setListFeedback({
        text: rejected
          ? "The coupon could not be featured. Refresh the list and check that it is active, has not expired, and has uses left."
          : error instanceof Error ? error.message : "Could not update the sale strip. Try again.",
        error: true,
      });
    } finally {
      setPending(null);
    }
  }

  return (
    <div className={styles.page}>
      <header className="adminPageHead">
        <div>
          <h1>Coupons</h1>
          <p>Create discount codes for checkout and control when customers can use them.</p>
        </div>
      </header>

      <div className={styles.columns}>
        <section className="adminPanel" aria-labelledby="coupon-create-title">
          <div className="adminPanelHead">
            <h2 id="coupon-create-title">Create coupon</h2>
          </div>
          <form className={styles.form} onSubmit={createCoupon}>
            <label className={`adminField ${styles.full}`}>
              <span>Code</span>
              <input name="code" autoCapitalize="characters" spellCheck={false} maxLength={32} required />
              <small>3 to 32 letters, numbers, hyphens, or underscores. Codes are case-insensitive.</small>
            </label>
            <label className="adminField">
              <span>Discount type</span>
              <select name="kind" value={kind} onChange={(event) => setKind(event.target.value as CouponKind)}>
                <option value="percent">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </label>
            <label className="adminField">
              <span>{kind === "percent" ? "Discount (%)" : "Discount (USD)"}</span>
              <input key={kind} name="value" inputMode={kind === "percent" ? "numeric" : "decimal"} required />
            </label>
            <label className="adminField">
              <span>Minimum subtotal (USD)</span>
              <input name="minimumSubtotal" inputMode="decimal" />
              <small>Leave blank for no minimum.</small>
            </label>
            <label className="adminField">
              <span>Total use limit</span>
              <input name="maxUses" inputMode="numeric" />
              <small>Leave blank for unlimited use.</small>
            </label>
            <label className={`adminField ${styles.full}`}>
              <span>Expires at (local time)</span>
              <input name="expiresAt" type="datetime-local" />
              <small>Leave blank for no expiration.</small>
            </label>

            <div className={styles.full}>
              {createFeedback && (
                <p className={createFeedback.error ? styles.error : styles.notice} role={createFeedback.error ? "alert" : "status"}>
                  {createFeedback.text}
                </p>
              )}
              <button className="adminButton primary" type="submit" disabled={loading || Boolean(loadError) || pending !== null}>
                {pending === "create" ? "Creating…" : "Create coupon"}
              </button>
            </div>
          </form>
        </section>

        <section className="adminPanel" aria-labelledby="coupon-list-title" aria-busy={loading}>
          <div className={`adminPanelHead ${styles.listHead}`}>
            <h2 id="coupon-list-title">Coupon codes</h2>
            <button className="adminButton" type="button" disabled={loading || pending !== null} onClick={reloadCoupons}>
              Refresh
            </button>
          </div>
          <p id="sale-strip-visibility" className={styles.listMessage}>
            Featuring a coupon publishes its code to shoppers in the Ninja Strip. Only one code can be featured at a time.
          </p>
          {loading && <p className={styles.listMessage} role="status">Loading coupons…</p>}
          {loadError && <p className={`${styles.listMessage} ${styles.error}`} role="alert">{loadError}</p>}
          {listFeedback && (
            <p className={`${styles.listMessage} ${listFeedback.error ? styles.error : styles.notice}`} role={listFeedback.error ? "alert" : "status"}>
              {listFeedback.text}
            </p>
          )}
          {!loading && !loadError && coupons.length === 0 && <p className={styles.listMessage}>No coupons yet.</p>}
          {!loadError && coupons.length > 0 && (
            <ul className={styles.list}>
              {coupons.map((coupon) => {
                const status = couponStatus(coupon, checkedAt);
                const featureLabel = coupon.featured ? "Remove from sale strip" : "Feature in sale strip";
                const toggleLabel = coupon.active ? "Disable" : "Enable";
                return (
                  <li key={coupon.id} className={styles.coupon}>
                    <div className={styles.couponTitle}>
                      <h3>{coupon.code}</h3>
                      <span className={`adminBadge ${status === "Active" ? "active" : "inactive"}`}>{status}</span>
                      {coupon.featured && (
                        <span className="adminBadge new">
                          {status === "Active" ? "Featured in sale strip" : "Sale strip paused"}
                        </span>
                      )}
                    </div>
                    <dl className={styles.terms}>
                      <div>
                        <dt>Discount</dt>
                        <dd>{coupon.kind === "percent" ? `${coupon.value}%` : usd.format(coupon.value / 100)}</dd>
                      </div>
                      <div>
                        <dt>Minimum subtotal</dt>
                        <dd>{coupon.minimumSubtotalMinor ? usd.format(coupon.minimumSubtotalMinor / 100) : "None"}</dd>
                      </div>
                      <div>
                        <dt>Uses</dt>
                        <dd>{coupon.usedCount}{coupon.maxUses === null ? " / unlimited" : ` / ${coupon.maxUses}`}</dd>
                      </div>
                      <div>
                        <dt>Expires</dt>
                        <dd>{coupon.expiresAt ? `${formatExpiry.format(new Date(coupon.expiresAt))} UTC` : "Never"}</dd>
                      </div>
                    </dl>
                    <div className={styles.actions}>
                      <button
                        className="adminButton"
                        type="button"
                        aria-label={`${toggleLabel} ${coupon.code}`}
                        onClick={() => void toggleCoupon(coupon)}
                        disabled={loading || pending !== null}
                      >
                        {pending === coupon.id ? "Updating…" : toggleLabel}
                      </button>
                      {(coupon.featured || status === "Active") && (
                        <button
                          className="adminButton"
                          type="button"
                          aria-label={`${featureLabel}: ${coupon.code}`}
                          aria-describedby="sale-strip-visibility"
                          onClick={() => void updateFeaturedCoupon(coupon)}
                          disabled={loading || pending !== null}
                        >
                          {pending === `feature:${coupon.id}` ? "Updating…" : featureLabel}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
