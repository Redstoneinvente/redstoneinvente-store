import { unsupportedModels } from "@/config/unsupported";
import { contacts } from "@/config/store";

const requestHref = (model: string) =>
  `mailto:${contacts.support}?subject=${encodeURIComponent(`Skin request: Sony ${model}`)}&body=${encodeURIComponent(
    `Hi Redstoneinvente,\n\nI'd like a skin for my Sony ${model}.\n\nDesign I'm interested in (Prototype, Prototype Glow, other):\nCountry:\n\nThanks!`,
  )}`;

/** "Currently unsupported" models, each with a request button (opens an email, no account needed). */
export function UnsupportedModels() {
  const series = [...new Set(unsupportedModels.map((m) => m.series))];
  return (
    <section id="unsupported" className="unsupported" aria-labelledby="unsupported-title">
      <div className="section-head">
        <div className="stack">
          <span className="eyebrow">Not cut yet</span>
          <h2 id="unsupported-title">Currently unsupported</h2>
        </div>
        <p className="muted" style={{ maxWidth: "40ch" }}>
          We don’t make skins for these yet. Request yours so we know which models to work on next.
        </p>
      </div>
      {series.map((s) => (
        <div key={s} className="unsupported-series">
          <h3>{s}</h3>
          <ul>
            {unsupportedModels
              .filter((m) => m.series === s)
              .map((m) => (
                <li key={m.name} className="unsupported-item">
                  <span>{m.name}</span>
                  <a className="btn btn-ghost btn-small" href={requestHref(m.name)} aria-label={`Request a skin for the Sony ${m.name}`}>
                    Request
                  </a>
                </li>
              ))}
          </ul>
        </div>
      ))}
      <p className="small muted">
        Not listed? <a href={requestHref("Xperia (model: …)")}>Request another model</a>.
      </p>
    </section>
  );
}
