import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { policies, store, type PolicyId } from "@/config/store";
import { Draft } from "@/components/fact";
import { visible } from "@/lib/fact";

export async function generateMetadata({ params }: PageProps<"/policies/[id]">): Promise<Metadata> {
  const p = policies[(await params).id as PolicyId];
  return p ? { title: p.title } : {};
}

export default async function Policy({ params }: PageProps<"/policies/[id]">) {
  const p = policies[(await params).id as PolicyId];
  if (!p) notFound();
  const body = visible(p.body);
  const email = store.contactEmail();
  return (
    <div className="wrap" style={{ paddingBottom: 96 }}>
      <header className="page-head"><h1 style={{ fontSize: "clamp(32px,4vw,48px)" }}>{p.title}{body?.isDraft && <Draft />}</h1></header>
      <div className="prose band-tight stack">
        {body ? (
          body.value.map((x) => <p key={x}>{x}</p>)
        ) : (
          <p>This policy is being finalised. Questions? {email ? <a href={`mailto:${email}`}>{email}</a> : <Link href="/support#contact">Contact us</Link>}</p>
        )}
      </div>
    </div>
  );
}
