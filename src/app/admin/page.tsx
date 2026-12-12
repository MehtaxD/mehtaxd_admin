import Link from "next/link";
import { ArrowIcon, Gamepad2, Headset, Package, ShoppingBag } from "@/components/icons";
import { AdminSalesSummary } from "@/components/admin-sales-summary";
import styles from "./overview.module.css";

export default function AdminDashboard() {
  return (
    <div className={styles.overview}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Store overview</h1>
          <p>Check sales and jump to the tools you use to run the store.</p>
        </div>
        <Link className="adminButton primary" href="/admin/orders">
          <ShoppingBag size={16} /> View orders
        </Link>
      </header>
      <AdminSalesSummary />
      <section className={styles.shortcuts} aria-labelledby="store-tools-heading">
        <h2 id="store-tools-heading">Store tools</h2>
        <div className={styles.links}>
          <Link className="adminQuick" href="/admin/analytics"><ArrowIcon size={17} /> Sales analytics</Link>
          <Link className="adminQuick" href="/admin/rentals/requests"><Gamepad2 size={17} /> Rental requests</Link>
          <Link className="adminQuick" href="/admin/chats"><Headset size={17} /> Open chats</Link>
          <Link className="adminQuick" href="/admin/games"><Gamepad2 size={17} /> Manage games</Link>
          <Link className="adminQuick" href="/admin/categories"><Package size={17} /> Manage categories</Link>
          <Link className="adminQuick" href="/admin/products"><Package size={17} /> Manage products</Link>
          <Link className="adminQuick" href="/admin/content"><ArrowIcon size={17} /> Edit content</Link>
          <Link className="adminQuick" href="/admin/seo"><ArrowIcon size={17} /> SEO controls</Link>
        </div>
      </section>
    </div>
  );
}
