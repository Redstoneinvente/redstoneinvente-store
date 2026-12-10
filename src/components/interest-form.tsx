"use client";

import { useActionState, useId } from "react";
import { registerInterest, type InterestState } from "@/app/actions";
import { contacts } from "@/config/store";
import { LINKS_MODE, STATIC_PREVIEW } from "@/lib/base";

export function InterestForm({
  device,
  design,
  deviceName,
  devices,
}: {
  device?: string;
  design?: string;
  deviceName?: string;
  devices?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<InterestState, FormData>(
    STATIC_PREVIEW
      ? async () => ({ ok: true, message: "Sign-ups are off in this preview. On the live store this registers your email." })
      : registerInterest,
    null,
  );
  const id = useId();
  if (LINKS_MODE) {
    // No server to store sign-ups: ask by email instead.
    const what = [deviceName && `Sony ${deviceName}`, design && `(${design})`].filter(Boolean).join(" ") || "a model you don’t list yet";
    const href = `mailto:${contacts.support}?subject=${encodeURIComponent(`Notify me: ${what}`)}&body=${encodeURIComponent(`Hi Redstoneinvente,\n\nPlease email me when a skin for ${what} is available.\n\nThanks!`)}`;
    return (
      <p>
        <a className="btn btn-ghost" href={href}>Email me when it’s available</a>
      </p>
    );
  }
  if (state?.ok) return <p className="alert alert-ok" role="status">{state.message}</p>;
  return (
    <form action={action} className="form" noValidate>
      {device ? (
        <input type="hidden" name="device" value={device} />
      ) : (
        <div className="field">
          <label htmlFor={`${id}-d`}>Your Xperia</label>
          <select id={`${id}-d`} name="device" className="input" required defaultValue="">
            <option value="" disabled>Choose a model</option>
            {devices?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            <option value="other">Another model</option>
          </select>
          <input name="other" className="input" placeholder="If another model, which one?" aria-label="Other model" maxLength={80} />
        </div>
      )}
      {design && <input type="hidden" name="design" value={design} />}
      <div className="field">
        <label htmlFor={`${id}-e`}>Email</label>
        <input id={`${id}-e`} name="email" type="email" autoComplete="email" className="input" required aria-invalid={state && !state.ok ? true : undefined} aria-describedby={`${id}-h`} />
        <span id={`${id}-h`} className="hint">
          One email if a vinyl skin{deviceName ? ` for the ${deviceName}` : ""} becomes available. No release date is promised.
        </span>
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      {state && !state.ok && <p className="err" role="alert">{state.message}</p>}
      <div><button className="btn" disabled={pending}>{pending ? "Saving…" : "Register interest"}</button></div>
    </form>
  );
}
