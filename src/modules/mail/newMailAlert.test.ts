import { describe, expect, it } from "vitest";
import type { MailItem } from "@/lib/mail";
import { newMailAlert } from "./newMailAlert";

const mail = (id: string, from: string, subject: string, hour: number) =>
  ({ id, from, subject, receivedAt: new Date(2026, 11, 9, hour).toISOString() }) as MailItem;

const a = mail("a", "Bank", "Statement ready", 8);
const b = mail("b", "Shop", "Your order shipped", 9);
const c = mail("c", "Recruiter", "Interview invite", 10);
const d = mail("d", "Gas Co", "", 11);

describe("newMailAlert", () => {
  it("stays silent on the first load", () => {
    expect(newMailAlert(null, [a, b])).toBeNull();
  });

  it("stays silent when nothing is new", () => {
    expect(newMailAlert(new Set(["a", "b"]), [a, b])).toBeNull();
    expect(newMailAlert(new Set(["a", "b"]), [a])).toBeNull();
  });

  it("names the sender and subject of one new mail", () => {
    expect(newMailAlert(new Set(["a"]), [a, b])).toEqual({ key: "mail:b", title: "New mail from Shop", body: "Your order shipped" });
  });

  it("counts several new mails and lists the newest two subjects", () => {
    expect(newMailAlert(new Set(["a"]), [a, b, d, c])).toEqual({
      key: "mail:b,c,d",
      title: "3 new emails",
      body: "(No subject) · Interview invite",
    });
  });
});
