import type { Metadata } from "next";
import Link from "next/link";
import { story, store } from "@/config/store";
import { DeviceArt } from "@/components/device-art";

export const metadata: Metadata = {
  title: "About",
  description: "How free printable Xperia skins shared on Reddit became Redstoneinvente’s precision-cut vinyl skins.",
};

export default function About() {
  const community = store.communityUrl();
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 48 }}>
        <header className="page-head stack" style={{ maxWidth: 820 }}>
          <h1 style={{ fontSize: "clamp(34px,4.6vw,56px)" }}>From paper to vinyl.</h1>
        </header>
        <div className="cols band-tight">
          <div className="stage" style={{ aspectRatio: "3/4", display: "grid", placeItems: "center", alignSelf: "start", padding: 24 }}>
            <DeviceArt device="xperia-1-vi" className="fit-h" title="Xperia 1 VI rear outline" />
          </div>
          <div className="prose stack-l">
            <p className="lede" style={{ maxWidth: "none" }}>
              Redstoneinvente is a small studio in {story.location}, run by {story.founder}: an Xperia user designing for
              other Xperia users.
            </p>
            <p>
              It began with free printable paper skins for the Xperia, shared on Reddit. The posts passed 150 upvotes.
              People asked for more models, and some asked, unprompted, whether there could be a vinyl version.
            </p>
            <p>
              That’s what the vinyl line is: purpose-made, precision-cut skins, designed around each phone’s rear
              silhouette and camera module. The original printable designs stay free.
              {community && <> <a href={community}>See the original post</a>.</>}
            </p>
            <p>
              Redstoneinvente is independent. We use the Sony and Xperia names only to say which phones our skins fit.
            </p>
            <div className="hero-actions">
              <Link className="btn" href="/shop/xperia-1-vi">Shop Xperia 1 VI skins</Link>
              <Link className="link-arrow" href="/printables">Free printables</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
