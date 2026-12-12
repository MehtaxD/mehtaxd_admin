"use client";

import { type FormEvent, useEffect, useState } from "react";
import { type AdminRentalListing, type RentalListingInput, type RentalPlatform, rentalMoney, rentalPlatforms } from "@/lib/admin-rentals";
import { nestjsApi } from "@/lib/nestjs-api";
import { parsePriceDraft } from "@/lib/price-input";
import { finalizeSlug, normalizeSlugDraft } from "@/lib/slug-input";
import styles from "./rentals.module.css";

type OfferDraft = {
  key: string;
  saved?: boolean;
  platform: RentalPlatform;
  days: string;
  price: string;
  active: boolean;
};

function ListingEditor({ listing, onCancel, onSave }: {
  listing?: AdminRentalListing;
  onCancel: () => void;
  onSave: (listing: AdminRentalListing) => void;
}) {
  const [slug, setSlug] = useState(listing?.slug ?? "");
  const [published, setPublished] = useState(listing?.published ?? false);
  const [imageUrl, setImageUrl] = useState(listing?.imageUrl ?? "");
  const [offers, setOffers] = useState<OfferDraft[]>(() =>
    listing?.offers.map(({ id, platform, days, priceMinor, active }) => ({
      key: id, saved: true, platform, days: String(days), price: (priceMinor / 100).toFixed(2), active,
    })) ?? [],
  );
  const [faqs, setFaqs] = useState(() =>
    (listing?.faqs ?? []).map((faq, index) => ({ ...faq, key: String(index) })),
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function updateOffer(key: string, change: Partial<OfferDraft>) {
    setOffers((current) => current.map((offer) => offer.key === key ? { ...offer, ...change } : offer));
  }

  function addOffer() {
    const key = crypto.randomUUID();
    setOffers((current) => [...current, { key, platform: "ps5", days: "7", price: "", active: true }]);
  }

  async function uploadCover(file: File) {
    setError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024) {
      setError("Choose a PNG, JPEG, or WebP image up to 5 MB.");
      return;
    }
    setUploading(true);
    try {
      setImageUrl((await nestjsApi.products.uploadMedia(file)).url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cover upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      const field = (name: string) => String(form.get(name) ?? "").trim();
      const normalizedSlug = finalizeSlug(slug || field("name"));
      if (!normalizedSlug) throw new Error("Enter a rental URL slug.");
      const seen = new Set<string>();
      const pricedOffers = offers.map(({ platform, days, price, active }) => {
        const duration = Number(days);
        const amount = parsePriceDraft(price);
        if (!Number.isInteger(duration) || duration < 1 || duration > 30) {
          throw new Error("Enter a rental duration between 1 and 30 days.");
        }
        if (!amount.ok || amount.value === undefined || amount.value <= 0 || amount.value > 1000) {
          throw new Error("Enter a USD price from $0.01 to $1,000 for each offer.");
        }
        const key = `${platform}:${duration}`;
        if (seen.has(key)) throw new Error("Each platform and duration pair needs one price.");
        seen.add(key);
        return { platform, days: duration, priceMinor: Math.round(amount.value * 100), active };
      });
      if (published && (!pricedOffers.some((offer) => offer.active) || !field("imageUrl") || !field("deliveryText"))) {
        throw new Error("Add cover artwork, delivery information and an active offer before publishing.");
      }
      if (field("imageUrl") && new URL(field("imageUrl")).protocol !== "https:") {
        throw new Error("Use an HTTPS cover image URL.");
      }
      const input: RentalListingInput = {
        slug: normalizedSlug,
        name: field("name"),
        imageUrl: field("imageUrl"),
        description: field("description"),
        requirements: field("requirements"),
        faqs: faqs.map(({ question, answer }) => ({ question: question.trim(), answer: answer.trim() })),
        deliveryText: field("deliveryText"),
        seoTitle: field("seoTitle"),
        seoDescription: field("seoDescription"),
        published,
        featured: form.has("featured"),
        inventory: { ps5: Number(field("stock-ps5")), xbox: Number(field("stock-xbox")) },
        ...(published ? { fulfillmentReady: form.has("fulfillmentReady") } : {}),
        offers: pricedOffers,
      };
      setSaving(true);
      onSave(await nestjsApi.rentals.save(input, listing?.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rental could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="adminPanel">
      <div className="adminPanelHead"><h2>{listing ? "Edit rental listing" : "New rental listing"}</h2></div>
      <form className={styles.form} onSubmit={save}>
        <div className={styles.fieldGrid}>
          <label className="adminField">Game name<input name="name" defaultValue={listing?.name} required maxLength={150} /></label>
          <label className="adminField">URL slug<input name="slug" value={slug} onChange={(event) => setSlug(normalizeSlugDraft(event.target.value))} placeholder="Generated from the game name" maxLength={140} /></label>
        </div>
        <div className={styles.coverField}>
          <label className="adminField">Cover image URL<input type="url" name="imageUrl" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} maxLength={2048} /></label>
          <label className="adminField">
            {uploading ? "Uploading cover…" : "Upload cover image"}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading || saving} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadCover(file);
            }} />
          </label>
        </div>
        <div className={styles.fieldGrid}>
          <label className="adminField">Rental description<textarea name="description" defaultValue={listing?.description ?? ""} maxLength={4000} /></label>
          <label className="adminField">
            Access instructions and delivery timing
            <textarea name="deliveryText" defaultValue={listing?.deliveryText ?? ""} maxLength={1000} />
            <span className="adminHint">Shown to shoppers. Keep credentials and private access links in protected delivery.</span>
          </label>
        </div>
        <div className={styles.fieldGrid}>
          <label className="adminField">SEO title<input name="seoTitle" defaultValue={listing?.seoTitle ?? ""} maxLength={70} /></label>
          <label className="adminField">SEO description<textarea name="seoDescription" defaultValue={listing?.seoDescription ?? ""} maxLength={170} /></label>
        </div>
        <label className="adminField">
          Setup and requirements
          <textarea name="requirements" defaultValue={listing?.requirements ?? ""} maxLength={3000} />
          <span className="adminHint">Visible below the rental options. Include confirmed edition, compatibility and setup details.</span>
        </label>
        <fieldset>
          <legend>Game-specific FAQs</legend>
          {faqs.map((faq) => (
            <div key={faq.key} className={styles.fieldGrid}>
              <label className="adminField">Question
                <input required maxLength={200} value={faq.question} onChange={(event) => {
                  const question = event.target.value;
                  setFaqs((current) => current.map((row) => row.key === faq.key ? { ...row, question } : row));
                }} />
              </label>
              <label className="adminField">Answer
                <textarea required maxLength={1200} value={faq.answer} onChange={(event) => {
                  const answer = event.target.value;
                  setFaqs((current) => current.map((row) => row.key === faq.key ? { ...row, answer } : row));
                }} />
              </label>
              <button className="adminButton" type="button" onClick={() => setFaqs((current) => current.filter((row) => row.key !== faq.key))}>Remove FAQ</button>
            </div>
          ))}
          <button className="adminButton" type="button" disabled={faqs.length >= 8} onClick={() => {
            const key = crypto.randomUUID();
            setFaqs((current) => [...current, { key, question: "", answer: "" }]);
          }}>Add FAQ</button>
        </fieldset>
        <fieldset>
          <legend>Rental stock</legend>
          <p className="adminHint">Enter how many buyers can rent this game at the same time on each console. Each console shares its stock across all durations.</p>
          <div className={styles.fieldGrid}>
            <label className="adminField">PS5 stock
              <input name="stock-ps5" type="number" min={0} max={1000} required defaultValue={listing?.inventory?.ps5 ?? 0} />
            </label>
            <label className="adminField">Xbox Series X|S stock
              <input name="stock-xbox" type="number" min={0} max={1000} required defaultValue={listing?.inventory?.xbox ?? 0} />
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Platform offers</legend>
          {offers.map((offer) => (
            <div className={styles.offerGrid} key={offer.key}>
              <label className="adminField">
                Platform
                <select value={offer.platform} disabled={offer.saved} onChange={(event) => updateOffer(offer.key, { platform: event.target.value as RentalPlatform })}>
                  {Object.entries(rentalPlatforms).map(([platform, label]) => <option key={platform} value={platform}>{label}</option>)}
                </select>
              </label>
              <label className="adminField">Days<input type="number" min="1" max="30" value={offer.days} required readOnly={offer.saved} onChange={(event) => updateOffer(offer.key, { days: event.target.value })} /></label>
              <label className="adminField">Price (USD)<input inputMode="decimal" value={offer.price} required onChange={(event) => updateOffer(offer.key, { price: event.target.value })} /></label>
              <label className={styles.check}><input type="checkbox" checked={offer.active} onChange={(event) => updateOffer(offer.key, { active: event.target.checked })} /> Active</label>
              {offer.saved ? null : <button className="adminButton" type="button" onClick={() => setOffers((current) => current.filter((row) => row.key !== offer.key))}>Remove</button>}
            </div>
          ))}
          <button className="adminButton" type="button" disabled={offers.length >= 32} onClick={addOffer}>Add platform offer</button>
        </fieldset>
        <fieldset>
          <legend>Storefront visibility</legend>
          <label className={styles.check}><input type="checkbox" name="featured" defaultChecked={listing?.featured} /> Feature in the rentals catalog</label>
          <label className={styles.check}><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /> Publish listing</label>
          {published ? (
            <label className={styles.check}>
              <input type="checkbox" name="fulfillmentReady" required />
              Approved access and enough capacity for every available offer
            </label>
          ) : null}
        </fieldset>
        {error ? <p className="adminNotice" role="alert">{error}</p> : null}
        <div className={styles.actions}>
          <button type="submit" className="adminButton primary" disabled={saving || uploading}>{saving ? "Saving…" : "Save listing"}</button>
          <button type="button" className="adminButton" disabled={saving || uploading} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </section>
  );
}

export default function RentalListingsPage() {
  const [listings, setListings] = useState<AdminRentalListing[]>([]);
  const [editor, setEditor] = useState<AdminRentalListing | "new" | null>(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let current = true;
    nestjsApi.rentals.list().then((rows) => {
      if (current) setListings(rows);
    }).catch((cause: unknown) => {
      if (current) setError(cause instanceof Error ? cause.message : "Rentals could not be loaded.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [refresh]);

  function reload() {
    setError("");
    setLoading(true);
    setRefresh((value) => value + 1);
  }

  function finishEditing(listing: AdminRentalListing) {
    setListings((rows) => rows.some((row) => row.id === listing.id)
      ? rows.map((row) => row.id === listing.id ? listing : row)
      : [listing, ...rows]);
    setEditor(null);
    setNotice(`${listing.name} saved as ${listing.published ? "published" : "draft"}.`);
  }

  return (
    <>
      <header className="adminPageHead">
        <div><h1>Rental listings</h1><p>Manage rental artwork, platform offers, and the Storefront search listing.</p></div>
        {!editor ? <button className="adminButton primary" type="button" onClick={() => { setEditor("new"); setNotice(""); }}>Add rental</button> : null}
      </header>
      {notice ? <div className="adminSuccess" role="status">{notice}</div> : null}
      {editor ? (
        <ListingEditor listing={editor === "new" ? undefined : editor} onCancel={() => setEditor(null)} onSave={finishEditing} />
      ) : loading ? (
        <p role="status">Loading rental listings…</p>
      ) : error ? (
        <div className="adminNotice" role="alert">{error} <button type="button" className="adminButton" onClick={reload}>Retry</button></div>
      ) : listings.length === 0 ? (
        <div className={`adminPanel ${styles.empty}`}>No rental listings yet.</div>
      ) : (
        <div className="adminOrderTableShell">
          <table className={`adminOrderTable ${styles.table}`}>
            <thead><tr><th scope="col">Game</th><th scope="col">Availability</th><th scope="col">Active offers</th><th scope="col">From (USD)</th><th scope="col">Edit</th></tr></thead>
            <tbody>
              {listings.map((listing) => {
                const active = listing.offers.filter((offer) => offer.active);
                return (
                  <tr key={listing.id}>
                    <td><strong>{listing.name}</strong><small>/rentals/{listing.slug}</small></td>
                    <td><span className={`adminBadge ${listing.published ? "published" : "draft"}`}>{listing.published ? "Published" : "Draft"}</span></td>
                    <td>{active.length}</td>
                    <td>{active.length ? rentalMoney(Math.min(...active.map((offer) => offer.priceMinor))) : "—"}</td>
                    <td><button type="button" className="adminButton" onClick={() => { setEditor(listing); setNotice(""); }} aria-label={`Edit ${listing.name}`}>Edit</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
