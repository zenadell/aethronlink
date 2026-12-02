import Link from "next/link";
import { requireAdmin } from "@/lib/admin/guard";
import { AUDIENCES, DEFAULTS, recipients, type Audience } from "@/lib/outreach";
import { OutreachForm } from "./form";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Personal-style emails to a whole group in one go: pick who, check the words, send. */
export default async function AdminOutreach({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const admin = await requireAdmin();
  const q = (await searchParams).a;
  const a: Audience = q && q in AUDIENCES ? (q as Audience) : "wl_noacct";
  const people = await recipients(a);
  const showcase = (await db.setting.findUnique({ where: { key: "outreach:showcase" } }).catch(() => null))?.value ?? "uckayle, hubwithcyndy";
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold">Outreach</h1>
        <p className="text-[13.5px] text-muted">A short, personal email from you to a whole group at once, with each person&apos;s name and reserved link filled in. The automatic follow-ups still run on their own; use this for a personal touch.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(AUDIENCES) as Audience[]).map((k) => (
          <Link key={k} href={`/admin/outreach?a=${k}`} className={`rounded-full px-3.5 py-2 text-[13px] font-medium ${k === a ? "bg-ink text-white" : "bg-white text-ink shadow-[0_0_0_1px_rgba(17,24,20,.08)]"}`}>{AUDIENCES[k]}</Link>
        ))}
      </div>
      <OutreachForm key={a} audience={a} people={people} subject={DEFAULTS[a].subject} body={DEFAULTS[a].body} showcase={showcase} adminEmail={admin.email} />
    </div>
  );
}
