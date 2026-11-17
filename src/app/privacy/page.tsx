import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Privacy Policy · Knotfy" };
const CONTACT = "hello@jomiez.com";

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="17 November 2026">
      <p>Knotfy helps businesses share WhatsApp links, see which posts bring them buyers, and keep track of their sales. This policy explains what we collect, why, and the choices you have. Knotfy is operated by Jomiez. Questions: <a className="text-brand" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, email, business name and password (stored only as a secure hash). If you sign in with Google, we receive your name, email address and profile picture from Google. We do not receive your Google password or access to anything else in your Google account.</li>
        <li><b>What you add:</b> your links, WhatsApp numbers, trust-page details, photos, the sales you log, and any customer names or phone numbers you choose to record.</li>
        <li><b>Link activity:</b> when someone taps a Knotfy link we record the time, the link and channel used, the type of device, the app or website it came from, and an approximate location (country and city) derived from the connection. We do not store full IP addresses and we never track people across other websites.</li>
        <li><b>Where you found us:</b> when you sign up we note the source (for example Instagram or a search engine) and an approximate city, to understand what brings people to Knotfy.</li>
        <li><b>Payments:</b> handled by Paystack. We receive a confirmation and reference, never your card details.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run Knotfy: send buyers to your WhatsApp, show your dashboard, reports and public page.</li>
        <li>To send emails you need, such as account confirmation, password resets, receipts and security notices, plus occasional tips you can unsubscribe from at any time.</li>
        <li>To power optional AI features (reading a sale screenshot, writing posts or replies). The content you submit is sent to our AI provider only to produce the result and is not used to train their models.</li>
        <li>To keep the service safe, prevent abuse and improve it.</li>
      </ul>
      <p>We do not sell your data or your customers&apos; data, and we do not use it for advertising profiles.</p>

      <h2>Who we share it with</h2>
      <p>Only the service providers needed to run Knotfy, under their own privacy and security terms: hosting (Vercel), database (Neon), email delivery (Resend), payments (Paystack), AI processing (OpenAI) and Google for sign-in. We may disclose information if required by law.</p>

      <h2>Public information</h2>
      <p>If you turn on a trust page or list your business in Knotfy Explore, the details you choose to publish (business name, city, policies, photos) are visible to anyone and may appear in search engines. Your phone number is shown partially masked.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Edit your details and email preferences in Settings at any time.</li>
        <li>Delete links, sales and customers from your dashboard.</li>
        <li>Ask us to delete your account and data, or for a copy of it, by emailing <a className="text-brand" href={`mailto:${CONTACT}`}>{CONTACT}</a>. We respond within 30 days.</li>
      </ul>

      <h2>Retention and security</h2>
      <p>We keep your data while your account exists. If your plan ends, your links pause and your data is kept so you can come back. After you ask us to delete your account we remove your data within 30 days, except where we must keep records by law (such as payment records). Data is encrypted in transit, and access is limited to what is needed to run the service.</p>

      <h2>Children</h2>
      <p>Knotfy is for businesses and is not meant for anyone under 16.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a meaningful way we will email account holders before it takes effect.</p>
    </LegalPage>
  );
}
