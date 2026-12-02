import { AgentSection, CTASection, PageHero } from "@/components/marketing/sections";
import { AgentControls, AgentDay, AgentExamples, FaqList, HeroActions, HeroNotes } from "@/components/marketing/rich";
import { Reveal } from "@/components/motion";

export const metadata = {
  title: "AI assistant · Knotfy",
  description: "Your Knotfy agent logs sales from payment screenshots, writes posts and captions in English or Pidgin, finds customers worth messaging and tells you where the money came from.",
};

const JOBS = [
  ["Logs sales from a screenshot", "Drop in a bank alert or payment screenshot. It reads the amount, the buyer and the ref code, and files the sale under the right post."],
  ["Writes your posts", "Tell it what you're selling. It writes the caption with the right tracked link already inside."],
  ["Drafts replies that close", "Paste a tricky message like “last price?” and get a friendly answer you can send."],
  ["Finds customers worth messaging", "It spots buyers who haven't ordered in a while and writes the message to bring them back."],
  ["Suggests what to do next", "A few moves picked from your own numbers: what to post more, when to post, who to follow up."],
  ["Sends your Monday report", "What sold last week, where it came from, and what to post more of. Straight to your email."],
];

const AGENT_FAQ: [string, string][] = [
  ["Is the agent included in my plan?", "Yes. Every plan includes AI actions each month: 30 on Starter, 600 on Pro and 1,500 on Business. Your 7-day trial includes Pro's allowance."],
  ["Does it send messages for me?", "No. It drafts, you decide. Copy the message into your own WhatsApp and send it yourself, so buyers always hear from you."],
  ["Does it read my WhatsApp chats?", "No. It only sees what you paste or upload into Knotfy, like a payment screenshot or a buyer's message."],
  ["Can it write in Pidgin?", "Yes. Ask in English or Pidgin and get answers that sound like you and your buyers."],
  ["What if I run out of actions?", "Everything else in Knotfy keeps working. Actions reset every month, and you can upgrade any time for more."],
  ["Is my data used to train AI?", "No. What you upload is used only to answer you. We keep the result, like the amount and buyer, not the screenshot."],
];

export default function AgentPage() {
  return (
    <>
      <PageHero eyebrow="AI assistant" title={<>Let your assistant <span className="bg-gradient-to-r from-[#0a9f5c] via-[#6a4dff] to-[#0a84ff] bg-clip-text text-transparent">work for you.</span></>} sub="It does the busywork around selling on WhatsApp: logging sales, writing posts, drafting replies and chasing old buyers. You spend your time selling.">
        <HeroActions />
        <HeroNotes items={["Included in every plan", "English or Pidgin", "You approve everything"]} />
      </PageHero>
      <AgentSection bare />
      <section className="mx-auto max-w-[1180px] px-4 py-28 sm:px-8">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[19px] font-semibold tracking-[-0.02em] text-brand sm:text-[21px]">Six jobs, done for you</p>
          <h2 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-[-0.05em] sm:text-[60px]">What your assistant does</h2>
        </Reveal>
        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {JOBS.map(([t, b], i) => (
            <Reveal key={t} delay={(i % 3) * 60} className="card-hover rounded-[28px] bg-[#f5f5f7] p-7">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-[14px] font-semibold text-white">{i + 1}</span>
              <h3 className="mt-5 text-[20px] font-semibold tracking-[-0.02em] text-ink">{t}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{b}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <AgentDay />
      <AgentExamples />
      <AgentControls />
      <FaqList title="Agent questions." items={AGENT_FAQ} />
      <CTASection />
    </>
  );
}
