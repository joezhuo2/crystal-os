const MAX_QUOTE = 2000;
const BLOCKS = "p, li, h1, h2, h3, h4, h5, h6, pre, tr, blockquote";

export function selectedText(log: HTMLElement | null): string {
  const sel = window.getSelection();
  if (!log || !sel || sel.isCollapsed || !sel.rangeCount) return "";
  const range = sel.getRangeAt(0).cloneRange();
  const from = log.contains(range.startContainer);
  const to = log.contains(range.endContainer);
  if (!from && !to) return "";
  if (!from) range.setStart(log, 0);
  if (!to) range.setEnd(log, log.childNodes.length);
  const part = range.cloneContents();
  part.querySelectorAll(".katex").forEach((el) => {
    const tex = el.querySelector("annotation")?.textContent;
    if (tex) el.replaceWith(`$${tex}$`);
  });
  part.querySelectorAll(BLOCKS).forEach((el) => el.append("\n"));
  part.querySelectorAll("td, th").forEach((el) => el.append(" "));
  return (part.textContent ?? "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim().slice(0, MAX_QUOTE);
}

export const withQuote = (quote: string, text: string) => (quote ? `${quote.replace(/^/gm, "> ")}\n\n${text}` : text);

export function splitQuote(turn: string): { quote: string; text: string } {
  const m = /^((?:> .*\n)+)\n([\s\S]+)$/.exec(turn);
  return m ? { quote: m[1]!.trimEnd().replace(/^> /gm, ""), text: m[2]! } : { quote: "", text: turn };
}
