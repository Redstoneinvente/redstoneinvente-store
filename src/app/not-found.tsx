import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap stack-l" style={{ paddingBlock: "80px 120px" }}>
      <h1 style={{ fontSize: "clamp(32px,4vw,48px)" }}>Page not found.</h1>
      <p className="lede">The link may be old, or the page has moved.</p>
      <div className="hero-actions"><Link className="btn" href="/shop">Choose your Xperia</Link><Link className="link-arrow" href="/">Home</Link></div>
    </div>
  );
}
