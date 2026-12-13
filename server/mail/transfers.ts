import { classify } from "./classify";
import { extractOrderDetails } from "./details";
import type { FetchedMessage, MailDigest, MailItem, MailTransfer, StoredAccount } from "./types";

const DAY_MS = 86_400_000;
const INTERAC = /@payments\.interac\.ca$/i;
const AMOUNT = String.raw`\$([\d,]+(?:\.\d{1,2})?)`;
const FORMS: { pattern: RegExp; type: MailTransfer["type"]; prefix: string }[] = [
  { pattern: new RegExp(String.raw`^you(?:'|’)ve received ${AMOUNT} from (.+?) and it has been (?:automatically )?deposited`, "i"), type: "income", prefix: "from" },
  { pattern: new RegExp(String.raw`^your ${AMOUNT} transfer to (.+?) has been (?:successfully )?deposited`, "i"), type: "expense", prefix: "to" },
  { pattern: new RegExp(String.raw`^the request for ${AMOUNT} transfer to (.+?) was (?:successfully )?deposited`, "i"), type: "expense", prefix: "to" },
];
const ACCEPTED = new RegExp(String.raw`^(.+?) has accepted your transfer of ${AMOUNT}`, "i");

export const transferId = (accountId: string, messageId: string) => `${accountId}:${messageId}`;

export function parseTransfer(accountId: string, m: FetchedMessage): MailTransfer | null {
  if (!INTERAC.test(m.fromAddress)) return null;
  const subject = m.subject.replace(/^\s*interac e-transfer:\s*/i, "").trim();
  const build = (name: string, raw: string, type: MailTransfer["type"], prefix: string): MailTransfer | null => {
    const amount = Number(raw.replace(/,/g, ""));
    return amount > 0 ? { id: transferId(accountId, m.messageId), name: `e-Transfer ${prefix} ${name.trim()}`, amount, type, receivedAt: m.receivedAt } : null;
  };
  for (const { pattern, type, prefix } of FORMS) {
    const match = subject.match(pattern);
    if (match) return build(match[2], match[1], type, prefix);
  }
  const accepted = subject.match(ACCEPTED);
  return accepted ? build(accepted[1], accepted[2], "expense", "to") : null;
}

export function toMailItem(account: StoredAccount, m: FetchedMessage): MailItem | null {
  const { category, confident, ...extras } = classify(m, new Date(m.receivedAt));
  if (!category) return null;
  return {
    id: transferId(account.id, m.messageId),
    accountId: account.id,
    provider: account.provider,
    account: account.email,
    category,
    confident,
    classifiedBy: "rules",
    from: m.from,
    fromAddress: m.fromAddress,
    subject: m.subject,
    snippet: m.snippet,
    receivedAt: m.receivedAt,
    url: m.url,
    ...extras,
  };
}

export const SCAN_DAYS = 365;

export const scanQuery = (now: number) =>
  `after:${Math.floor((now - SCAN_DAYS * DAY_MS) / 1000)} (from:payments.interac.ca OR subject:(card OR purchase OR transaction OR charged OR activity))`;

export async function scanTransactions(
  accounts: StoredAccount[],
  search: (account: StoredAccount) => Promise<FetchedMessage[]>,
): Promise<Pick<MailDigest, "items" | "transfers" | "errors">> {
  const items: MailItem[] = [];
  const transfers: MailTransfer[] = [];
  const errors: MailDigest["errors"] = [];
  await Promise.all(
    accounts.map(async (account) => {
      try {
        for (const m of await search(account)) {
          const transfer = parseTransfer(account.id, m);
          if (transfer) {
            transfers.push(transfer);
            continue;
          }
          const item = toMailItem(account, m);
          if (item?.category !== "order") continue;
          const details = extractOrderDetails(item.subject, m.text ?? m.snippet);
          items.push(details.length ? { ...item, details } : item);
        }
      } catch (err) {
        errors.push({ accountId: account.id, account: account.email, message: err instanceof Error ? err.message : String(err) });
      }
    }),
  );
  return { items, transfers, errors };
}
