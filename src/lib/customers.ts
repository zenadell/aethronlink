import "server-only";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { db } from "./db";
import { normalizePhone } from "./phone";

/** Finds or creates the buyer in the seller's customer book and adds this sale to their totals. */
export async function recordCustomer(o: { userId: string; name: string; phone: string; area: string; amount: number; sellerPhone: string; at?: Date }) {
  const name = o.name.trim().slice(0, 60);
  const country = (parsePhoneNumberFromString(o.sellerPhone)?.country ?? "NG") as CountryCode;
  const phone = o.phone.trim() ? normalizePhone(o.phone, country) : null;
  if (!name && !phone) return null;
  const at = o.at ?? new Date();

  const existing = phone
    ? await db.customer.findUnique({ where: { userId_phone: { userId: o.userId, phone } } })
    : await db.customer.findFirst({ where: { userId: o.userId, phone: null, name } });
  if (existing) {
    return db.customer.update({
      where: { id: existing.id },
      data: { orders: { increment: 1 }, spent: { increment: o.amount }, lastSaleAt: at > existing.lastSaleAt ? at : existing.lastSaleAt, ...(name && existing.name === "Customer" ? { name } : {}), ...(o.area && !existing.area ? { area: o.area.slice(0, 60) } : {}) },
    });
  }
  return db.customer.create({ data: { userId: o.userId, name: name || "Customer", phone, area: o.area.slice(0, 60), orders: 1, spent: o.amount, firstSaleAt: at, lastSaleAt: at } });
}

/** Undo a sale's contribution when it is deleted. */
export async function forgetSale(sale: { customerId: string | null; amount: number }) {
  if (!sale.customerId) return;
  const c = await db.customer.findUnique({ where: { id: sale.customerId } });
  if (!c) return;
  if (c.orders <= 1) await db.customer.delete({ where: { id: c.id } });
  else await db.customer.update({ where: { id: c.id }, data: { orders: { decrement: 1 }, spent: { decrement: sale.amount } } });
}
