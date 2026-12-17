/**
 * Fenced-block contract — a research-paper plan for the student to review, modeled on
 * Claude Code's own plan-mode review step:
 *
 * ```paper-plan
 * {
 *   "title": "Working title",
 *   "style": "ieee",
 *   "abstract_sketch": "1-3 sentence summary of the intended argument/contribution.",
 *   "sections": [
 *     { "heading": "Introduction", "summary": "What this section will cover." },
 *     { "heading": "Related Work", "summary": "..." }
 *   ],
 *   "sources_needed": ["A short note on what research/sources are still needed, if any"]
 * }
 * ```
 *
 * - `title`, `style`, and `abstract_sketch`: required non-empty strings. `style` is a
 *   short free-form label (e.g. "ieee", "apa7") — rendered verbatim, just upper-cased,
 *   as a badge; this component doesn't validate it against a fixed set of styles.
 * - `sections`: required, at least one `{ heading, summary }` pair, rendered as a
 *   numbered outline in the given order. `summary` may be an empty string; `heading`
 *   may not.
 * - `sources_needed`: optional array of strings. Omit it, or send an empty array, when
 *   nothing further is needed — the section is only shown when it's non-empty.
 *
 * Two buttons below the plan are pure chat-message shortcuts, not real approval logic:
 * "Approve & Write" sends a fixed confirmation sentence; "Request Changes" sends
 * nothing and just focuses the composer (passing the plan's title along, so the
 * composer can show an explicit "Requesting changes to <title>" banner — see
 * Composer.tsx's `requestingChangesFor`) so the student types their own tweaks. What
 * either message actually causes next (which tool gets called, what "approved" means)
 * is entirely up to the backend orchestration/model layer — this component has no
 * opinion on it and does not try to detect approval from later chat content.
 *
 * Only the single most recent paper-plan block in the visible conversation should ever
 * show these buttons as clickable — an earlier plan, superseded by a newer one, always
 * renders read-only. That decision is made one level up by scanning the full message
 * list for the last message containing a ```paper-plan fence (see
 * lib/paperPlanIndex.ts + ChatPane.tsx) and passed in here as the `interactive` prop;
 * this component itself has no access to (and makes no assumption about) any other
 * plan blocks that may exist elsewhere in the conversation.
 *
 * Being the latest plan is not the same as being unanswered, though: approving THIS
 * exact plan never produces a newer plan block (Newton's reply is the written paper,
 * not another plan), so `interactive` alone would leave "Approve & Write" clickable
 * forever — a real, paid `write_research_paper` run each time. Locked the same way
 * ArtifactPlanCard.tsx's "Build it" is: local state for the instant it's clicked, plus
 * `answeredWith` (the next message's text, if any — see CodeBlock.tsx's
 * `nextMessageContent`) so a remount or reload finds it already locked too.
 */
import { useState } from "react";

interface PaperPlanSection {
  heading: string;
  summary: string;
}

interface PaperPlanBlock {
  title: string;
  style: string;
  abstract_sketch: string;
  sections: PaperPlanSection[];
  sources_needed?: string[];
}

interface PaperPlanCardProps {
  json: string;
  /** Sends the fixed "Approve & Write" confirmation message. */
  onApprove: (text: string) => void;
  /** Focuses the composer for "Request Changes" — sends nothing itself. Called with
   * this plan's title, so the composer can show which plan changes are being
   * requested for. */
  onRequestChanges: (title: string) => void;
  /** Whether this is the most recent paper-plan block in the visible conversation (see
   * the contract comment above). Only then do the action buttons render as clickable. */
  interactive: boolean;
  /** The plain text of the chat message right after this one, if any — the same
   * `nextMessageContent` prop OptionsPicker/StepCheck/Checkpoint/ArtifactPlanCard use.
   * Its mere existence means this plan was already acted on, so the actions render
   * locked even after a remount or a reload. */
  answeredWith?: string;
  /** True while this message is still streaming in — the JSON inside this fence is
   * necessarily incomplete on every render until the model finishes emitting it, so
   * `parsePaperPlan` fails on every one of those in-between renders. Render nothing
   * rather than the error box in that case; the real card appears the moment the fence
   * closes and the JSON actually parses. */
  streaming?: boolean;
}

export const APPROVE_MESSAGE = "Looks good — go ahead and write it.";
export const WRITING_NOTE = "Writing your paper — it'll appear in your Documents when it's ready.";

/** The card numbers its own outline (an <ol>), so a heading the model already wrote as "1. Introduction"
 * would read "1. 1. Introduction". Drops one leading "1." / "2)" / "3 -" style number. */
export function stripLeadingNumber(heading: string): string {
  const stripped = heading.replace(/^\s*\d+\s*[.):-]\s+/, "").trim();
  return stripped || heading;
}

function parsePaperPlan(json: string): PaperPlanBlock | null {
  try {
    const parsed = JSON.parse(json);
    if (typeof parsed.title !== "string" || !parsed.title.trim()) return null;
    if (typeof parsed.style !== "string" || !parsed.style.trim()) return null;
    if (typeof parsed.abstract_sketch !== "string" || !parsed.abstract_sketch.trim()) return null;
    if (!Array.isArray(parsed.sections) || parsed.sections.length === 0) return null;

    const sections: PaperPlanSection[] = [];
    for (const raw of parsed.sections) {
      if (!raw || typeof raw.heading !== "string" || !raw.heading.trim()) return null;
      if (typeof raw.summary !== "string") return null;
      sections.push({ heading: stripLeadingNumber(raw.heading), summary: raw.summary });
    }

    let sourcesNeeded: string[] | undefined;
    if (parsed.sources_needed !== undefined) {
      if (
        !Array.isArray(parsed.sources_needed) ||
        !parsed.sources_needed.every((s: unknown) => typeof s === "string")
      ) {
        return null;
      }
      sourcesNeeded = parsed.sources_needed;
    }

    return {
      title: parsed.title,
      style: parsed.style,
      abstract_sketch: parsed.abstract_sketch,
      sections,
      sources_needed: sourcesNeeded,
    };
  } catch {
    return null;
  }
}

function PaperPlanCard({
  json,
  onApprove,
  onRequestChanges,
  interactive,
  answeredWith,
  streaming,
}: PaperPlanCardProps) {
  const [sent, setSent] = useState(false);
  const plan = parsePaperPlan(json);

  if (!plan) {
    if (streaming) return null;
    return <div className="paper-plan-card paper-plan-card--error">Couldn't render this plan.</div>;
  }

  const locked = sent || answeredWith !== undefined;

  function handleApprove() {
    // Guard the handler too, not just the disabled attribute: a double-click can land
    // two events before React re-renders, and each one is a real, paid write_research_paper run.
    if (locked) return;
    setSent(true);
    onApprove(APPROVE_MESSAGE);
  }

  return (
    <div className="paper-plan-card">
      <div className="paper-plan-card__header">
        <span className="paper-plan-card__style-badge">{plan.style.toUpperCase()}</span>
        <h3 className="paper-plan-card__title">{plan.title}</h3>
      </div>
      <p className="paper-plan-card__abstract">{plan.abstract_sketch}</p>
      <ol className="paper-plan-card__sections">
        {plan.sections.map((section, i) => (
          <li key={i} className="paper-plan-card__section">
            <div className="paper-plan-card__section-heading">{section.heading}</div>
            {section.summary && <div className="paper-plan-card__section-summary">{section.summary}</div>}
          </li>
        ))}
      </ol>
      {plan.sources_needed && plan.sources_needed.length > 0 && (
        <div className="paper-plan-card__sources">
          <div className="eyebrow">Sources still needed</div>
          <ul>
            {plan.sources_needed.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </div>
      )}
      {!interactive ? (
        <div className="paper-plan-card__stale-note">A newer plan has replaced this one.</div>
      ) : locked ? (
        <div className="paper-plan-card__locked-note">{WRITING_NOTE}</div>
      ) : (
        <div className="paper-plan-card__actions">
          <button type="button" className="btn-primary" onClick={handleApprove}>
            Approve &amp; Write
          </button>
          <button type="button" className="btn-secondary" onClick={() => onRequestChanges(plan.title)}>
            Request Changes
          </button>
        </div>
      )}
    </div>
  );
}

export default PaperPlanCard;
