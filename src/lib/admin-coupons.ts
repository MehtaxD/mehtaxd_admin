export type CouponKind = "percent" | "fixed";

export type CreateAdminCouponInput = {
  code: string;
  kind: CouponKind;
  value: number;
  minimumSubtotalMinor: number;
  expiresAt: string | null;
  maxUses: number | null;
};

export type AdminCoupon = CreateAdminCouponInput & {
  id: string;
  active: boolean;
  featured: boolean;
  usedCount: number;
  createdAt: string;
};

function usdCents(input: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) return NaN;
  const [dollars, cents = ""] = input.split(".");
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

export function readCouponInput(form: FormData): CreateAdminCouponInput {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const rawCode = field("code");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{2,31}$/.test(rawCode)) {
    throw new Error("Use 3 to 32 letters, numbers, hyphens, or underscores. Start with a letter or number.");
  }

  const kind = field("kind");
  if (kind !== "percent" && kind !== "fixed") {
    throw new Error("Choose a discount type.");
  }
  const rawValue = field("value");
  const value = kind === "fixed" ? usdCents(rawValue) : Number(rawValue);
  const validValue = kind === "fixed"
    ? Number.isSafeInteger(value) && value >= 1 && value <= 100_000_000
    : /^\d+$/.test(rawValue) && value >= 1 && value <= 99;
  if (!validValue) {
    throw new Error(kind === "fixed"
      ? "Enter a discount from $0.01 to $1,000,000.00 with up to two decimal places."
      : "Enter a whole percentage from 1 to 99.");
  }

  const minimumSubtotal = field("minimumSubtotal");
  const minimumSubtotalMinor = minimumSubtotal ? usdCents(minimumSubtotal) : 0;
  if (!Number.isSafeInteger(minimumSubtotalMinor) || minimumSubtotalMinor > 100_000_000) {
    throw new Error("Enter a minimum subtotal from $0.00 to $1,000,000.00 with up to two decimal places.");
  }

  const rawMaxUses = field("maxUses");
  const maxUses = rawMaxUses ? Number(rawMaxUses) : null;
  if (maxUses !== null && (!/^\d+$/.test(rawMaxUses) || maxUses < 1 || maxUses > 1_000_000)) {
    throw new Error("Enter a use limit from 1 to 1,000,000, or leave it blank.");
  }

  const rawExpiry = field("expiresAt");
  const expiry = rawExpiry ? new Date(rawExpiry) : null;
  if (expiry && (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now())) {
    throw new Error("Choose a future expiration date and time, or leave it blank.");
  }

  return {
    code: rawCode.toUpperCase(),
    kind,
    value,
    minimumSubtotalMinor,
    expiresAt: expiry?.toISOString() ?? null,
    maxUses,
  };
}
