"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import styles from "./rentals.module.css";

const rentalTabs = [
  { href: "/admin/rentals", label: "Listings" },
  { href: "/admin/rentals/orders", label: "Orders" },
  { href: "/admin/rentals/requests", label: "Requests" },
] as const;

export default function RentalsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className={styles.page}>
      <nav className={styles.tabs} aria-label="Rental administration">
        {rentalTabs.map(({ href, label }) => (
          <Link key={href} className={`adminButton ${pathname === href ? "primary" : ""}`} href={href} aria-current={pathname === href ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
