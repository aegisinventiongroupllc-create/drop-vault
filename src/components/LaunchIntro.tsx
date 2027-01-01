import { useEffect, useRef, useState } from "react";
import EntryPassGlobe, { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { getTargetLang } from "@/components/AutoTranslator";
import skyCluster from "@/assets/brb/stars-cluster.jpg";
import "./launch-intro.css";
import { useIntroEntryReady } from "@/hooks/useIntroEntryReady";
import { countdownDigits, launchCountdown } from "@/lib/launchCountdown";

/** Saved caption translations — no AI calls, readable before sign-in. */
export const INTRO_CAPTIONS: Record<string, string> = {
  en: "Tap here to enter", es: "Toca aquí para entrar", pt: "Toque aqui para entrar",
  fr: "Touchez ici pour entrer", de: "Hier tippen zum Betreten", it: "Tocca qui per entrare",
  ru: "Нажмите здесь, чтобы войти", ar: "اضغط هنا للدخول", hi: "प्रवेश के लिए यहाँ टैप करें",
  zh: "轻触此处进入", ko: "여기를 탭하여 입장", tr: "Girmek için buraya dokunun",
  nl: "Tik hier om binnen te gaan", pl: "Dotknij tutaj, aby wejść", id: "Ketuk di sini untuk masuk",
  fil: "I-tap dito para pumasok",
  uk: "Натисніть тут, щоб увійти",
  he: "יש ללחוץ כאן כדי להיכנס",
  ja: "ここをタップして入場",
  "zh-tw": "點此進入",
  th: "แตะที่นี่เพื่อเข้าสู่เว็บไซต์",
  vi: "Nhấn vào đây để vào",
  ms: "Ketik di sini untuk masuk",
  tl: "I-tap dito para pumasok",
  sv: "Tryck här för att gå in",
  no: "Trykk her for å gå inn",
  da: "Tryk her for at komme ind",
  fi: "Siirry sisään napauttamalla tästä",
  el: "Πατήστε εδώ για είσοδο",
  cs: "Klepnutím sem vstoupíte",
  ro: "Atinge aici pentru a intra",
  hu: "Koppints ide a belépéshez",
  bg: "Докоснете тук, за да влезете",
  sr: "Додирните овде да уђете",
  hr: "Dodirnite ovdje za ulazak",
  sw: "Gusa hapa ili kuingia",
  af: "Tik hier om in te gaan",
};

/** Tagline under the title — saved translations only, never AI. */
export const INTRO_TAGLINES: Record<string, string> = {
  en: "No subscriptions. No pay-per-view. Just simple Bit-Tokens.",
  es: "Sin suscripciones. Sin pago por visión. Solo Bit-Tokens simples.",
  pt: "Sem assinaturas. Sem pagamento por visualização. Apenas Bit-Tokens simples.",
  fr: "Pas d'abonnements. Pas de pay-per-view. Juste de simples Bit-Tokens.",
  de: "Keine Abos. Kein Pay-per-View. Einfach nur Bit-Tokens.",
  it: "Nessun abbonamento. Nessun pay-per-view. Solo semplici Bit-Tokens.",
  ru: "Без подписок. Без платы за просмотр. Только простые Bit-Tokens.",
  ar: "بلا اشتراكات. بلا دفع عند المشاهدة. فقط رموز Bit-Tokens بسيطة.",
  hi: "कोई सदस्यता नहीं। कोई पे-पर-व्यू नहीं। बस सरल बिट-टोकन।",
  zh: "无订阅。无按次付费。只需简单的 Bit-Tokens。",
  ko: "구독도, 건당 결제도 없습니다. 간단한 비트 토큰만 있으면 됩니다.",
  tr: "Abonelik yok. İzleme başına ödeme yok. Sadece basit Bit-Tokens.",
  nl: "Geen abonnementen. Geen pay-per-view. Gewoon eenvoudige Bit-Tokens.",
  pl: "Bez subskrypcji. Bez opłat za obejrzenie. Po prostu proste Bit-Tokensy.",
  id: "Tanpa langganan. Tanpa bayar per tontonan. Cukup Bit-Tokens sederhana.",
  fil: "Walang subscription. Walang bayad kada panonood. Simpleng Bit-Tokens lang.",
  uk: "Без підписок. Без оплати за перегляд. Лише прості Bit-Tokens.",
  he: "ללא מינויים. ללא תשלום לפי צפייה. פשוט Bit-Tokens.",
  ja: "サブスクリプションなし。都度視聴課金なし。シンプルなBit-Tokensのみ。",
  "zh-tw": "無訂閱制。無單次付費觀看。只需使用簡單的 Bit-Tokens。",
  th: "ไม่มีการสมัครสมาชิก ไม่มีการจ่ายต่อการรับชม เพียงใช้ Bit-Tokens อย่างเรียบง่าย",
  vi: "Không có gói đăng ký. Không trả tiền theo lượt xem. Chỉ đơn giản là Bit-Tokens.",
  ms: "Tiada langganan. Tiada bayaran setiap tontonan. Hanya Bit-Tokens yang mudah digunakan.",
  tl: "Walang mga subscription. Walang bayad kada panonood. Simpleng Bit-Tokens lang.",
  sv: "Inga prenumerationer. Ingen betalning per visning. Bara enkla Bit-Tokens.",
  no: "Ingen abonnementer. Ingen betaling per visning. Bare enkle Bit-Tokens.",
  da: "Ingen abonnementer. Ingen betaling pr. visning. Bare enkle Bit-Tokens.",
  fi: "Ei tilauksia. Ei katselukohtaisia maksuja. Vain yksinkertaiset Bit-Tokens.",
  el: "Χωρίς συνδρομές. Χωρίς χρέωση ανά προβολή. Μόνο απλά Bit-Tokens.",
  cs: "Žádné předplatné. Žádné platby za zhlédnutí. Jen jednoduché Bit-Tokens.",
  ro: "Fără abonamente. Fără plată per vizionare. Doar Bit-Tokens, simplu.",
  hu: "Nincs előfizetés. Nincs megtekintésenkénti díj. Csak egyszerű Bit-Tokens.",
  bg: "Без абонаменти. Без плащане за отделно гледане. Само Bit-Tokens — лесно и просто.",
  sr: "Без претплата. Без плаћања по прегледу. Само једноставни Bit-Tokens.",
  hr: "Bez pretplata. Bez plaćanja po pregledu. Samo jednostavni Bit-Tokens.",
  sw: "Hakuna usajili wa kulipia. Hakuna malipo kwa kila utazamaji. Bit-Tokens rahisi tu.",
  af: "Geen intekeninge nie. Geen betaal-per-kyk nie. Net eenvoudige Bit-Tokens.",
};

/** Small 18+ adult-content label — includes the 18+ marker in every language. */
export const INTRO_ADULT: Record<string, string> = {
  en: "18+ Adult creator content",
  es: "18+ Contenido para adultos de creadores",
  pt: "18+ Conteúdo adulto de criadores",
  fr: "18+ Contenu pour adultes de créateurs",
  de: "18+ Erwachseneninhalte von Creators",
  it: "18+ Contenuti per adulti di creator",
  ru: "18+ Контент для взрослых от авторов",
  ar: "18+ محتوى للبالغين من المبدعين",
  hi: "18+ निर्माताओं की वयस्क सामग्री",
  zh: "18+ 成人创作者内容",
  ko: "18+ 성인 크리에이터 콘텐츠",
  tr: "18+ Yetişkin içerik üreticilerinin içeriği",
  nl: "18+ Volwassenencontent van makers",
  pl: "18+ Treści dla dorosłych od twórców",
  id: "18+ Konten dewasa dari kreator",
  fil: "18+ Adult na nilalaman mula sa mga creator",
  uk: "18+ Контент для дорослих від авторів",
  he: "18+ תוכן של יוצרים למבוגרים בלבד",
  ja: "18+ 成人向けクリエイターコンテンツ",
  "zh-tw": "18+ 成人創作者內容",
  th: "18+ เนื้อหาสำหรับผู้ใหญ่จากครีเอเตอร์",
  vi: "18+ Nội dung của nhà sáng tạo dành cho người lớn",
  ms: "18+ Kandungan pencipta dewasa",
  tl: "18+ na nilalaman mula sa mga adult creator",
  sv: "18+ Vuxeninnehåll från kreatörer",
  no: "18+ Vokseninnhold fra innholdsskapere",
  da: "18+ Voksenindhold fra indholdsskabere",
  fi: "18+ Aikuisille tarkoitettua sisällöntuottajien sisältöä",
  el: "18+ Περιεχόμενο από δημιουργούς για ενήλικες",
  cs: "18+ Obsah od tvůrců pro dospělé",
  ro: "18+ Conținut pentru adulți realizat de creatori",
  hu: "18+ Felnőtt tartalomkészítők tartalmai",
  bg: "18+ Съдържание за възрастни от създатели",
  sr: "18+ Садржај креатора за одрасле",
  hr: "18+ sadržaj autora za odrasle",
  sw: "18+ Maudhui ya watayarishi kwa watu wazima",
  af: "18+ Inhoud van volwasse skeppers",
};

const pickCaption = (dict: Record<string, string>, lang: string): string => {
  const lower = lang.toLowerCase();
  const base = lower.split("-")[0];
  return dict[lower] ?? dict[base] ?? dict.en;
};

export function introCaptions(lang: string): string {
  return pickCaption(INTRO_CAPTIONS, lang);
}

export function introTaglines(lang: string): string {
  return pickCaption(INTRO_TAGLINES, lang);
}

export function introAdultLabels(lang: string): string {
  return pickCaption(INTRO_ADULT, lang);
}

// Start fetching the galaxy photo the moment the app loads.
let skyReady = false;
const skyWaiters = new Set<() => void>();
if (typeof window !== "undefined") {
  const img = new Image();
  const done = () => { skyReady = true; skyWaiters.forEach((f) => f()); skyWaiters.clear(); };
  img.onload = () => (img.decode ? img.decode().catch(() => {}).then(done) : done());
  img.onerror = done;
  img.src = skyCluster;
}
const globeSize = () => Math.round(Math.max(220, Math.min(innerWidth * 0.82, innerHeight * 0.58, 560)));

function Sparkles() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; };
    resize();
    addEventListener("resize", resize);
    const stars = Array.from({ length: 260 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.3,
      s: Math.random() * 4 + 2, p: Math.random() * Math.PI * 2, z: Math.random(),
    }));
    let shoot = { x: 0, y: 0, t: -1 };
    let raf = 0;
    const draw = (now: number) => {
      const w = c.width, h = c.height, t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        // slow warp drift outward from center: the galaxy "breathes"
        const k = 1 + ((t * 0.02 * (st.z + 0.3)) % 0.25);
        const x = (0.5 + (st.x - 0.5) * k) * w, y = (0.5 + (st.y - 0.5) * k) * h;
        const a = 0.25 + 0.75 * Math.abs(Math.sin(t * st.s + st.p));
        const r = st.r * dpr;
        ctx.globalAlpha = a;
        ctx.fillStyle = st.z > 0.7 ? "#ffe3f3" : "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        if (st.r > 1.4 && a > 0.85) { // diffraction glint
          ctx.globalAlpha = (a - 0.85) * 4;
          ctx.fillRect(x - r * 6, y - 0.5 * dpr, r * 12, dpr);
          ctx.fillRect(x - 0.5 * dpr, y - r * 6, dpr, r * 12);
        }
      }
      if (shoot.t < 0 && Math.random() < 0.012) shoot = { x: Math.random() * w, y: Math.random() * h * 0.5, t: 0 };
      if (shoot.t >= 0) {
        shoot.t += 0.025;
        const len = 140 * dpr, px = shoot.x + shoot.t * 420 * dpr, py = shoot.y + shoot.t * 220 * dpr;
        const g = ctx.createLinearGradient(px, py, px - len, py - len * 0.52);
        g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(1, "rgba(255,80,180,0)");
        ctx.globalAlpha = 1 - shoot.t; ctx.strokeStyle = g; ctx.lineWidth = 1.6 * dpr;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - len, py - len * 0.52); ctx.stroke();
        if (shoot.t >= 1) shoot.t = -1;
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}

/**
 * Opening screen everyone sees on load: living pink galaxy, the DTT globe
 * stays at its settled size and position, rotating without an entrance effect.
 */
export default function LaunchIntro() {
  const [countdown, setCountdown] = useState(() => launchCountdown());
  useEffect(() => {
    const timer = window.setInterval(() => setCountdown(launchCountdown()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [show, setShow] = useState(() => typeof window !== "undefined" && !["/verify-email", "/reset-password", "/participant-invite", "/galaxy"].includes(location.pathname) && !new URLSearchParams(location.search).has("nointro"));
  const [leaving, setLeaving] = useState(false);
  const entryReady = useIntroEntryReady(show);
  const [lang, setLang] = useState(() => getTargetLang());
  const [ready, setReady] = useState(skyReady);
  const [size, setSize] = useState(() => (typeof window !== "undefined" ? globeSize() : 300));
  const globeRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ready) return;
    const go = () => setReady(true);
    skyWaiters.add(go);
    const cap = setTimeout(go, 5000); // slow networks still get the intro
    return () => { skyWaiters.delete(go); clearTimeout(cap); };
  }, [ready]);
  useEffect(() => {
    const r = () => setSize(globeSize());
    addEventListener("resize", r);
    return () => removeEventListener("resize", r);
  }, []);
  const reduced = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (!show || !entryReady || reduced) return;
    const animations: Animation[] = [];
    const frame = requestAnimationFrame(() => {
      const source = globeRef.current?.querySelector('[data-testid="entry-pass-globe"] p')?.firstChild;
      const words = titleRef.current?.querySelectorAll<HTMLElement>(".dtt-intro-word");
      if (!source || source.nodeType !== Node.TEXT_NODE || !words) return;
      words.forEach((word, index) => {
        // Measure the original D/T/T pixels, not an estimated globe position.
        const range = document.createRange();
        range.setStart(source, index);
        range.setEnd(source, index + 1);
        const origin = range.getBoundingClientRect();
        const destination = word.getBoundingClientRect();
        const x = origin.x + origin.width / 2 - destination.x - destination.width / 2;
        const y = origin.y + origin.height / 2 - destination.y - destination.height / 2;
        animations.push(word.animate([
          { transform: `translate(${x}px, ${y}px) scale(0.35)`, opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
        ], {
          duration: 2100,
          delay: index * 500,
          easing: "cubic-bezier(0.25, 0.5, 0.25, 1)",
          fill: "backwards",
        }));
      });
      Promise.all(animations.map((animation) => animation.finished)).then(() => {
        const title = titleRef.current;
        const breathe = globeRef.current?.querySelector(".globe-breathe")?.getAnimations()[0];
        if (!title) return;
        title.classList.add("dtt-intro-title-settled");
        if (!breathe) return;
        const pulse = title.getAnimations().find((animation) =>
          animation instanceof CSSAnimation && animation.animationName === "dtt-title-pulse");
        if (pulse) pulse.startTime = breathe.startTime;
      }).catch(() => {}); // Leaving/replaying cancels unfinished flights.
    });
    return () => {
      cancelAnimationFrame(frame);
      animations.forEach((animation) => animation.cancel());
      titleRef.current?.classList.remove("dtt-intro-title-settled");
    };
  }, [show, entryReady, reduced]);

  useEffect(() => {
    const replay = () => { setLeaving(false); setShow(false); requestAnimationFrame(() => setShow(true)); };
    window.addEventListener("dtt:replay-intro", replay);
    return () => window.removeEventListener("dtt:replay-intro", replay);
  }, []);

  useEffect(() => {
    if (!show) return;
    const id = setInterval(() => setLang(getTargetLang()), 500);
    return () => clearInterval(id);
  }, [show, reduced]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setShow(false), 700);
    return () => clearTimeout(t);
  }, [leaving]);

  if (!show) return null;
  const tap = introCaptions(lang);
  const rtl = ["ar", "he", "fa", "ur"].includes(lang.split("-")[0]);

  return (
    <div
      className={`dtt-intro fixed inset-0 z-[230] flex items-center justify-center overflow-hidden bg-background ${countdown.complete ? "dtt-intro-new-year" : ""} ${entryReady ? "dtt-intro-entry-ready" : ""} ${leaving ? "dtt-intro-out" : ""} ${reduced ? "dtt-intro-still" : ""} ${ready ? "dtt-intro-ready" : ""}`}
      role="status" aria-label="Drop That Thing™"
      onClick={(e) => { if (entryReady && !(e.target as Element).closest("[data-intro-keep]")) setLeaving(true); }}
    >
      <div className="dtt-intro-sky absolute inset-0 isolate" aria-hidden data-testid="intro-galaxy">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(skyCluster)})` }} />
        <div className="absolute inset-0" style={{ background: ENTRY_GLOBE.tone, mixBlendMode: "color", opacity: 0.85 }} />
      </div>
      <div className="dtt-intro-core absolute inset-0" aria-hidden />
      <div className="dtt-intro-nebula absolute inset-0" aria-hidden />
      {!reduced && <Sparkles />}
      <div className="dtt-intro-content relative flex flex-col items-center gap-5 px-6 text-center">
        <div ref={globeRef} className="dtt-intro-globe">
          {!countdown.complete && <div className="dtt-intro-launch" data-intro-keep>
            <p className="font-display text-sm font-bold text-primary">{countdown.complete ? "HAPPY NEW YEAR!" : "NEW YEAR’S LAUNCH"}</p>
            {!countdown.complete && <div role="timer" aria-label="New Year's launch countdown, New York midnight" className="mx-auto mt-2 grid max-w-xs grid-cols-4 gap-3 tabular-nums">
              {([[countdown.days, "DAYS"], [countdown.hours, "HOURS"], [countdown.minutes, "MINUTES"], [countdown.seconds, "SECONDS"]] as const).map(([value, label]) => <div key={label}><span className="diamond-digit block text-3xl font-extrabold">{countdownDigits(value)}</span><span className="text-[9px] text-foreground/80">{label}</span></div>)}
            </div>}
            <p className="mt-2 text-[10px] text-foreground/80">January 1, 2027 · Midnight in New York</p>
          </div>}
          <EntryPassGlobe key={size} size={size} solid sharp motionless={reduced} />
        </div>
        <div className="flex flex-col items-center gap-2">
          <h1 ref={titleRef} className="dtt-intro-title notranslate font-black uppercase text-primary" translate="no" aria-label="Drop That Thing™">
            <span className="dtt-intro-word" aria-hidden="true">Drop</span>{" "}
            <span className="dtt-intro-word" aria-hidden="true">That</span>{" "}
            <span className="dtt-intro-word" aria-hidden="true">Thing™</span>
          </h1>
          <p dir={rtl ? "rtl" : "ltr"} className="dtt-intro-tagline notranslate max-w-xs text-[11px] font-semibold uppercase leading-relaxed tracking-[0.18em] text-foreground/80" translate="no">
            {introTaglines(lang)}
          </p>
          <span dir={rtl ? "rtl" : "ltr"} className="dtt-intro-adult notranslate rounded-full border border-primary/40 bg-background/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-primary/90" translate="no">
            {introAdultLabels(lang)}
          </span>
        </div>
        <p dir={rtl ? "rtl" : "ltr"} className="dtt-intro-caption notranslate text-sm font-bold uppercase tracking-[0.3em] text-foreground/85" translate="no">
          {tap}
        </p>
      </div>
    </div>
  );
}
