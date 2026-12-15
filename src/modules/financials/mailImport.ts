import type { FinancialCategory, Transaction } from "@/contexts/AppContext";
import { askAi, parseJsonReply } from "@/lib/ai";
import { categorise } from "@/lib/finance";
import type { CategoryRule } from "@/lib/finance";
import { db } from "@/lib/localDb";
import type { MailItem, MailTransfer } from "@/lib/mail";
import { mailPurchases, mailTransfers } from "@/lib/mailPurchases";
import { vaultAi } from "@/lib/vaultSettings";

export async function inDatabase(sourceId: string) {
  const { data, error } = await db.from("transactions").select("id").eq("source_id", sourceId);
  return !!error || (data?.length ?? 0) > 0;
}

export async function aiCategories(names: string[], categories: Pick<FinancialCategory, "id" | "name">[]): Promise<Map<string, string>> {
  const ai = vaultAi();
  const unique = [...new Set(names)].slice(0, 60);
  if (!ai || unique.length === 0 || categories.length === 0) return new Map();
  try {
    const reply = await askAi({
      provider: ai.provider,
      model: ai.model || undefined,
      maxTokens: 2000,
      system: "You sort bank transactions into budget categories. Reply with JSON only: an object mapping each transaction name to one category id from the list, or null when none fits.",
      messages: [{ role: "user", content: JSON.stringify({ categories: categories.map((c) => ({ id: c.id, name: c.name })), transactions: unique }) }],
    });
    const picked = parseJsonReply<Record<string, unknown>>(reply);
    const ids = new Set(categories.map((c) => c.id));
    return new Map(unique.flatMap((n) => (typeof picked?.[n] === "string" && ids.has(picked[n] as string) ? [[n, picked[n] as string]] : [])));
  } catch (err) {
    console.warn("[crystal-os] AI categories failed:", err);
    return new Map();
  }
}

interface ImportContext {
  items: MailItem[];
  transfers: MailTransfer[];
  known: ReadonlySet<string>;
  rules: CategoryRule[];
  history: Transaction[];
  categories: Pick<FinancialCategory, "id" | "name">[];
  addTransaction: (tx: Omit<Transaction, "id">) => Promise<void>;
}

export async function importMailTransactions({ items, transfers, known, rules, history, categories, addTransaction }: ImportContext): Promise<string[]> {
  const entries = [];
  for (const e of [...mailPurchases(items, known).map((p) => ({ ...p, type: "expense" as const, currency: undefined })), ...mailTransfers(transfers, known)]) {
    if (!(await inDatabase(e.sourceId))) entries.push({ ...e, categoryId: categorise(e.name, rules, history) });
  }
  const guessed = await aiCategories(entries.filter((e) => !e.categoryId).map((e) => e.name), categories);
  for (const e of entries) {
    await addTransaction({ name: e.name, amount: e.amount, type: e.type, categoryId: e.categoryId || guessed.get(e.name) || "", date: e.date, sourceId: e.sourceId, ...(e.currency ? { currency: e.currency } : {}) });
  }
  return entries.map((e) => e.name);
}

export const isMailSource = (sourceId?: string | null) => !!sourceId && (sourceId.startsWith("mail:") || sourceId.startsWith("order:"));

export function learnedRule(tx: Pick<Transaction, "name" | "categoryId" | "sourceId">, categoryId: string, rules: CategoryRule[]): Omit<CategoryRule, "id"> & { id?: string } | null {
  const keyword = tx.name.trim();
  if (!isMailSource(tx.sourceId) || !categoryId || categoryId === tx.categoryId || !keyword) return null;
  const same = rules.find((r) => r.keyword.trim().toLowerCase() === keyword.toLowerCase());
  if (same?.categoryId === categoryId) return null;
  return same ? { id: same.id, keyword: same.keyword, categoryId } : { keyword, categoryId };
}
