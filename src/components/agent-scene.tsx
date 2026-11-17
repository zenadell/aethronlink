import { MARK_PATHS } from "./ui";

/**
 * The Knotfy agent at work: an original illustration for the wide-screen sign-in pages.
 * Pure SVG + CSS animation (blink, typing, steam, swaying plant, live notifications). No images, no JS.
 */
const BUBBLES = [
  { k: "IG", t: "New chat from Instagram", s: "Ref IG-4F2K · tagged automatically", pos: "left-[6%] top-[33%]", tone: "bg-[#e9f9ef] text-[#05663a]" },
  { k: "₦", t: "Sale logged · ₦25,000", s: "Read from a payment screenshot", pos: "right-[3%] top-[27%]", tone: "bg-[#fff4d6] text-[#8a5a00]" },
  { k: "✎", t: "Status caption written", s: "With your tracked link inside", pos: "left-[5%] top-[48%]", tone: "bg-[#efeaff] text-[#5a3fe0]" },
  { k: "↺", t: "3 old customers to message", s: "Win-back messages ready", pos: "right-[3%] top-[47%]", tone: "bg-[#e6f1ff] text-[#0a5fc2]" },
];

export function AgentScene() {
  const sx = 36 / 64; // laptop logo scale
  return (
    <div className="agent-scene relative h-full w-full overflow-hidden">
      <svg aria-hidden viewBox="40 110 720 760" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="as-wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1fbf4" /><stop offset=".55" stopColor="#d3f2df" /><stop offset="1" stopColor="#a9e3c2" /></linearGradient>
          <linearGradient id="as-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14704a" /><stop offset="1" stopColor="#0b4a31" /></linearGradient>
          <linearGradient id="as-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b97a52" /><stop offset="1" stopColor="#93593a" /></linearGradient>
          <linearGradient id="as-hoodie" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2ee08e" /><stop offset="1" stopColor="#00a456" /></linearGradient>
          <linearGradient id="as-sleeve" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14c774" /><stop offset="1" stopColor="#009c51" /></linearGradient>
          <linearGradient id="as-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2f4f3" /><stop offset="1" stopColor="#c4cbc7" /></linearGradient>
          <linearGradient id="as-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a8a5b" /><stop offset="1" stopColor="#0f6040" /></linearGradient>
          <linearGradient id="as-white" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dfe5e2" /></linearGradient>
          <linearGradient id="as-chair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#dfe4e1" /><stop offset="1" stopColor="#aab4af" /></linearGradient>
          <linearGradient id="as-leaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6fc293" /><stop offset="1" stopColor="#2f7d55" /></linearGradient>
          <linearGradient id="as-mark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22d681" /><stop offset="1" stopColor="#00b25e" /></linearGradient>
          <filter id="as-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40" /></filter>
          <filter id="as-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
        </defs>

        {/* room */}
        <rect width="800" height="900" fill="url(#as-wall)" />
        <circle cx="200" cy="170" r="240" fill="#fff" opacity=".55" filter="url(#as-blur)" />
        <rect y="680" width="800" height="220" fill="url(#as-floor)" />
        <rect y="676" width="800" height="6" fill="#0d5236" opacity=".35" />

        {/* framed mark */}
        <g transform="translate(150 150)">
          <rect x="-6" y="-6" width="112" height="112" rx="30" fill="#fff" opacity=".9" />
          <rect width="100" height="100" rx="26" fill="url(#as-mark)" />
          <g transform="scale(1.5625)">
            <path d={MARK_PATHS.stem} stroke="#fff" strokeWidth="7" strokeLinecap="round" />
            <path d={MARK_PATHS.knot} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>

        {/* clock */}
        <g transform="translate(600 150)">
          <circle r="40" fill="#1f2a26" />
          <circle r="34" fill="#fbfcfb" />
          {Array.from({ length: 12 }, (_, i) => <rect key={i} x="-1.2" y="-30" width="2.4" height={i % 3 ? 4 : 7} rx="1" fill="#1f2a26" transform={`rotate(${i * 30})`} />)}
          <rect className="as-hour" x="-2" y="-17" width="4" height="19" rx="2" fill="#1f2a26" />
          <rect className="as-min" x="-1.5" y="-26" width="3" height="28" rx="1.5" fill="#1f2a26" />
          <circle r="3.5" fill="#00b25e" />
        </g>

        {/* cabinet + small plant */}
        <ellipse cx="110" cy="792" rx="96" ry="12" fill="#06261a" opacity=".35" filter="url(#as-soft)" />
        <rect x="20" y="470" width="180" height="320" rx="14" fill="url(#as-white)" stroke="#c9d6cf" strokeWidth="2" />
        <rect x="34" y="490" width="152" height="86" rx="8" fill="#f6f8f7" stroke="#d5ddd9" />
        <rect x="34" y="588" width="152" height="86" rx="8" fill="#f6f8f7" stroke="#d5ddd9" />
        <rect x="34" y="686" width="152" height="86" rx="8" fill="#f6f8f7" stroke="#d5ddd9" />
        {[533, 631, 729].map((y) => <rect key={y} x="92" y={y - 3} width="36" height="6" rx="3" fill="#b8c3be" />)}
        <g transform="translate(110 470)">
          <path d="M-20 0 L-16 -34 H16 L20 0 Z" fill="#e9eeec" />
          <g className="as-sway-s">
            <rect x="-6" y="-92" width="12" height="62" rx="6" fill="#4caf7d" />
            <rect x="-24" y="-72" width="10" height="34" rx="5" fill="#4caf7d" />
            <rect x="-20" y="-44" width="14" height="8" rx="4" fill="#4caf7d" />
            <rect x="14" y="-80" width="10" height="38" rx="5" fill="#4caf7d" />
            <rect x="6" y="-50" width="14" height="8" rx="4" fill="#4caf7d" />
          </g>
        </g>

        {/* big plant */}
        <ellipse cx="690" cy="808" rx="70" ry="10" fill="#06261a" opacity=".35" filter="url(#as-soft)" />
        <g className="as-sway" style={{ transformOrigin: "690px 700px" }}>
          <path d="M690 700 C640 620 640 520 668 430 C686 540 700 620 690 700Z" fill="url(#as-leaf)" />
          <path d="M690 700 C720 610 760 540 770 470 C792 560 740 640 690 700Z" fill="url(#as-leaf)" />
          <path d="M690 700 C650 650 600 610 590 540 C640 570 680 620 690 700Z" fill="url(#as-leaf)" opacity=".9" />
          <path d="M690 700 C700 600 720 520 710 400 C740 500 730 620 690 700Z" fill="#3f9467" />
        </g>
        <path d="M640 696 H740 L728 800 H652 Z" fill="url(#as-white)" />
        <rect x="636" y="690" width="108" height="14" rx="7" fill="#f4f7f5" />

        {/* chair */}
        <ellipse cx="400" cy="812" rx="150" ry="14" fill="#06261a" opacity=".4" filter="url(#as-soft)" />
        <rect x="296" y="380" width="208" height="260" rx="60" fill="url(#as-chair)" />
        <rect x="392" y="690" width="16" height="90" rx="6" fill="#8c9893" />
        <path d="M400 780 L320 800 M400 780 L480 800 M400 780 L360 812 M400 780 L440 812" stroke="#7b8782" strokeWidth="10" strokeLinecap="round" />
        {[[320, 806], [480, 806], [360, 818], [440, 818]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="#3d4743" />)}
        <rect x="310" y="650" width="180" height="44" rx="20" fill="#b9c2be" />

        {/* legs */}
        <rect x="352" y="664" width="40" height="124" rx="16" fill="#2c3d6e" />
        <rect x="408" y="664" width="40" height="124" rx="16" fill="#2c3d6e" />
        <rect x="352" y="664" width="96" height="40" rx="18" fill="#33467c" />
        <g>
          <path d="M340 796 C340 778 356 772 372 772 H392 V804 H346 C342 804 340 800 340 796Z" fill="#fff" />
          <path d="M460 796 C460 778 444 772 428 772 H408 V804 H454 C458 804 460 800 460 796Z" fill="#fff" />
          <rect x="350" y="784" width="30" height="5" rx="2.5" fill="#00c46a" />
          <rect x="420" y="784" width="30" height="5" rx="2.5" fill="#00c46a" />
          <rect x="340" y="802" width="54" height="7" rx="3.5" fill="#d7dedb" />
          <rect x="406" y="802" width="54" height="7" rx="3.5" fill="#d7dedb" />
        </g>

        {/* person */}
        <g className="as-breathe">
          {/* torso */}
          <path d="M312 640 C306 540 330 482 400 472 C470 482 494 540 488 640 Z" fill="url(#as-hoodie)" />
          <path d="M366 474 C374 500 426 500 434 474 C420 466 380 466 366 474Z" fill="#00964c" />
          <path d="M392 494 L388 560 M408 494 L412 560" stroke="#e9fff3" strokeWidth="4" strokeLinecap="round" opacity=".85" />
          {/* neck + head */}
          <rect x="384" y="430" width="32" height="50" rx="14" fill="#87512f" />
          <circle cx="342" cy="398" r="13" fill="#a7693f" />
          <circle cx="458" cy="398" r="13" fill="#a7693f" />
          <ellipse cx="400" cy="392" rx="58" ry="64" fill="url(#as-skin)" />
          {/* hair: short, textured */}
          <path d="M340 392 C330 330 366 314 400 314 C436 314 472 330 460 392 C456 366 440 350 422 352 C410 340 388 340 376 352 C360 350 344 366 340 392Z" fill="#1b1310" />
          {[[360, 334], [380, 324], [402, 322], [424, 326], [444, 336], [370, 346], [432, 346]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#241a15" />)}
          {/* brows, eyes, smile */}
          <path d="M366 376 Q378 370 390 375 M410 375 Q422 370 434 376" stroke="#1b1310" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <g className="as-blink" style={{ transformOrigin: "400px 394px" }}>
            <ellipse cx="379" cy="394" rx="6" ry="7.5" fill="#1b1310" />
            <ellipse cx="421" cy="394" rx="6" ry="7.5" fill="#1b1310" />
            <circle cx="381" cy="391" r="2" fill="#fff" />
            <circle cx="423" cy="391" r="2" fill="#fff" />
          </g>
          <circle cx="364" cy="414" r="9" fill="#e07a6a" opacity=".22" />
          <circle cx="436" cy="414" r="9" fill="#e07a6a" opacity=".22" />
          <path d="M396 400 Q400 412 404 400" stroke="#7a4527" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M380 420 Q400 440 420 420 Z" fill="#fff" stroke="#5a2f1a" strokeWidth="3.5" strokeLinejoin="round" />
          {/* headset */}
          <path d="M336 392 C330 316 470 316 464 392" stroke="#1f2a26" strokeWidth="9" fill="none" strokeLinecap="round" />
          <rect x="326" y="376" width="22" height="38" rx="10" fill="#1f2a26" />
          <rect x="452" y="376" width="22" height="38" rx="10" fill="#1f2a26" />
          <rect x="330" y="384" width="6" height="22" rx="3" fill="#00c46a" />
          <path d="M338 410 C340 438 360 446 378 442" stroke="#1f2a26" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle className="as-mic" cx="381" cy="441" r="6.5" fill="#00c46a" />
        </g>

        {/* desk */}
        <rect x="150" y="610" width="12" height="190" rx="5" fill="#f4f7f5" />
        <rect x="638" y="610" width="12" height="190" rx="5" fill="#f4f7f5" />
        <rect x="136" y="596" width="528" height="26" rx="10" fill="url(#as-desk)" />
        <rect x="136" y="596" width="528" height="6" rx="3" fill="#25a06c" />

        {/* arms (typing) */}
        <g className="as-type-a">
          <path d="M330 492 C302 516 296 566 318 600 L352 600 C344 566 346 524 360 504Z" fill="url(#as-sleeve)" />
          <ellipse cx="342" cy="598" rx="18" ry="9" fill="#a7693f" />
        </g>
        <g className="as-type-b">
          <path d="M470 492 C498 516 504 566 482 600 L448 600 C456 566 454 524 440 504Z" fill="url(#as-sleeve)" />
          <ellipse cx="458" cy="598" rx="18" ry="9" fill="#a7693f" />
        </g>

        {/* laptop (back of lid faces us) */}
        <path d="M322 500 Q322 492 330 492 H470 Q478 492 478 500 L482 596 H318 Z" fill="url(#as-lid)" />
        <g transform={`translate(${400 - 18} ${544 - 18})`}>
          <rect width="36" height="36" rx="10" fill="#fff" opacity=".9" />
          <g transform={`scale(${sx})`}>
            <path d={MARK_PATHS.stem} stroke="#b4bdb8" strokeWidth="7" strokeLinecap="round" />
            <path d={MARK_PATHS.knot} fill="none" stroke="#b4bdb8" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
        <rect x="300" y="592" width="200" height="7" rx="3.5" fill="#aab3ae" />

        {/* phone with a notification */}
        <g transform="translate(212 582) rotate(-8)">
          <rect width="56" height="14" rx="5" fill="#1f2a26" />
          <rect className="as-ping" x="5" y="3" width="46" height="8" rx="3" fill="#00e07a" />
        </g>

        {/* mug + steam */}
        <rect x="526" y="560" width="36" height="38" rx="9" fill="#fff" />
        <rect x="526" y="576" width="36" height="8" fill="#00c46a" />
        <path d="M562 570 C576 570 576 590 562 590" stroke="#fff" strokeWidth="5" fill="none" />
        <path className="as-steam" d="M538 552 C532 542 544 536 538 526" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path className="as-steam as-steam-2" d="M550 552 C544 542 556 536 550 526" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </svg>

      {/* live notifications */}
      {BUBBLES.map((b, i) => (
        <div key={b.t} className={`as-bubble absolute ${b.pos} flex max-w-[260px] items-center gap-3 rounded-[18px] bg-white/95 px-3.5 py-3 shadow-[0_1px_2px_rgba(0,0,0,.06),0_18px_40px_-18px_rgba(6,60,35,.45)] backdrop-blur`} style={{ animationDelay: `${i * 3}s` }}>
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[14px] font-bold ${b.tone}`}>{b.k}</span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold leading-tight text-ink">{b.t}</span>
            <span className="block text-[12px] leading-snug text-muted">{b.s}</span>
          </span>
        </div>
      ))}

      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[230px] bg-gradient-to-t from-[#083823]/95 via-[#083823]/55 to-transparent" />
      <div className="absolute bottom-7 left-8 right-8">
        <p className="text-[13px] font-semibold uppercase tracking-[.12em] text-white/70">Your Knotfy Agent</p>
        <p className="mt-1.5 max-w-md text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-white">Let your agent work for you.</p>
        <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-white/80">It tags every chat, logs your sales, writes your posts and tells you which one made money.</p>
      </div>
    </div>
  );
}
