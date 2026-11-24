"use client";
import { useEffect, useState, useTransition } from "react";
import { sendContact } from "@/app/(site)/contact/actions";
import { TOPICS, type Topic } from "@/app/(site)/contact/topics";
import { StatusSheet } from "../status-sheet";

const field = "h-12 w-full rounded-2xl bg-[#f5f5f2] px-4 text-[16px] text-ink outline-none transition placeholder:text-faint focus:bg-white focus:shadow-[0_0_0_1.5px_var(--brand)]";

/** The message form: pick a topic, write, send. It lands in the right inbox and the sender gets a copy. */
export function ContactForm() {
  const [topic, setTopic] = useState<Topic>("support");
  const [t, setT] = useState(0);
  const [sheet, setSheet] = useState<{ state: "working" | "success" | "error"; text?: string } | null>(null);
  const [, start] = useTransition();
  const [key, setKey] = useState(0);
  useEffect(() => { setT(Date.now()); }, [key]);
  // Arriving from a topic card (#support, #billing…) picks that topic.
  useEffect(() => {
    const pick = () => { const h = location.hash.slice(1); if (h in TOPICS) setTopic(h as Topic); };
    pick(); window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, []);

  const submit = (fd: FormData) => {
    fd.set("topic", topic); fd.set("t", String(t));
    setSheet({ state: "working" });
    start(async () => {
      const r = await sendContact(fd);
      if (!r.ok) { setSheet({ state: "error", text: r.error }); return; }
      setSheet({ state: "success" }); setKey((k) => k + 1);
    });
  };

  return (
    <form key={key} action={submit} className="rounded-[30px] bg-white p-5 shadow-[0_0_0_1px_rgba(17,24,20,.06),0_30px_80px_-40px_rgba(17,24,20,.35)] sm:p-8">
      <p className="text-[13px] font-medium text-muted">What is it about?</p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {(Object.keys(TOPICS) as Topic[]).map((k) => (
          <button key={k} type="button" onClick={() => setTopic(k)} aria-pressed={topic === k}
            className={`rounded-2xl px-3.5 py-3 text-left text-[14px] font-medium transition ${topic === k ? "bg-ink text-white" : "bg-[#f5f5f2] text-ink-2 hover:bg-[#efefea]"}`}>
            {TOPICS[k].label}
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-[12.5px] text-muted">{TOPICS[topic].blurb} Goes to <span className="font-medium text-ink-2">{TOPICS[topic].to}</span>.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ink">Your name</span><input name="name" required autoComplete="name" placeholder="Amaka Obi" className={field} /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-ink">Email for our reply</span><input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={field} /></label>
      </div>
      {(topic === "support" || topic === "billing") && (
        <label className="mt-3 block"><span className="mb-1.5 block text-[13px] font-medium text-ink">Your Knotfy link <span className="font-normal text-muted">(optional, helps us find your account)</span></span><input name="link" placeholder="knotfy.com/yourname" className={field} /></label>
      )}
      <label className="mt-3 block"><span className="mb-1.5 block text-[13px] font-medium text-ink">Message</span>
        <textarea name="message" required rows={6} placeholder={topic === "support" ? "What happened, and what did you expect to happen?" : topic === "billing" ? "Which payment or plan is it about?" : "Tell us a little about it."} className={`${field} h-auto resize-y py-3.5 leading-relaxed`} />
      </label>
      {/* Bots fill this; people never see it */}
      <input name="company_site" tabIndex={-1} autoComplete="off" aria-hidden className="absolute left-[-9999px] h-0 w-0 opacity-0" />
      <button className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-ink text-[15.5px] font-semibold text-white transition hover:bg-black active:scale-[.99]">
        Send message
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
      <p className="mt-3 text-center text-[12.5px] text-muted">We reply by email, usually within a day. You&apos;ll get a copy of your message.</p>

      <StatusSheet open={!!sheet} state={sheet?.state ?? "working"} onClose={() => setSheet(null)}
        title={sheet?.state === "working" ? "Sending your message…" : sheet?.state === "error" ? "There is a problem" : "Message sent"}
        body={sheet?.state === "working" ? "Delivering it to the right team." : sheet?.state === "error" ? sheet.text : "Thanks! It's with our team, and a copy is in your inbox. We'll reply to your email soon."}
        actions={sheet?.state === "error" ? [{ label: "Close", primary: true }] : [{ label: "Done", primary: true }]} />
    </form>
  );
}
