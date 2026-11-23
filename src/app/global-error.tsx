"use client";

/** Last-resort screen if the whole app shell fails (replaces the root layout, so it carries its own styles). */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f6f6f3", fontFamily: "system-ui, sans-serif", color: "#111814" }}>
        <div style={{ maxWidth: 420, padding: 32, textAlign: "center" }}>
          <p style={{ fontSize: 13, fontWeight: 600, letterSpacing: ".12em", textTransform: "uppercase", color: "#0a9f5c" }}>Knotfy</p>
          <h1 style={{ fontSize: 28, margin: "12px 0" }}>Something went wrong</h1>
          <p style={{ color: "#5b635e" }}>Please try again in a moment.</p>
          <button onClick={reset} style={{ marginTop: 20, height: 44, padding: "0 20px", borderRadius: 999, border: 0, background: "#111814", color: "#fff", fontWeight: 600 }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
