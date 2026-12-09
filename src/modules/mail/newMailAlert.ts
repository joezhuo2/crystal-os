import type { MailItem } from "@/lib/mail";
import type { PlannedAlert } from "@/lib/notifications";

const subjectOf = (item: MailItem) => item.subject.trim() || "(No subject)";

export function newMailAlert(baseline: ReadonlySet<string> | null, items: MailItem[]): PlannedAlert | null {
  if (!baseline) return null;
  const fresh = items.filter((i) => !baseline.has(i.id)).sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
  if (fresh.length === 0) return null;
  const key = `mail:${fresh.map((i) => i.id).sort().join(",")}`;
  if (fresh.length === 1) return { key, title: `New mail from ${fresh[0].from}`, body: subjectOf(fresh[0]) };
  return { key, title: `${fresh.length} new emails`, body: fresh.slice(0, 2).map(subjectOf).join(" · ") };
}
