// Home page (27 Oct 2026): the owner's own design file, "MyTekkStore Homepage Design – Homepage · desktop", section by section, with the
// pictures from the owner's banner pack (public/img/home) and every figure from the catalogue. The design's bracketed placeholders
// ([PRICE], [XX]% OFF, [n], [City], [X] days) are filled from the catalogue or left out when the store has nothing honest to show.
import { useEffect, useRef, useState } from "react";
import { useStore } from "./store.jsx";
import { load, save } from "./api.js";
import { BANK_OFFERS, bankSaving, off, emiPlans, etaText, productUrl, listUrl, catSizes, pic, picSet, avg, brandLogo } from "./data.js";

const HOME = "img/home/";
const src = (name, w) => "/" + HOME + name + (w ? "-" + w : "") + ".webp";
// the five hero banners the owner made (1920 x 600, with a 1080 x 1080 version for phones); the exchange banner waits for an exchange programme
// the four hero slides: live words over four different living-room cards of the owner's set (the owner's banner pack repeated one photo and named a festival; 27 Oct). Every figure comes from the catalogue.
export const heroSlides = ({ smart, big, mini, qled, minEmi, money }) => [
  { key: "home", img: "living-room", fx: "70%", tab: "Big-screen home", eyebrow: "MyTekkStore · Elista", h: "Bring the big-screen experience home.", p: "Factory-direct prices on every size, 24 to 85 inch. Free delivery, cash on delivery and No Cost EMI.", chips: [smart ? "Smart TVs from " + money(smart) : "", "24 to 85 inch", minEmi ? "No Cost EMI from " + money(minEmi) + "/month" : ""], cta: "Shop TVs", href: "/televisions", cta2: "Best Deals", href2: "/offers" },
  { key: "big", img: "go-big", desk: "go-big-orig", fx: "74%", tab: "65 to 85 inch", eyebrow: "Cinema at home", h: "Go big. 65 to 85 inch.", p: "Cinema-size screens for your living room, 165 to 215 cm, with Google TV or webOS Hub built in.", chips: [big ? "Big screens from " + money(big) : "", "Free delivery", "Cash on delivery"], cta: "Shop 65\" and above", href: "/televisions?size=65" },
  { key: "qled", img: "studio", fx: "70%", tab: "QLED colour", eyebrow: "QLED Smart TVs", h: "Colour that pops. Prices that don't.", p: "QLED picture quality from 32 inch upwards, with all your apps built in.", chips: [qled ? "QLED from " + money(qled) : "", "32\" and 43\"", "Android TV"], cta: "Shop QLED TVs", href: "/televisions?type=QLED" },
  { key: "mini", img: "streaming", fx: "76%", tab: "Mini-LED PRO", eyebrow: "New · Mini-LED PRO", h: "Brighter. Deeper. Smoother.", p: "Mini-LED backlight with QLED colour, over 500 nits, Dolby Vision, HDR10, HLG and Dolby Atmos. Google TV 5.0 built in.", chips: [mini ? "Mini-LED PRO from " + money(mini) : "", "55\" and 65\"", "1+1 year warranty*"], cta: "Explore Mini-LED PRO", href: "/televisions?type=Mini-LED+PRO" },
];
const HeroSlide = ({ s, on, eager }) => <a className={"d-slide" + (on ? " on" : "")} data-k={s.key} href={s.href} aria-hidden={!on} tabIndex={on ? 0 : -1}>
  {/* the owner's banners (Drive folder "Banners", 23 Nov 2026): the TV sits right, the words go on the dark left; fx = where a phone's narrower crop centres */}
  <span className="d-sphoto bn" aria-hidden="true" style={{ "--fx": s.fx }}><picture>{s.desk && <source media="(min-width:1250px)" srcSet={`/img/home/hero/${s.desk}-1280.webp 1280w, /img/home/hero/${s.desk}-2160.webp 2160w`} sizes="100vw" />}<img src={"/img/home/hero/" + s.img + "-1280.webp"} srcSet={`/img/home/hero/${s.img}-768.webp 768w, /img/home/hero/${s.img}-1280.webp 1280w, /img/home/hero/${s.img}-2160.webp 2160w`} sizes="100vw" alt="" width="2160" height="728" fetchPriority={eager ? "high" : undefined} loading={eager ? "eager" : "lazy"} decoding="async" /></picture></span>
  <span className="d-stext"><span className="d-seyebrow">{s.eyebrow}</span><strong className="d-sh">{s.h}</strong><span className="d-sp">{s.p}</span>
    <span className="d-schips">{s.chips.filter(Boolean).map((c, i) => <span className={i === 0 ? "gold" : undefined} key={c}>{c}</span>)}</span>
    <span className="d-scta"><span className="d-btn">{s.cta} {I.arrow}</span>{s.cta2 && <span className="d-btn gold">{s.cta2}</span>}</span></span>
</a>;

// the promise strip's icons (Lucide outlines, ISC licence): a delivery truck, a banknote, a calendar with a tick, a shield with a tick
const PROMISE = {
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  cash: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  emi: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
};
// the design's icons, drawn once
const I = {
  cart: <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2.4 12h11L21 7H6" /><circle cx="9" cy="20" r="1.5" /><circle cx="17" cy="20" r="1.5" /></svg>,
  bolt: <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>,
  heart: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="2"><path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z" /></svg>,
  arrow: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  truck: <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="1.6"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></svg>,
  cod: <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="1.6"><path d="M12 3v18M5 8l7-5 7 5M4 21h16" /></svg>,
  emi: <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="1.6"><path d="M4 4h16v12H4zM9 20h6" /><path d="M8 10l2 2 4-4" /></svg>,
  shield: <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="1.6"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" /><path d="M9 12l2 2 4-4" /></svg>,
  lock: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="2"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>,
};

// catalogue readers: the inch and cm from the name, the resolution and panel type, the short title the design uses on its cards
const inchOf = p => +((/\((\d+) inch\)/.exec(p.name || "") || [])[1] || 0);
const cmOf = p => +((/(\d+) cm/.exec(p.name || "") || [])[1] || 0);
const resOf = p => /4K/i.test(p.name) ? "4K Ultra HD" : /Full HD/i.test(p.name) ? "Full HD" : "HD Ready";
const typeOf = p => /Mini-LED/i.test(p.name) ? "Mini-LED PRO" : /QLED/i.test(p.name) ? "QLED" : "LED";
const title = p => `${p.brand} ${inchOf(p)}" (${cmOf(p)} cm) ${p.name.replace(/^\d+ cm \(\d+ inch\) /, "")}`; // the system is in the name or the first feature point, never tacked on with a dot
const twoYear = p => /1 \+ 1|1\+1/.test(((p.specs || []).find(([k]) => /warranty/i.test(k)) || [])[1] || ""); // 1 + 1 year warranty models
const emi9 = p => emiPlans(p.price).at(-1)[1];

// one product card, the design's layout: badges, wishlist, the owner's front card cropped to the set, stars, title, three points, price, EMI line, two buttons, compare
function DCard({ p, tag, tagTone, money, compare }) {
  const { wish } = useStore();
  const d = off(p), n = (p.reviews || []).length;
  return <div className="d-card d-prod">
    <div className="d-badges">{[d > 0 && <span className="d-badge" key="off">{d}% off</span>, tag && <span className={"d-badge " + (tagTone || "dark")} key="tag">{tag}</span>, n === 0 && <span className="d-badge new" key="new">New in store</span>, twoYear(p) && <span className="d-badge warr" key="warr">1+1 yr warranty</span>].filter(Boolean).slice(0, 2)}</div>{/* two badges at most, in this order, so they always fit on one line */}
    <button type="button" className={"d-wish" + (wish.includes(p.id) ? " on" : "")} data-wish={p.id} aria-label={wish.includes(p.id) ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={wish.includes(p.id)}>{I.heart}</button>
    <a className={"d-ph" + (p.room ? " room" : /_main.webp$/.test(p.img || "") ? " white" : "")} href={productUrl(p)} aria-label={title(p)}>{p.room && <img className="d-room" src={pic(p.room, 480)} srcSet={picSet(p.room)} sizes="(max-width:760px) 46vw, 300px" alt="" loading="lazy" width="1200" height="737" />}<img className={p.room ? "d-alt" : undefined} src={pic(p.img, 480)} srcSet={picSet(p.img)} sizes="(max-width:760px) 46vw, 300px" alt="" loading="lazy" width="1500" height="1500" /></a>
    {n > 0 && <span className="d-stars short">★ <span>{avg(p).toFixed(1)}</span></span>}
    <a className="d-title" href={productUrl(p)}>{title(p)}</a>
    <ul className="d-pts">{(p.features || []).slice(0, 3).map(f => <li key={f}>{f.replace(/ · /g, " & ")}</li>)}</ul>
    <div className="d-pricerow"><span className="d-price">{money(p.price)}</span>{p.mrp > p.price && <span className="d-mrp">{money(p.mrp)}</span>}</div>
    {p.price >= 15000 && <span className="d-save">{p.mrp > p.price ? "Save " + money(p.mrp - p.price) + " · " : ""}10% off with HDFC Bank</span>}
    {p.low30 && <span className="d-cl low"><b>Lowest price</b>{" "}in 30 days</span>}
    {/* one fact per line, the way the large stores' cards read: EMI (only on models that have it), the delivery date, then COD and warranty */}
    {p.emi && <span className="d-cl"><b>No Cost EMI</b> from {money(emi9(p))}/month</span>}
    <span className="d-cl del"><b>Free delivery</b> by {etaText().split(" to ").pop()}</span>
    <div className="d-btns"><button type="button" className="d-btn" data-add={p.id}>{I.cart}Add to cart</button><button type="button" className="d-btn black" data-buy={p.id}>{I.bolt}Buy now</button></div>
    {compare && <label className="d-cmp"><input type="checkbox" checked={compare[0].includes(p.id)} onChange={() => compare[1](p.id)} /> Add to compare</label>}
  </div>;
}

const Head = ({ h, sub, link, href, children }) => <div className="d-hd"><div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}><div><h2 className="d-h">{h}</h2>{sub && <p className="d-sub">{sub}</p>}</div>{children}</div>{link && <a className="d-link" href={href}>{link}</a>}</div>;

const phone = typeof matchMedia === "function" && matchMedia("(max-width:760px)").matches;
const W = n => "img/elista/" + n + ".webp";
const SIZE_SHOT = { 24: "Elista-24in-HD-LED_screen", 32: "T24_screen", 43: "Type-Android_screen", 50: "Type-NonSmart_screen", 55: "T19_screen", 65: "Elista-65in-Google-TV_screen", 75: "Type-QLED_screen", 85: "Type-webOS_screen" };
const BUDGET_SHOT = ["Elista-24in-HD-LED_main", "Type-Android", "Type-webOS", "Elista-65in-Google-TV_main", "Type-QLED"];
const RZ_SHOT = { "HD Ready": "T24_main", "Full HD": "Type-NonSmart", "4K Ultra HD": "Type-webOS", "Mini-LED PRO": "T19_main" };
const RZ_IMG = { "HD Ready": "hd", "Full HD": "fhd", "4K Ultra HD": "4k", "Mini-LED PRO": "mini" }, RZ_M = { "HD Ready": 1.05, "Full HD": 2.07, "4K Ultra HD": 8.29, "Mini-LED PRO": 8.29 };
function Resolution({ cards, money }) {
  return <>
    <div className="d-hd"><div><h2 className="d-h">The right resolution for you</h2><p className="d-sub">More pixels, more detail: the bigger the screen or the closer you sit, the more you need.</p></div><a className="d-link" href="/buying-guide">Buying guide</a></div>
    <div className="rc-row d-g4 d-rail d-rail-sz">{cards.map(c => <a className={"rc" + (c.label === "Mini-LED PRO" ? " pro" : "")} href={c.href} key={c.label}>
      <span className="rc-img"><img src={pic(W(RZ_SHOT[c.label]), 480)} srcSet={picSet(W(RZ_SHOT[c.label]))} sizes="(max-width:760px) 44vw, 300px" alt="" loading="lazy" width="1500" height="1500" /><b>{c.short}</b></span>
      <strong>{c.label}</strong>
      <span className="rc-px">{c.px} · {c.mp} pixels</span>
      <span className="rc-best">{c.best}</span>
      <span className="rc-f"><span>{c.sizes.map(n => n + '"').join(", ")}</span><b>From {money(c.c.price)}</b></span>
    </a>)}</div>
  </>;
}
// a thin offer strip above Deals of the Day (Abhimanyu): the live bank offer and EMI, one line, closable, remembered once closed
function PromoStrip() {
  const [shut, setShut] = useState(() => !!load("promoShut", "")); if (shut) return null;
  const hdfc = BANK_OFFERS.find(o => /HDFC/.test(o[0]));
  return <div className="d-wrap"><div className="promo-strip" role="region" aria-label="Offer">
    <span className="ps-tag">Offer</span>
    <a href="/offers"><b>{hdfc ? hdfc[1] + " with " + hdfc[0] : "Bank offers"}</b>{hdfc ? " (" + hdfc[2].replace(/\.$/, "").replace(/ on HDFC Bank.*$/, "") + ")" : ""} · No Cost EMI for 6 or 9 months · Free delivery on every TV <u>See offers</u></a>
    <button type="button" className="ps-x" aria-label="Close this offer" onClick={() => { save("promoShut", "1"); setShut(true); }}>×</button></div></div>;
}
function Countdown() {
  const until = () => { const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })); return 86400 - (ist.getHours() * 3600 + ist.getMinutes() * 60 + ist.getSeconds()); };
  const [s, setS] = useState(until); useEffect(() => { const t = setInterval(() => setS(until()), 1000); return () => clearInterval(t); }, []);
  const two = n => String(n).padStart(2, "0");
  return <span className="d-count" role="timer" aria-label="Deals refresh in">Refreshes in <b>{two(Math.floor(s / 3600))}</b>h <b>{two(Math.floor(s / 60) % 60)}</b>m <b>{two(s % 60)}</b>s</span>;
}
export function Home() {
  const { P, money } = useStore();
  const tvs = P.filter(p => p.cat === "Televisions");
  const minTv = tvs.length ? Math.min(...tvs.map(p => p.price)) : 0;
  const emis = tvs.filter(p => p.emi).map(emi9), minEmi = emis.length ? Math.min(...emis) : 0;
  const maxOff = Math.max(0, ...tvs.map(off));
  const by = id => tvs.find(p => p.id === id);
  const picks = ids => ids.map(by).filter(Boolean);
  const from = list => list.length ? money(Math.min(...list.map(p => p.price))) : "";
  const { all: sizes } = catSizes(P, "Televisions");
  const bySize = n => tvs.filter(p => inchOf(p) === n);
  const [cur, setCur] = useState(0), [hold, setHold] = useState(false), [cmp, setCmp] = useState([]), touch = useRef(0);
  const toggleCmp = id => setCmp(c => c.includes(id) ? c.filter(x => x !== id) : c.length >= 4 ? c : [...c, id]);
  const compare = [cmp, toggleCmp];
  // the deals timer: the row refreshes at midnight, India time
  // the Help button steps aside while the banner's slide tabs are on screen, so it never covers the fourth tab (tester's report)
  useEffect(() => { const t = document.querySelector(".d-tabs"); if (!t || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(([e]) => document.body.classList.toggle("hero-tabs-in", e.isIntersecting)); io.observe(t);
    return () => { io.disconnect(); document.body.classList.remove("hero-tabs-in"); }; }, []);
  useEffect(() => { document.title = "Mytekkstore | Elista Smart TVs at factory-direct prices"; }, []);
  const swipeStart = e => { touch.current = e.touches[0].clientX; };
  const swipeEnd = e => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) setCur(c => (c + (dx < 0 ? 1 : 3)) % 4); };

  // the design's picks, by catalogue id (26 the 55 inch webOS, 30 the 65 inch Xplore, 20 the 43 inch Coolita, 18 the 65 inch Mini-LED PRO ...)
  const deals = [[26, "Bestseller", "dark"], [30, "Big screen", "gold"], [20, "Value pick", "green"], [18, "Premium", "dark"]].map(([id, tag, tone]) => ({ p: by(id), tag, tone })).filter(x => x.p);
  // owner's sheet, 7 Dec: Bestsellers gives way to Shop by budget, and a new "The right resolution for you" (four cards); both built from the catalogue
  const BUDGET = [[0, 20000, "Under ₹20,000", "Under", "₹20K"], [20000, 35000, "₹20,000 to ₹35,000", "Between", "₹20K – 35K"], [35000, 70000, "₹35,000 to ₹70,000", "Between", "₹35K – 70K"],
    [70000, 100000, "₹70,000 to ₹1 lakh", "Between", "₹70K – 1L"], [100000, 0, "Above ₹1 lakh", "Above", "₹1 Lakh"]];
  const cheapest = list => [...list].sort((a, b) => a.price - b.price)[0], inchList = list => [...new Set(list.map(inchOf))].sort((a, b) => a - b).map(n => n + '"').join(", ");
  const budgets = BUDGET.map(([a, b, label, kick, big]) => { const list = tvs.filter(p => (!a || p.price >= a) && (!b || p.price <= b)); return list.length && { label, kick, big, n: list.length, c: cheapest(list), sizes: [...new Set(list.map(inchOf))].sort((x, y) => x - y), href: listUrl({ cat: "Televisions", min: a || "", max: b || "" }) }; }).filter(Boolean);
  const resOf = p => { const r = ((p.specs || []).find(([k]) => k === "Resolution") || [])[1] || ""; return /Mini-LED/.test(p.name) ? "" : /4K/.test(r) ? "4K Ultra HD" : /Full HD/.test(r) ? "Full HD" : /HD/.test(r) ? "HD Ready" : ""; };
  // [name, short, pixels, millions of pixels, detail out of 4, grid cell px for the picture, best for, filter, which TVs]
  const resCards = [["HD Ready", "HD", "1366 × 768", "1 million", 1, 12, "Bedrooms and kitchens, watched from close by", { res: "HD Ready" }, p => resOf(p) === "HD Ready"],
    ["Full HD", "FHD", "1920 × 1080", "2 million", 2, 8, "Small rooms and everyday TV", { res: "Full HD" }, p => resOf(p) === "Full HD"],
    ["4K Ultra HD", "4K", "3840 × 2160", "8.3 million", 4, 4, "Living rooms: four times the detail of Full HD", { res: "4K Ultra HD" }, p => resOf(p) === "4K Ultra HD"],
    ["Mini-LED PRO", "4K+", "3840 × 2160", "8.3 million", 4, 0, "The brightest picture: Mini-LED backlight, Dolby Vision", { type: "Mini-LED PRO" }, p => /Mini-LED/.test(p.name)]]
    .map(([label, short, px, mp, lvl, cell, best, q, is]) => { const list = tvs.filter(is); return list.length && { label, short, px, mp, lvl, cell, best, sizes: [...new Set(list.map(inchOf))].sort((a, b) => a - b), n: list.length, c: cheapest(list), href: listUrl({ cat: "Televisions", ...q }) }; }).filter(Boolean);
  const big = [...picks([18]), ...[65, 75, 85].map(n => tvs.filter(p => inchOf(p) === n && p.id !== 18).sort((a, b) => a.price - b.price)[0]).filter(Boolean)]; // one row (owner, 7 Dec)
  const cmpPicks = picks([26, 29, 19]);
  const mini = by(19) || by(18);
  const miniAll = tvs.filter(p => typeOf(p) === "Mini-LED PRO");
  const reviews = tvs.flatMap(p => (p.reviews || []).map(r => ({ ...r, p }))).slice(-3).reverse();
  const allReviews = tvs.flatMap(p => p.reviews || []);
  const types = [
    ["Google TV", "Elista-65in-Google-TV_main", tvs.filter(p => p.os === "Google TV" && typeOf(p) !== "Mini-LED PRO"), listUrl({ cat: "Televisions", os: "Google TV" }), "32\"–85\""],
    ["webOS Hub", "Type-webOS", tvs.filter(p => p.os === "WebOS"), listUrl({ cat: "Televisions", os: "WebOS" }), "Magic Remote"],
    ["Mini-LED PRO", "T19_main", miniAll, listUrl({ cat: "Televisions", type: "Mini-LED PRO" }), "Dolby Vision"],
    ["QLED", "Type-QLED", tvs.filter(p => typeOf(p) === "QLED"), listUrl({ cat: "Televisions", type: "QLED" }), ""],
    ["Budget Smart", "Type-Android", tvs.filter(p => /Android|Coolita/.test(p.os || "")), listUrl({ cat: "Televisions", max: 30000 }), "Android · Coolita"],
    ["Non-Smart HD", "T24_main", tvs.filter(p => !p.os), listUrl({ cat: "Televisions", max: 16990 }), ""],
  ];
  const OUTLINE = { 24: "54%", 32: "60%", 43: "66%", 50: "72%", 55: "78%", 65: "84%", 75: "92%", 85: "96%" }; // the design's size cards: an outline that grows with the screen
  const DIST = { 24: "1–1.5 m away", 32: "1.2–2 m away", 43: "1.6–2.5 m away", 50: "2–2.8 m away", 55: "2–3 m away", 65: "2.5–3.5 m away", 75: "3–4 m away", 85: "3.2–4.5 m away" }; // common guidance for 4K and HD screens
  const rooms = { 24: "Kitchen", 32: "Bedroom", 43: "Small room", 50: "Living room", 55: "Living room, 2 BHK", 65: "Large room", 75: "Home theatre", 85: "Home theatre" };
  const bankTone = i => i < 2 ? "green" : "gold";

  const minOf = l => l.length ? Math.min(...l.map(p => p.price)) : 0;
  const slides = heroSlides({ smart: minOf(tvs.filter(p => p.os)), big: minOf(tvs.filter(p => inchOf(p) >= 65)), mini: minOf(miniAll), qled: minOf(tvs.filter(p => typeOf(p) === "QLED")), minEmi, money });
  // the hero moves on every 3 s (owner, 25 Nov; was 4 s); a dot or swipe restarts the 3 s, a mouse over it or focus inside holds it, a hidden tab or reduced motion never moves it
  useEffect(() => { if (hold || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setInterval(() => { if (!document.hidden) setCur(c => (c + 1) % slides.length); }, 3000); return () => clearInterval(t); }, [cur, hold, slides.length]);
  return <div className="hp">
    <h1 className="vh">Mytekkstore: Elista smart TVs at factory-direct prices, with free delivery, cash on delivery and No Cost EMI</h1>{/* the page's name for search engines and screen readers; the visible headlines are the slides below */}
    {/* the hero: the owner's banners, one at a time, dots below, a swipe on a phone */}
    <section className={"d-hero" + (hold ? " hold" : "")} aria-roledescription="carousel" aria-label="Offers" onTouchStart={swipeStart} onTouchEnd={swipeEnd} onPointerEnter={e => e.pointerType === "mouse" && setHold(true)} onPointerLeave={() => setHold(false)} onFocus={e => e.target.matches(":focus-visible") && setHold(true)} onBlur={() => setHold(false)}>
      {slides.map((s, i) => <HeroSlide s={s} on={i === cur} eager={i === 0} key={s.key} />)}
      <div className="d-dots d-tabs" role="tablist">{slides.map((s, i) => <button type="button" role="tab" aria-selected={i === cur} aria-label={"Slide " + (i + 1) + ": " + s.h} className={i === cur ? "on" : undefined} onClick={() => setCur(i)} key={s.key}><b>{String(i + 1).padStart(2, "0")}</b><span>{s.tab}</span>{i === cur && <i className="d-prog" key={cur} aria-hidden="true" />}</button>)}</div>
    </section>

    <PromoStrip money={money} />
    <section className="d-wrap" id="deals" style={{ paddingTop: 48 }}>
      <Head h="Deals of the Day" link="All deals" href={listUrl({ cat: "Televisions", sort: "off" })}><Countdown /></Head>
      <div className="d-g4 d-roomy d-rail">{deals.map(({ p, tag, tone }) => <DCard p={p} tag={tag} tagTone={tone} money={money} compare={compare} key={p.id} />)}</div>
    </section>

    <section className="d-wrap d-sec">
      <Head h="With every order" sub="What you get when you buy direct from MyTekkStore." />
      {/* four promises in one calm strip (28 Oct, after studying Croma's trust tiles): one icon, one title, one line each; the whole tile links to the policy */}
      <div className="d-promise">{[
        [PROMISE.truck, "Free delivery", "Across India, usually in 3 to 5 days", "/shipping-policy"],
        [PROMISE.cash, "Cash on delivery", "Pay when your TV arrives", "/shipping-policy#door"],
        [PROMISE.emi, "No Cost EMI", minEmi ? "From " + money(minEmi) + "/month on leading bank cards" : "Easy monthly instalments", "/refund-policy#emi"],
        [PROMISE.shield, "Brand warranty", "Sealed Elista TVs, 1 or 1+1 years", "/warranty"],
      ].map(([ic, t, d, h]) => <a className="d-prom" href={h} key={t}><span className="d-promic"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ic }} /></span><span className="d-promt"><b>{t}</b><small>{d}</small></span></a>)}</div>
    </section>

    <section className="d-wrap d-sec"><FestiveBanner tvs={tvs} maxOff={maxOff} minEmi={minEmi} money={money} /></section>

    <section className="d-wrap d-sec" id="bank-offers">
      <Head h="Bank & payment offers" sub="Save more when you pay by card." link="All offers & T&C" href="/offers" />
      <BankPanel tvs={tvs} calc={false} />{/* the home page shows the bank offers only; the No Cost EMI calculator is on the Offers page (owner, 7 Dec) */}
    </section>

    <section className="d-wrap d-sec" id="budget">
      <Head h="Shop by budget" sub="Pick your price range: every TV in it, with free delivery and cash on delivery." link="All TVs" href="/televisions" />
      {/* price-led cards, the way Croma and Amazon show "TVs under ₹X": the range first and big, then the sizes, the TV, and where it starts */}
      <div className="bud-row d-rail d-rail-sz">{budgets.map(({ label, kick, big, n, c, sizes, href }, bi) => <a className="bud" href={href} key={label} aria-label={label + ", " + n + " TVs, from " + money(c.price)}>
        <span className="bud-k">{kick}</span><b className="bud-p">{big}</b>
        <span className="bud-sz">{sizes.map(x => <i key={x}>{x}"</i>)}</span>
        <span className="bud-img"><img src={pic(W(BUDGET_SHOT[bi] || "Type-webOS"), 480)} srcSet={picSet(W(BUDGET_SHOT[bi] || "Type-webOS"))} sizes="(max-width:760px) 44vw, 240px" alt="" loading="lazy" width="1500" height="1500" /></span>
        <span className="bud-f"><span><b>{n} TV{n === 1 ? "" : "s"}</b> from {money(c.price)}</span><em aria-hidden="true">→</em></span>
      </a>)}</div>
    </section>

    <section className="d-wrap d-sec" id="sizes">
      <Head h="Shop by size" sub={"Sit 1.5× the screen width away for the best picture. Example: a 55\" TV suits a sofa about 2 metres from the wall."} link="Size guide" href="/buying-guide" />
      <div className="d-lineup d-rail d-rail-sz">{(used => [...sizes].sort((x, y) => x.n - y.n).map((sz, i) => { const list = bySize(sz.n), want = [/QLED/, /Google/, /Coolita|Android/, /WebOS/, /Mini-LED/, /Google/, /WebOS/][i % 7], screen = p => /_main\.webp$/.test(p.img || "") ? p.img.replace("_main.", "_screen.") : "", sp = list.find(p => screen(p) && !used.has(screen(p)) && want.test(p.name + " " + (p.os || ""))) || list.find(p => screen(p) && !used.has(screen(p))) || list.find(screen), shot = SIZE_SHOT[sz.n] ? [W(SIZE_SHOT[sz.n])] : sp && [screen(sp)], _u = sp && used.add(screen(sp)), cm = cmOf(list[0] || {}); return <a className="d-sz" href={listUrl({ cat: "Televisions", size: sz.n })} key={sz.n}>
        <span className="d-szstage" aria-hidden="true"><span className="d-szscreen" style={{ width: Math.round(34 + (sz.n - 24) / (85 - 24) * 64) + "%" }}>{shot && <img src={pic(shot[0], 480)} alt="" loading="lazy" width="480" height="480" />}</span><span className="d-szstand"></span></span>
        <span className="d-szinfo"><strong>{sz.n}"</strong><small>{cm ? cm + " cm · " : ""}{DIST[sz.n] || ""}</small><span className="d-szroom">{rooms[sz.n] || "Living room"}</span><span className="d-szfrom">from <b>{from(list)}</b></span></span>
      </a>; }))(new Set())}</div>{/* a different screen picture for each size where the catalogue has one */}
    </section>

    <section className="d-wrap d-sec" id="types">
      <Head h="Shop by type" link="All TVs" href="/televisions" />
      <div className="d-g6 d-rail d-rail-sz">{types.filter(([, , list]) => list.length).map(([name, tile, list, href, note]) => <a className={"d-card d-type" + (/_2$/.test(tile) ? "" : " white")} href={href} key={name}>
        <div className="d-tv"><img src={pic("img/elista/" + tile + ".webp", 480)} srcSet={picSet("img/elista/" + tile + ".webp")} sizes="(max-width:900px) 46vw, 260px" alt="" loading="lazy" width="1500" height="1500" /></div>
        <strong>{name}</strong>{note && <span className="d-emi">{note.replace(/ · /g, ", ")}</span>}<span className="d-from">From <b>{from(list)}</b></span>{Math.max(...list.map(off)) > 0 && <span className="d-save">Up to {Math.max(...list.map(off))}% off</span>}
      </a>)}</div>
    </section>

    <section className="d-wrap d-sec" id="resolution"><Resolution cards={resCards} money={money} /></section>

    <section className="d-wrap d-sec" id="big-screens">
      <Head h={"Big screens: 65\" to 85\""} sub="Cinema at home. Free delivery and cash on delivery on every TV." link="View all" href={listUrl({ cat: "Televisions", size: "65+" })} />
      <div className="d-g4 d-rail">{big.map(p => <DCard p={p} tag={p.id === 18 ? "Flagship" : undefined} money={money} compare={compare} key={p.id} />)}</div>
    </section>

    {mini && <section className="d-wrap d-sec">
      <div className="d-feature">
        <div className="d-fimg"><img src="/img/home/flagship-mini.webp" srcSet="/img/home/flagship-mini-640.webp 640w, /img/home/flagship-mini.webp 930w" sizes="(max-width:900px) 100vw, 55vw" alt="Elista Mini-LED PRO" loading="lazy" width="930" height="745" /></div>
        <div className="d-ftext">
          <span className="d-kick">Flagship · Mini-LED PRO</span>
          <h3 className="d-h" style={{ fontSize: 36, lineHeight: 1.08 }}>Brighter. Deeper. Smoother. Our most premium picture.</h3>
          <p className="d-sub">Mini-LED backlight with QLED colour, over 500 nits, Dolby Vision, HDR10, HLG and Dolby Atmos sound. Google TV 5.0 built in.</p>
          <div className="d-stats"><div><div className="d-h">&gt;500</div><span className="d-emi">nits brightness</span></div><div><div className="d-h">Dolby</div><span className="d-emi">Vision · Atmos</span></div><div><div className="d-h">{miniAll.map(inchOf).sort((a, b) => a - b).map(n => n + "\"").join(" · ")}</div><span className="d-emi">{miniAll.length === 1 ? "one size" : "two sizes"}</span></div><div><div className="d-h">1+1 yr</div><span className="d-emi">warranty*</span></div></div>
          <div className="d-pricerow" style={{ marginTop: 8 }}><span className="d-price" style={{ fontSize: 30 }}>{money(mini.price)}</span>{mini.mrp > mini.price && <span className="d-mrp">{money(mini.mrp)}</span>}<span className="d-save">No Cost EMI {money(emi9(mini))}/mo</span></div>
          <div className="d-btns start"><a className="d-btn" href={listUrl({ cat: "Televisions", type: "Mini-LED PRO" })}>Shop Mini-LED PRO</a><a className="d-btn ghost" href={productUrl(mini) + "#t-specs"}>View full specs</a></div>
        </div>
      </div>
    </section>}

    {cmpPicks.length === 3 && <section className="d-wrap d-sec d-cmpsec">
      <Head h="Compare top picks" sub="The three TVs most customers choose between." link="Compare all" href={"/compare?ids=" + cmpPicks.map(p => p.id).join(",")} />
      <div className="d-tbl"><table><thead><tr><th style={{ width: "22%" }}>Model</th>{cmpPicks.map(p => <th key={p.id}><a href={productUrl(p)}>{title(p)}</a></th>)}</tr></thead><tbody>
        <tr><td className="muted">Price</td>{cmpPicks.map(p => <td key={p.id}><span className="d-price" style={{ fontSize: 20 }}>{money(p.price)}</span>{p.mrp > p.price && <span className="d-mrp"> {money(p.mrp)}</span>}</td>)}</tr>
        {[["Picture", /resolution|display|picture/i], ["Sound", /sound|speaker|audio/i], ["Smart", /smart|operating|platform/i], ["Memory", /ram|memory|storage/i], ["Warranty", /warranty/i]].map(([row, re]) => <tr key={row}><td className="muted">{row}</td>{cmpPicks.map(p => { const vals = (p.specs || []).filter(([k]) => re.test(k)).map(([, v]) => v); return <td key={p.id}>{[...new Set(vals)].slice(0, 2).join(", ") || "Not stated"}</td>; })}</tr>)}
        <tr><td></td>{cmpPicks.map(p => <td key={p.id}><button type="button" className="d-btn" style={{ height: 46, padding: "0 20px", fontSize: 14 }} data-add={p.id}>{I.cart}Add to cart</button></td>)}</tr>
      </tbody></table></div>
    </section>}

    {/* the owner's trust strip (Strip_Trust.jpg) where the design keeps its figures band */}
    <section className="d-strip"><img src={src("Strip_Trust", 960)} srcSet={`${src("Strip_Trust", 960)} 960w, ${src("Strip_Trust")} 1920w`} sizes="100vw" alt="Premium TVs · Multiple Brands · Factory-Direct Prices · No-Cost EMI Options" loading="lazy" width="1920" height="250" /></section>

    <section className="d-wrap d-sec">
      <Head h="Brands we stock" link="All brands" href="/products" />
      <div className="d-brands">{[...new Set(tvs.map(p => p.brand))].map(b => <a className="d-brand" href={"/products?brand=" + encodeURIComponent(b)} key={b}>{brandLogo(b) ? <img src={brandLogo(b)} alt={b} width="297" height="109" /> : b.toUpperCase()}</a>)}</div>
    </section>

    {allReviews.length >= 3 && <section className="d-wrap d-sec">
      <div className="d-hd"><h2 className="d-h">Customers say</h2><span className="d-stars big">★★★★★ <span>{(allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length).toFixed(1)} from {allReviews.length} reviews</span></span></div>
      <div className="d-g3">{reviews.map((r, i) => <div className="d-card d-review" key={i}><span className="d-stars">{"★".repeat(r.rating)}</span><p>{r.text}</p><span className="d-emi">{r.name} · {inchOf(r.p)}" {r.p.os || "TV"}{r.verified ? " · Verified purchase" : ""}</span></div>)}</div>
    </section>}

    <section className="d-wrap d-sec" id="faq">
      <Head h="Questions people ask before buying" link="Help centre" href="/contact" />
      <div className="d-faq">
        {[["Is the price lower than Amazon or Croma?", "Our prices are factory-direct for Elista, with no seller margin added."], ["How is MyTekkStore different from Croma, Amazon or Flipkart?", "Price: factory-direct, no seller margin added. Delivery: free on every TV, not varying by seller. Cash on delivery: on every TV. No Cost EMI: on every smart TV, not selected items only. Product: genuine, with the brand's warranty. Support: direct from the store, not a call centre. What the big stores have that we do not yet is a shop you can walk into and thousands of reviews, which this store earns one delivered TV at a time."], ["How fast is delivery?", "Free delivery across India, usually within 3 to 5 days. You get tracking by email and from your account."],
          ["Can I pay cash on delivery?", "Yes. Cash on delivery is available on every TV. You can also pay online by UPI, card or net banking."], ["Which cards get No Cost EMI?", "HDFC, ICICI, SBI, Axis and Kotak credit cards, for 6 or 9 months. The interest is borne by us."],
          ["What about warranty and service?", "Every TV carries Elista's 1 or 1+1 year warranty. Register it with the brand after delivery; Elista's service network handles repairs."], ["Is the TV genuine?", "Yes. Every TV is a new, sealed Elista unit with the brand warranty card, sourced directly from the manufacturer."]].map(([q, a]) => <details key={q} open={!phone}><summary><strong>{q}</strong></summary><span className="d-sub">{a}</span></details>)}
      </div>
    </section>

    <section className="d-wrap d-sec">
      <Head h="Buying guides" link="All guides" href="/buying-guide" />
      <div className="d-g3 d-rail d-rail-guide">
        <a className="d-card d-guide" href="/buying-guide"><img src={pic(W("Elista-24in-HD-LED_screen"), 480)} alt="" loading="lazy" /><div><strong>Which TV size is right for your room?</strong><span className="d-emi">A 2-minute guide with distances for every size.</span></div></a>
        <a className="d-card d-guide" href="/buying-guide"><img src={pic(W("T19_screen"), 480)} alt="" loading="lazy" /><div><strong>QLED vs Mini-LED vs 4K LED</strong><span className="d-emi">What the names mean and which is worth paying for.</span></div></a>
        <a className="d-card d-guide" href="/buying-guide"><img src={pic(W("Elista-65in-Google-TV_screen"), 480)} alt="" loading="lazy" /><div><strong>Google TV or webOS Hub?</strong><span className="d-emi">Apps, remotes and voice, compared side by side.</span></div></a>
      </div>
    </section>

    <section className="d-pay"><div className="d-wrap">
      <div className="d-payhead"><h2 className="d-h" style={{ fontSize: 24 }}>Pay the way you like</h2><span className="d-secure">{I.lock}Secure checkout · GST invoice on every order</span></div>
      <div className="d-g6">{[["UPI", "GPay, PhonePe, Paytm, any UPI app"], ["Cards", "Visa, Mastercard, RuPay, Amex"], ["No-cost EMI", "6 or 9 months on HDFC, ICICI, SBI, Axis, Kotak", true], ["Net banking", "All major Indian banks"], ["Cash on delivery", "Pay at your door, on every TV"], ["Free delivery", "On every TV, anywhere we deliver", true]].map(([t, d, gold]) => <div className="d-paybox" key={t}><strong className={gold ? "gold" : undefined}>{t}</strong><span className="d-emi">{d}</span></div>)}</div>
    </div></section>

    {cmp.length >= 2 && <a className="d-cmpbar" href={"/compare?ids=" + cmp.join(",")}>Compare {cmp.length} TVs →</a>}
  </div>;
}

// The festive banner, the design's way: a dark card, the kicker in gold, the figures from the catalogue, the owner's festive-lights
// living-room card as the picture. Also the opener of the offers page.
// Bank and payment offers, 29 Oct: each bank offer drawn as the card it applies to (black and gold, with its chip), and No Cost EMI
// as a strip whose 6 and 9 month buttons show the real instalment on the lowest-priced No Cost EMI TV. Used on the home and offers pages.
const CHIP = <svg className="bk-chip" viewBox="0 0 46 34" aria-hidden="true"><rect x="1" y="1" width="44" height="32" rx="6" fill="url(#bkg)" stroke="#1F4FA8" strokeOpacity=".35" /><path d="M1 12h14m16 0h14M1 22h14m16 0h14M15 1v32M31 1v32M15 12h16v10H15z" fill="none" stroke="#1F4FA8" strokeOpacity=".45" /><defs><linearGradient id="bkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#C9D7F3" /><stop offset="1" stopColor="#3F6FD1" /></linearGradient></defs></svg>;
const WAVES = <svg className="bk-nfc" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M15.5 2.5a13 13 0 0 1 0 19" /></svg>;
export function BankPanel({ tvs, calc = true }) {
  // 24 Nov rebuild, in the pattern of Amazon's and Flipkart's offer lists: one panel. Left, each bank offer as a row with a small card in
  // the bank's colour and what it saves on the chosen TV, worked out from the offer's own terms; right, a No Cost EMI calculator where the
  // customer picks the TV and the months. Indian cards and EMI exist only in rupees, whatever display currency the header shows.
  const { country } = useStore(), money = n => "₹" + Math.round(n).toLocaleString("en-IN"), num = t => +String(t || "").replace(/[^\d]/g, "");
  const emi = BANK_OFFERS.find(x => /EMI/.test(x[0])), banks = BANK_OFFERS.filter(x => x !== emi), saving = o => bankSaving(o, tv.price);
  const list = tvs.filter(x => x.emi).sort((p, q) => p.price - q.price), short = p => p.name.replace(/^\d+ cm \((\d+) inch\) /, '$1" ');
  const [id, setId] = useState(list[0] ? list[0].id : 0), [m, setM] = useState(9);
  const tv = list.find(x => x.id === +id) || list[0]; if (!tv) return null;
  const plans = emiPlans(tv.price), cur = plans.find(([n]) => n === m) || plans[plans.length - 1];
  return <>
    <div className={"bk-panel" + (calc ? "" : " one")}>
      <div className="bk-list"><p className="bk-eye">Instant bank discounts {calc && <span>on {short(tv)}</span>}</p>
        {banks.map(o => { const [bank, big, terms, color] = o, sv = saving(o); return <a className="bk-row" href="/offers#bank-terms" style={{ "--bc": color }} key={bank}>
          <span className="bk-mini" aria-hidden="true"><i></i><b>{bank.replace(/ Bank$/, "")}</b></span>
          <span className="bk-txt"><b>{big} with {bank}</b><small>{terms}</small></span>
          {calc ? <span className={"bk-save" + (sv.ok ? "" : " no")}>{sv.ok ? <><small>You save</small><b>{money(sv.v)}</b></> : <><small>Min. order</small><b>{money(sv.min)}</b></>}</span>
            : sv.min > 0 && <span className="bk-save no"><small>Min. order</small><b>{money(sv.min)}</b></span>}</a>; })}
        <p className="bk-fine">Applied automatically when you pay with an eligible card at checkout. One bank offer per order; it can be combined with No Cost EMI. Offers are run by the banks and follow their terms.</p></div>
      {calc && emi && <div className="bk-calc"><p className="bk-eye gold">No Cost EMI</p>
        <label className="bk-pick"><span>TV</span><select value={tv.id} onChange={e => setId(+e.target.value)} aria-label="Choose a TV">{list.map(x => <option value={x.id} key={x.id}>{short(x)} · {money(x.price)}</option>)}</select></label>
        <div className="bk-seg" role="radiogroup" aria-label="EMI months">{plans.map(([n]) => <button type="button" role="radio" aria-checked={n === cur[0]} className={n === cur[0] ? "on" : ""} onClick={() => setM(n)} key={n}>{n} months</button>)}</div>
        <b className="bk-emi-v">{money(cur[1])}<small>/month</small></b>
        <p className="bk-calc-note">{cur[0]} payments of {money(cur[1])}, total {money(tv.price)}. No interest; {emi[2].replace(/^6 or 9 months on /, "on ").replace(/\.$/, "")}.</p>
        <a className="bk-go" href={productUrl(tv)}>View this TV</a></div>}
    </div>
    {country !== "India" && <p className="d-bnote bk-intl">These offers are on Indian bank cards, for orders delivered in India, so they are shown in rupees.</p>}
  </>;
}

export function FestiveBanner({ tvs, maxOff, minEmi, money, href = "/offers", cta = "Shop festive deals" }) {
  if (!tvs || !tvs.length) return null;
  const lead = `Festive prices on QLED, 4K and Google TVs. Bank offers${minEmi ? ", No Cost EMI from " + money(minEmi) + "/month" : ""}, free delivery and cash on delivery on every TV.`;
  return <a className="d-fest" href={href} aria-label="Festive deals">
    <div className="d-festtext"><span className="d-kick gold">Festive deals</span><h2 className="d-h">Celebrate on a bigger screen.</h2><p>{lead}</p><div className="d-btns start"><span className="d-btn gold">{cta}</span><span className="d-btn ghost white">View all offers</span></div></div>
    <div className="d-festimg"><img src="/img/home/festive-tv-960.webp" srcSet="/img/home/festive-tv-960.webp 960w, /img/home/festive-tv.webp 1172w" sizes="(max-width:760px) 100vw, 55vw" alt="" loading="lazy" width="1172" height="724" /></div>
  </a>;
}
