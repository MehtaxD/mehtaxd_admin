import Link from "next/link";
import { AdminSalesSummary } from "@/components/admin-sales-summary";
import styles from "../overview.module.css";

export default function AdminAnalyticsPage() {
  return (
    <div className={styles.overview}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Sales analytics</h1>
          <p>See how many orders came in, what buyers paid, and how much was refunded.</p>
        </div>
        <Link className="adminButton" href="/admin/orders">View orders</Link>
      </header>
      <AdminSalesSummary detailed />
    </div>
  );
}
