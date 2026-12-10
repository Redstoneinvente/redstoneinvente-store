import Link from "next/link";
import { store } from "@/config/store";

export function Footer() {
  const email = store.contactEmail();
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="stack">
            <Link href="/" className="wordmark">
              <span className="wordmark-mark" aria-hidden="true" />
              Redstoneinvente
            </Link>
            <p>Precision-cut vinyl skins for Sony Xperia, from a small studio in {store.origin.label}.</p>
          </div>
          <div>
            <h2>Shop</h2>
            <ul>
              <li><Link href="/shop/xperia-1-vi/prototype?colorway=glow">Prototype Glow</Link></li>
              <li><Link href="/shop">All Xperia models</Link></li>
              <li><Link href="/printables">Free printables</Link></li>
            </ul>
          </div>
          <div>
            <h2>Help</h2>
            <ul>
              <li><Link href="/account">Your orders</Link></li>
              <li><Link href="/support#fit">Check your model</Link></li>
              <li><Link href="/install">Installation</Link></li>
              <li><Link href="/policies/shipping">Shipping</Link></li>
              <li><Link href="/policies/returns">Returns</Link></li>
            </ul>
          </div>
          <div>
            <h2>Studio</h2>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li>{email ? <a href={`mailto:${email}`}>{email}</a> : <Link href="/support#contact">Contact</Link>}</li>
              <li><Link href="/support#contact">Business and press</Link></li>
              <li><Link href="/policies/privacy">Privacy</Link></li>
              <li><Link href="/policies/terms">Terms of sale</Link></li>
            </ul>
          </div>
        </div>
        <div className="legal">
          <p>{store.legal.trademark}</p>
          <p>© {new Date().getFullYear()} Redstoneinvente. Prices in US dollars.</p>
        </div>
      </div>
    </footer>
  );
}
