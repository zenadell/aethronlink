"use client";
import { useEffect } from "react";

/**
 * Google Customer Reviews: right after a seller pays for their plan (Knotfy's only checkout), Google offers
 * to email them a short survey about Knotfy. Ratings can then show as Knotfy's stars on Google. Google's own
 * pop-up asks for their consent; nothing is sent without it.
 */
const MERCHANT_ID = 5922468336;
type Gapi = { load: (m: string, cb: () => void) => void; surveyoptin: { render: (o: Record<string, unknown>) => void } };

export function GoogleReviewOptIn({ orderId, email, country }: { orderId: string; email: string; country: string }) {
  useEffect(() => {
    const w = window as unknown as { renderOptIn?: () => void; gapi?: Gapi };
    const today = new Date().toISOString().slice(0, 10); // a digital plan is "delivered" the day it's paid for
    w.renderOptIn = () => {
      w.gapi?.load("surveyoptin", () => {
        w.gapi?.surveyoptin.render({ merchant_id: MERCHANT_ID, order_id: orderId, email, delivery_country: country, estimated_delivery_date: today });
      });
    };
    if (document.getElementById("gcr-optin")) { w.renderOptIn(); return; }
    const s = document.createElement("script");
    s.id = "gcr-optin"; s.async = true; s.defer = true;
    s.src = "https://apis.google.com/js/platform.js?onload=renderOptIn";
    document.body.appendChild(s);
  }, [orderId, email, country]);
  return null;
}
