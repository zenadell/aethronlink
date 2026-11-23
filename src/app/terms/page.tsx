import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Terms of Service · Knotfy" };
const CONTACT = "hello@knotfy.com";

export default function Terms() {
  return (
    <LegalPage title="Terms of Service" updated="17 November 2026">
      <p>These terms cover your use of Knotfy, operated by Jomiez. By creating an account you agree to them. Questions: <a className="text-brand" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>The service</h2>
      <p>Knotfy gives you links that open WhatsApp chats, tracks which links bring you chats, lets you record sales and customers, and offers optional AI tools, a public business page, a directory listing and paid ad campaigns (Boost). Knotfy is independent and is not affiliated with WhatsApp, Meta or Google.</p>

      <h2>Your account</h2>
      <ul>
        <li>Give accurate details and keep your password safe. You are responsible for activity on your account.</li>
        <li>You must be at least 16 and use Knotfy for a genuine business.</li>
      </ul>

      <h2>Plans, trial and payments</h2>
      <ul>
        <li>New accounts get a 7-day free trial, once per WhatsApp number.</li>
        <li>After the trial, Knotfy continues on a paid plan. Prices are shown before you pay. Payments are processed by Paystack.</li>
        <li>If a plan ends and is not renewed, there is a 3-day grace period, after which your links pause until you renew. Your data is kept.</li>
        <li>Plan fees are not refundable for time already used. Boost campaigns we cannot run are refunded in full.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>You may not use Knotfy to sell illegal, counterfeit or dangerous goods, to scam or mislead buyers, to send spam, to impersonate others, or to break WhatsApp&apos;s, Meta&apos;s or Google&apos;s rules. We may remove listings, pause links or suspend accounts that do, and buyers can report sellers to us.</p>

      <h2>Your content</h2>
      <p>You own what you add to Knotfy. You give us permission to store, display and process it only to run the service, including showing what you choose to publish on your page or in Explore. AI-generated suggestions are yours to use; check them before posting, because AI can make mistakes.</p>

      <h2>Boost and estimates</h2>
      <p>Reach and chat estimates are guesses based on typical prices, not promises. Ads must follow the ad platform&apos;s rules, and we may decline ads that do not.</p>

      <h2>Availability and liability</h2>
      <p>We work hard to keep Knotfy running but cannot guarantee it will always be available or error-free. Knotfy is not responsible for sales, deliveries or disputes between you and your buyers. To the extent the law allows, our total liability to you is limited to what you paid us in the 3 months before the claim.</p>

      <h2>Ending your account</h2>
      <p>You can stop using Knotfy at any time and ask us to delete your account. We may end or suspend accounts that break these terms.</p>

      <h2>Changes</h2>
      <p>We may update these terms. If a change is significant we will email account holders before it takes effect. Continuing to use Knotfy after that means you accept the new terms.</p>
    </LegalPage>
  );
}
