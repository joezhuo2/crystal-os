import type { Transaction } from "@/contexts/AppContext";
import { categorise } from "@/lib/finance";
import type { CategoryRule } from "@/lib/finance";
import { db } from "@/lib/localDb";
import type { MailItem, MailTransfer } from "@/lib/mail";
import { mailPurchases, mailTransfers } from "@/lib/mailPurchases";

export async function inDatabase(sourceId: string) {
  const { data, error } = await db.from("transactions").select("id").eq("source_id", sourceId);
  return !!error || (data?.length ?? 0) > 0;
}

interface ImportContext {
  items: MailItem[];
  transfers: MailTransfer[];
  known: ReadonlySet<string>;
  rules: CategoryRule[];
  history: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id">) => Promise<void>;
}

export async function importMailTransactions({ items, transfers, known, rules, history, addTransaction }: ImportContext): Promise<string[]> {
  const entries = [...mailPurchases(items, known).map((p) => ({ ...p, type: "expense" as const })), ...mailTransfers(transfers, known)];
  const names: string[] = [];
  for (const e of entries) {
    if (await inDatabase(e.sourceId)) continue;
    await addTransaction({ name: e.name, amount: e.amount, type: e.type, categoryId: categorise(e.name, rules, history), date: e.date, sourceId: e.sourceId });
    names.push(e.name);
  }
  return names;
}
