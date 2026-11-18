/** Knotfy blog: practical guides for people who sell on WhatsApp. */
export type Block = { h: string } | { p: string } | { list: string[] } | { tip: string };
export type Post = { slug: string; title: string; excerpt: string; date: string; minutes: number; tag: string; body: Block[] };

export const POSTS: Post[] = [
  {
    slug: "which-post-made-you-money",
    title: "How to find out which post actually made you money",
    excerpt: "You post on Instagram, TikTok and your Status every day. Here's a simple way to know which one pays the bills.",
    date: "2026-11-18", minutes: 5, tag: "Growth",
    body: [
      { p: "Most sellers on WhatsApp work hard on content. A new photo on Instagram, a video on TikTok, a few posts on Status every day. Chats come in, some people pay, and at the end of the month there's money in the account. But if someone asked which of those posts brought the money, most sellers would guess." },
      { p: "Guessing is expensive. You might be spending hours on a platform that brings almost nothing, while ignoring the one that quietly brings most of your buyers." },
      { h: "Why it's hard to tell" },
      { p: "When a buyer taps the WhatsApp link in your bio or on your post, all you see is a new chat. Nothing in the chat says where they came from. Asking “where did you see us?” works sometimes, but buyers forget, and you forget to ask." },
      { h: "Step 1: Use a different link in each place" },
      { p: "The fix is simple: never share the same link everywhere. Give each place its own link. One for your Instagram bio, one for your WhatsApp Status, one for TikTok, one for Facebook, one for your flyers." },
      { list: ["Instagram bio: yourname/ig", "WhatsApp Status: yourname/status", "TikTok bio: yourname/tt", "Facebook: yourname/fb", "Flyers and packaging: a QR code"] },
      { p: "All of them open the same WhatsApp chat. The only difference is the label, so you know where each buyer found you." },
      { h: "Step 2: Tag every chat" },
      { p: "With Knotfy, each link adds a tiny code to the buyer's first message, like “(ref IG-K7Q2)”. Buyers send it without thinking, and you see at a glance that this chat came from Instagram." },
      { h: "Step 3: Log the sale when they pay" },
      { p: "When someone pays, take five seconds to log it: paste their first message or drop in the payment screenshot, and the sale is filed under the right place. Do this for every sale for two weeks and the pattern becomes obvious." },
      { h: "Step 4: Do more of what works" },
      { p: "After two weeks, look at revenue by place, not just chats. A platform that brings 50 chats and no sales is worth less than one that brings 10 chats and 6 sales. Move your time and ad money to the winner." },
      { tip: "Knotfy does all four steps for you: separate links, tagged chats, sales logged from a screenshot, and a Monday report of what each platform made." },
    ],
  },
  {
    slug: "sell-more-on-whatsapp-status",
    title: "7 habits of sellers who get paid from WhatsApp Status",
    excerpt: "Status is where your warmest buyers already are. These small habits turn views into orders.",
    date: "2026-11-18", minutes: 4, tag: "Selling",
    body: [
      { p: "Your WhatsApp Status is seen by people who already have your number. That makes it one of the warmest places to sell. But many sellers post and hope. These seven habits make a real difference." },
      { h: "1. Post the product, not just the vibe" },
      { p: "Show the item clearly, in good light, with the price or a starting price. Buyers who have to ask for the price often don't." },
      { h: "2. One clear call to action" },
      { p: "End every post with one thing to do: “Tap the link to order” or “Reply ORDER”. A single instruction gets more replies than a list of options." },
      { h: "3. Put a link in the caption" },
      { p: "A tappable link that opens your chat with a ready message removes one step for the buyer. Use a Status-only link so you can see how many orders Status actually brings." },
      { h: "4. Post when your buyers are free" },
      { p: "Look at when your chats come in. Many sellers find evenings and lunchtime work best. Post an hour before your busiest time." },
      { h: "5. Show proof" },
      { p: "Delivery photos, happy customer messages (with permission), and restock alerts build trust and urgency at the same time." },
      { h: "6. Follow up on every “how much?”" },
      { p: "People who asked but didn't buy are your best leads. A short, friendly follow-up the next day often closes the sale." },
      { h: "7. Measure, then repeat" },
      { p: "Track which Status posts bring paying buyers, and post more of those. What gets measured gets repeated." },
      { tip: "Your Knotfy agent can write Status captions with your tracked link already inside, and remind you who to follow up." },
    ],
  },
  {
    slug: "protect-your-business-from-a-whatsapp-ban",
    title: "What to do before WhatsApp bans your business number",
    excerpt: "A ban can wipe out every link you've ever shared. Ten minutes of preparation means you lose nothing.",
    date: "2026-11-18", minutes: 4, tag: "Protection",
    body: [
      { p: "WhatsApp bans numbers it thinks are sending spam, sometimes by mistake. For a seller, that can mean every link in every bio, every printed flyer and every saved contact suddenly leads nowhere." },
      { h: "Why good sellers get banned" },
      { list: ["Sending the same message to many people who haven't saved your number", "Adding people to groups without asking", "Many people reporting or blocking you in a short time", "Using unofficial versions of WhatsApp"] },
      { h: "1. Keep a backup number ready" },
      { p: "Get a second line and set up WhatsApp Business on it now, before you need it. Save your best customers on both." },
      { h: "2. Don't put your raw number everywhere" },
      { p: "If your number is printed on flyers and written in every bio, a ban means changing all of them. Use one link that points to your number instead. If the number changes, you update the link once and everything keeps working." },
      { h: "3. Keep your own customer list" },
      { p: "Don't rely only on WhatsApp to remember who your customers are. Keep a simple customer book with names, numbers and what they bought." },
      { h: "4. Message people who expect you" },
      { p: "Broadcast only to people who saved your number, keep messages useful, and make it easy to say no. Fewer reports means fewer bans." },
      { tip: "On Knotfy, add a backup number to your link. If your main number is banned, one tap moves every link, bio and printed QR code to the backup, and your customer book stays safe." },
    ],
  },
];

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug) ?? null;
export const fmtPostDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });
