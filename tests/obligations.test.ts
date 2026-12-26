import { describe, it, expect } from "vitest";
import { buildObligations } from "../src/app/lib/obligations";

const empty = { notes: [], structuredLoans: [], subscriptions: [], creditCards: [], insurance: [], householdReminders: [], societyNotices: [], loans: [] };
const now = new Date(2026, 10, 11, 12);
const card = (cardType: string) => ({ id: "c1", bankName: "SBI", cardName: "SBI RuPay", last4Digits: "1111", dueDate: 22, cardType });
const cardBills = (cardType: string) => buildObligations({ ...empty, creditCards: [card(cardType)] } as any, 45, 10, now).filter((o) => o.source === "card");

describe("buildObligations — card bills", () => {
  it("raises a bill for credit, corporate and RuPay UPI credit cards", () => {
    expect(cardBills("credit")).toHaveLength(1);
    expect(cardBills("corporate")).toHaveLength(1);
    expect(cardBills("rupay_upi")).toHaveLength(1);
  });
  it("raises none for debit, forex or prepaid cards", () => {
    expect(cardBills("debit")).toHaveLength(0);
    expect(cardBills("forex")).toHaveLength(0);
    expect(cardBills("prepaid")).toHaveLength(0);
  });
});

describe("buildObligations — late bills stay until paid", () => {
  const now2 = new Date(2026, 10, 15, 12);
  const card = { id: "c1", bankName: "HDFC", cardName: "Millennia", last4Digits: "4821", cardType: "credit", dueDate: 1, statementDue: 9000, statementDueFor: "2026-11" };
  it("keeps an unpaid card bill as overdue for weeks after the due date, with its amount", () => {
    const bills = buildObligations({ ...empty, creditCards: [card] } as any, 45, 10, now2).filter((o) => o.source === "card");
    expect(bills).toHaveLength(1);
    expect(bills[0]).toMatchObject({ overdue: true, amount: 9000 });
    expect(bills[0].dueAt.getDate()).toBe(1);
  });
  it("moves on to next month once that bill is marked paid", () => {
    const bills = buildObligations({ ...empty, creditCards: [{ ...card, statementPaidFor: "2026-11" }] } as any, 45, 10, now2).filter((o) => o.source === "card");
    expect(bills.map((o) => o.dueAt.getMonth())).toEqual([11]);
  });
  it("tracks bills for fuel and co-branded credit cards", () => {
    expect(buildObligations({ ...empty, creditCards: [{ ...card, cardType: "fuel" }] } as any, 45, 10, now2).filter((o) => o.source === "card")).toHaveLength(1);
  });
});

describe("buildObligations — chit instalments", () => {
  const now2 = new Date(2026, 10, 15, 12);
  const chit = { id: "k1", name: "Sharma chit", instalment: 5000, tenure: 20, dueDay: 20, startDate: "2026-10-01", entries: [{ month: 1, paid: 5000, date: "2026-10-20" }] };
  it("reminds about the next unpaid instalment", () => {
    const due = buildObligations({ ...empty, chits: [chit] } as any, 45, 10, now2).filter((o) => o.source === "chit");
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ title: "Sharma chit instalment (month 2)", amount: 5000, screen: "chits" });
    expect(due[0].dueAt.getMonth()).toBe(10);
  });
  it("says nothing for closed or finished chits", () => {
    expect(buildObligations({ ...empty, chits: [{ ...chit, closed: true }] } as any, 45, 10, now2).filter((o) => o.source === "chit")).toEqual([]);
  });
});
