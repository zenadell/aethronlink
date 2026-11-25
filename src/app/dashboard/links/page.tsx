import Link from "next/link";
import { LandingSwitch } from "@/components/landing-switch";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPhone } from "@/lib/phone";
import { Badge, Card, LinkButton } from "@/components/ui";
import { CopyButton } from "@/components/copy";
import { IconPlus } from "@/components/icons";
import { Avatar } from "@/components/avatar";

export const metadata = { title: "Links · Knotfy" };

export default async function LinksPage() {
  const user = await requireUser();
  const since = new Date(Date.now() - 30 * 864e5);
  const links = await db.link.findMany({
    where: { userId: user.id }, orderBy: { createdAt: "desc" },
    include: { _count: { select: { channels: true, handoffs: { where: { occurredAt: { gte: since }, isBot: false } } } } },
  });
  const base = process.env.NEXT_PUBLIC_APP_URL;
  return (
    <div>
      <div className="mb-8 flex items-end justify-between gap-4">
        <h1 className="font-display text-gradient text-[32px] font-semibold leading-tight sm:text-[40px]">Links</h1>
        <LinkButton href="/dashboard/links/new"><IconPlus /> New link</LinkButton>
      </div>
      {links.length === 0 ? (
        <Card className="p-10 text-center text-muted">No links yet. <Link className="font-medium text-ink underline" href="/dashboard/links/new">Create your first</Link>.</Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {links.map((l) => (
            <Card key={l.id} className="flex min-w-0 flex-wrap items-center justify-between gap-4 p-4 transition hover:border-line-strong sm:p-5">
              <Link href={`/dashboard/links/${l.id}`} className="flex min-w-0 flex-[1_1_220px] items-center gap-4">
                <Avatar name={l.title} size={44} shape="squircle" />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{l.title}
                    {l.status === "paused" && <Badge tone="warn">Paused</Badge>}
                    {l.useBackup && <Badge tone="warn">On backup</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted"><span className="font-mono text-ink-2">/{l.slug}</span> · {formatPhone(l.useBackup && l.backupPhone ? l.backupPhone : l.primaryPhone)}</p>
                </div>
              </Link>
              <div className="w-full border-t border-line pt-3 sm:order-last"><LandingSwitch linkId={l.id} landing={l.landing} /></div>
              <div className="flex items-center gap-5">
                <div className="text-right"><p className="font-display text-lg font-semibold tabular">{l._count.handoffs}</p><p className="text-[11px] text-muted">chats · 30d</p></div>
                <div className="text-right"><p className="font-display text-lg font-semibold tabular">{l._count.channels + 1}</p><p className="text-[11px] text-muted">channels</p></div>
                <CopyButton text={`${base}/${l.slug}`} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
