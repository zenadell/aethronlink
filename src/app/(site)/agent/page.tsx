import { AgentSection, CTASection, PageHero } from "@/components/marketing/sections";
import { Reveal } from "@/components/motion";

export const metadata = {
  title: "AI agent · Knotfy",
  description: "Your Knotfy agent logs sales from payment screenshots, writes posts and replies, finds customers worth messaging and tells you where the money came from.",
};

const JOBS = [
  ["Logs sales from a screenshot", "Drop in a bank alert or payment screenshot. It reads the amount, the buyer and the ref code, and files the sale under the right post."],
  ["Writes your posts", "Tell it what you're selling. It writes the caption with the right tracked link already inside."],
  ["Drafts replies that close", "Paste a tricky message like “last price?” and get a friendly answer you can send."],
  ["Finds customers worth messaging", "It spots buyers who haven't ordered in a while and writes the message to bring them back."],
  ["Suggests what to do next", "Every day, a few moves picked from your own numbers: what to post more, when to post, who to follow up."],
  ["Sends your Monday report", "What sold last week, where it came from, and what to post more of. Straight to your email."],
];

export default function AgentPage() {
  return (
    <>
      <PageHero eyebrow="AI agent" title="Let your agent work for you." sub="It does the busywork around selling on WhatsApp, so you can spend your time with buyers. Every answer is shown to you before anything is saved or sent." />
      <AgentSection bare />
      <section className="mx-auto max-w-[1180px] px-4 py-24 sm:px-8">
        <Reveal className="mx-auto max-w-3xl text-center"><h2 className="text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[56px]">What your agent does</h2></Reveal>
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {JOBS.map(([t, b], i) => (
            <Reveal key={t} delay={i * 60} className="rounded-[24px] bg-[#f5f5f7] p-7">
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{b}</p>
            </Reveal>
          ))}
        </div>
        <p className="mx-auto mt-10 max-w-2xl text-center text-[14.5px] leading-relaxed text-muted">Only what you paste or upload is read by the AI, and it isn&apos;t used to train AI models. Starter includes 30 AI actions a month, Pro 600 and Business 1,500.</p>
      </section>
      <CTASection />
    </>
  );
}
