import { isTestEnv } from "./env.ts";

/**
 * A statement about the physical product, a policy or an operating detail.
 * Unconfirmed facts are never shown in production. In local/staging they are
 * shown with a visible "draft" marker so you can review the copy in place.
 */
export type Fact<T = string> = { value: T; confirmed: boolean };

export const confirmed = <T,>(value: T): Fact<T> => ({ value, confirmed: true });
export const draft = <T,>(value: T): Fact<T> => ({ value, confirmed: false });

export type Visible<T> = { value: T; isDraft: boolean } | null;

/** Returns the fact if it may be shown in this environment, else null. */
export function visible<T>(fact: Fact<T> | null | undefined): Visible<T> {
  if (!fact) return null;
  if (fact.confirmed) return { value: fact.value, isDraft: false };
  if (isTestEnv()) return { value: fact.value, isDraft: true };
  return null;
}
