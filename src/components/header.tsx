"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LINKS_MODE } from "@/lib/base";
import { useCart } from "./cart";

const NAV = [
  { href: "/shop", label: "Shop" },
  { href: "/printables", label: "Free printables", hide: true },
  { href: "/support", label: "Support", hide: true },
  { href: "/account", label: "Account" },
];

export function Header() {
  const path = usePathname();
  const { count, ready } = useCart();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="header" data-scrolled={scrolled}>
      <div className="wrap header-in">
        <Link href="/" className="wordmark" aria-label="Redstoneinvente home">
          <span className="wordmark-mark" aria-hidden="true" />
          Redstoneinvente
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={n.hide ? "nav-hide" : undefined}
              aria-current={path.startsWith(n.href) ? "page" : undefined}
            >
              {n.label}
            </Link>
          ))}
          {!LINKS_MODE && <Link href="/cart" className="cart-link" aria-current={path === "/cart" ? "page" : undefined}>
            Cart
            <span className="cart-count" aria-label={ready ? `${count} item${count === 1 ? "" : "s"}` : undefined}>
              {ready ? count : ""}
            </span>
          </Link>}
        </nav>
      </div>
    </header>
  );
}
