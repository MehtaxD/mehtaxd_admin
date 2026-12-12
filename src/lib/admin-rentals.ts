export const rentalPlatforms = {
  ps5: "PS5",
  xbox: "Xbox Series X|S",
} as const;

export type RentalPlatform = keyof typeof rentalPlatforms;

export interface RentalOfferInput {
  platform: RentalPlatform;
  days: number;
  priceMinor: number;
  active: boolean;
}

export interface RentalListingFields {
  slug: string;
  name: string;
  imageUrl: string | null;
  description: string | null;
  requirements?: string | null;
  faqs?: Array<{ question: string; answer: string }>;
  seoTitle: string | null;
  seoDescription: string | null;
  published: boolean;
  featured?: boolean;
  inventory?: Record<RentalPlatform, number>;
  deliveryText: string | null;
}

export interface AdminRentalListing extends RentalListingFields {
  id: string;
  productId: string;
  offers: Array<RentalOfferInput & { id: string }>;
}

export interface RentalListingInput extends RentalListingFields {
  offers: RentalOfferInput[];
  fulfillmentReady?: boolean;
}

export const rentalOrderStatuses = {
  needs_access_removal: "Needs access removal",
  needs_delivery: "Needs delivery",
  active: "Active",
  unpaid: "Unpaid",
  closed: "Closed",
} as const;

export interface AdminRentalOrder {
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  customerName?: string | null;
  name: string;
  platform: RentalPlatform;
  days: number;
  status: keyof typeof rentalOrderStatuses;
  startsAt: string | null;
  endsAt: string | null;
  paidAt?: string | null;
}

export type RentalAction = "activate" | "remove" | "correct";

export interface RentalRequestGroup {
  title: string;
  platform: RentalPlatform;
  buyers: number;
  last30Days: number;
  status: "active" | "archived" | "spam";
  durations: Array<{ days: number; count: number; medianBudgetMinor: number | null }>;
}

export interface AdminRentalRequests {
  paused: boolean;
  groups: RentalRequestGroup[];
}

export interface RentalRequestShopper {
  customerId: string;
  displayName: string | null;
  email: string | null;
  contactMethod: "discord" | "whatsapp" | null;
  contactValue: string | null;
  days: number;
  maxBudgetMinor: number | null;
}

export interface RentalRequestShoppers {
  shoppers: RentalRequestShopper[];
  hasNextPage: boolean;
}

export const RENTAL_DAY_MS = 24 * 60 * 60 * 1000;

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const rentalTimestamp = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const istInputDate = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function rentalMoney(priceMinor: number) {
  return usd.format(priceMinor / 100);
}

export function rentalDate(value: string | number | null) {
  return value === null ? "—" : `${rentalTimestamp.format(new Date(value))} IST`;
}

export function rentalDateInput(value: string | number) {
  return istInputDate.format(new Date(value)).replace(" ", "T");
}
