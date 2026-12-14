// Product page: gallery, feature strip, price with EMI, swatches, stock bar, delivery pill, offers, add-on box, actions,
// pincode check, share, tabs with reviews, compare table, related rows, sticky sub-nav.
import { useEffect, useRef, useState } from "react";
import { m, AnimatePresence } from "motion/react";
import { useStore } from "./store.jsx";
import { api, qs, load, save, track, whenShown } from "./api.js";
import { Photo, Stars, Buy, Heart, Row, Box, Form, Ico, Icon, Qa, BankStrip } from "./components.jsx";
import { Banner } from "./banner.jsx";
import { STORE_REVIEWS, brandLogo, DEFAULT_FEATURES, BANK_OFFERS, bankSaving, WARRANTY_QA, SPEC_GROUPS, osUrl, autoStory, aplusExtras, callouts, cutout, galleryOf, GALLERY_LABELS, life, specIcon, catSizes, catUrl, brandUrl, off, avg, starRow, etaText, emiPlans, productUrl, pic, picSet } from "./data.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const spec = (p, k) => ((p.specs || []).find(([n]) => n.toLowerCase() === k) || [])[1] || "";

// 360-degree viewer: the frames shot around the product, drag left or right (or arrow keys) to rotate. Switches on automatically
// when a product has 8 or more spin frames (set in the admin); until then the product shows its normal photo with zoom. All frames
// are preloaded so the spin is smooth, and only the current one is shown. Works with a mouse, touch and the keyboard.
function Spin({ frames, alt }) {
  const [i, setI] = useState(0), box = useRef(), drag = useRef(null);
  useEffect(() => { frames.forEach(src => { const im = new Image(); im.src = pic(src, 960); }); }, [frames]);
  const rotate = x => { const d = drag.current; if (!d || !box.current) return; const step = Math.max(6, (box.current.clientWidth || 320) / frames.length); const n = Math.round((x - d.x) / step); setI(((d.i - n) % frames.length + frames.length) % frames.length); };
  const down = e => { drag.current = { x: e.clientX, i }; try { box.current.setPointerCapture(e.pointerId); } catch {} };
  const move = e => { if (drag.current) { e.preventDefault(); rotate(e.clientX); } };
  const up = e => { drag.current = null; try { box.current.releasePointerCapture(e.pointerId); } catch {} };
  const key = e => { if (e.key === "ArrowRight") { e.preventDefault(); setI(x => (x + 1) % frames.length); } if (e.key === "ArrowLeft") { e.preventDefault(); setI(x => (x - 1 + frames.length) % frames.length); } };
  return <div className="spin360 img" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onKeyDown={key} tabIndex={0} role="img" aria-label={alt + " — 360° view, drag to rotate"} style={{ touchAction: "pan-y" }}>
    {frames.map((src, k) => <img key={src + k} src={pic(src, 960)} alt="" width="800" height="800" draggable="false" loading={k ? "lazy" : "eager"} style={{ opacity: k === i ? 1 : 0 }} />)}
    <span className="spinbadge">360°</span><span className="spinhint" aria-hidden="true">Drag to rotate</span>
  </div>;
}
const INK = { type: "spring", stiffness: 420, damping: 34 }; // the marker that slides between tabs (Motion layoutId)

export function Product() {
  const { P, byId, money, qtyOf, setQty, recent, addRecent, updateProduct, toast, openCart, me, banners } = useStore();
  const p = byId(qs.get("id"));
  const hero = p ? banners.find(b => b.slot === "product:" + p.id) : null; // the product's own animated banner, when the admin made one
  const [tab, setTab] = useState("t-desc");
  const [writing, setWriting] = useState(() => /[?&]review=1/.test(location.search)), [stars, setStars] = useState(5), [hoverStar, setHoverStar] = useState(0); // the review form (above the early return)
  const [img, setImg] = useState(p ? p.img : "");
  const [spinView, setSpinView] = useState(() => !!(p && p.spin && p.spin.length >= 8)); // the 360° viewer shows first when a product has frames
  const [pinMsg, setPinMsg] = useState("");
  const [seen] = useState(() => recent.filter(id => !p || id !== p.id));
  const [checked, setChecked] = useState(null);
  const [subOn, setSubOn] = useState(false), [spySec, setSpySec] = useState("overview");
  const zoomRef = useRef(), pinRef = useRef(), fullRef = useRef(), touch = useRef(null);

  const pinCheck = async () => {
    const v = pinRef.current.pin.value.trim();
    if (!/^\d{6}$/.test(v)) { setPinMsg(v ? "Please enter a 6-digit pincode." : ""); return; }
    save("pin", v);
    setPinMsg("Checking…");
    let place = "";
    try { const d = await api("pincode/" + v); if (d.district) place = `, ${d.district}, ${d.state}`; }
    catch (e) { if (/find/.test(e.message)) { setPinMsg(e.message); return; } } // service down: the standard promise still shows
    setPinMsg({ pin: v + place });
  };
  useEffect(() => {
    if (!p) return;
    document.title = `${p.brand} ${p.name} | Mytekkstore`;
    whenShown(() => addRecent(p.id));
    track("view_item", { id: p.id, name: p.brand + " " + p.name, price: p.price });
    if (pinRef.current.pin.value) pinCheck();
    // the sub-nav appears once the main Add to cart button has scrolled out of view, and marks the section in view
    const io = new IntersectionObserver(([e]) => setSubOn(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe($(".pdp .actions"));
    const spy = () => { const y = $("#hdr").offsetHeight + 90; let cur = "overview"; ["overview", "tabs", "compare"].forEach(id => { const x = document.getElementById(id); if (x && x.getBoundingClientRect().top <= y) cur = id; }); setSpySec(cur); };
    addEventListener("scroll", spy, { passive: true });
    return () => { io.disconnect(); removeEventListener("scroll", spy); };
  }, []);
  if (!p) return <Box title="Product not found" text="This product does not exist." href="/" cta="Back to home" />;

  const stock = p.stock <= 0 ? <span className="stock out">Out of stock</span> : p.stock <= 5 ? <span className="stock low">Only {p.stock} left</span> : <span className="stock">In stock</span>;
  // the Specifications tab, grouped (Display, Sound, ...); warranty comes from the product's own specifications
  const groups = [["General", [["Brand", p.brand], ["Model", p.name]]], ...SPEC_GROUPS.map(([g, re]) => [g, [], re])]; // grouped the way the big stores group them: General, Display, Sound, Smart, Connectivity, Warranty
  (p.specs || []).forEach(([k, v]) => (groups.find(([, , re]) => re && re.test(k)) || groups[0])[1].push([k, v]));
  if (p.os) groups[0][1].unshift(["Operating system", p.os]);

  const feats = (p.specs || []).slice(0, 6); // feature strip under the photo, from the product's own specifications
  // key specifications (25 Nov), the way Amazon's and Croma's spec summaries lead: the four figures buyers compare first (size, picture,
  // sound, warranty) and then the rows that tell TVs apart, all read from the product's own specifications, never the first six rows by position
  const ks = (() => {
    const specs = p.specs || [], get = re => (specs.find(([k]) => re.test(k)) || [])[1] || "", size = get(/^Screen size/i), inch = (/(\d+)\s*inch/i.exec(size) || [])[1];
    if (!inch) return null;
    const res = get(/^Resolution/i).split(/,\s*/), snd = get(/^Sound/i), w = snd.match(/\d+(?=\s*W\b)/g), disp = get(/^Display/i), war = get(/^Warranty/i);
    const stats = [[inch + '"', ((/\d+\s*cm/.exec(size) || [])[0] || "") + " screen"]];
    if (res[0]) stats.push([res[0].replace(/^4K Ultra HD$/, "4K UHD"), (res[1] || "Resolution").replace(/ x /, " × ")]);
    if (w) stats.push([w.join("/") + " W", snd.split(/,| \(/)[0].replace(/ \d+ W.*$/, "")]); else if (snd) stats.push([snd.split(" ")[0], snd.split(" ").slice(1).join(" ") + " sound"]); else if (disp) stats.push([disp.split(/,\s*/)[0], "Panel"]);
    if (war) stats.push([/1\s*\+\s*1/.test(war) ? "1+1 yr" : war.replace(/ years?/, " yr"), /registration/.test(war) ? "2nd year on registration" : "Brand warranty"]);
    // a TV whose specifications give no resolution row (the Mini-LED PRO, the 43" Xplore) shows its panel in that slot instead
    const panel = disp && !stats.some(x => x[1] === "Panel") && stats.length < 4; if (panel) stats.splice(1, 0, [disp.split(/,\s*/)[0].replace(/ PRO$/, ""), /QLED/.test(disp) && !/^QLED/.test(disp) ? "QLED panel" : "Panel"]);
    const rows = [panel ? "" : "Display type", "HDR", "Smart TV", "Apps", "Voice", "Memory", "Ports"].map(k => specs.find(([n]) => n === k)).filter(Boolean).slice(0, 4);
    return { stats, rows };
  })();
  const images = galleryOf(p); // the admin's photos, or the six-picture gallery built from the render (data.js galleryOf)
  const BR_LABELS = [[/-room\./, "In the living room"], [/magic-remote-guide/, "Magic Remote guide"], [/magic-remote/, "Magic Remote"], [/-tv\./, "Product picture"]]; // the brochure pictures by name
  const labelOf = src => /^img\/br\//.test(src) ? (BR_LABELS.find(([re]) => re.test(src)) || [0, "From the brochure"])[1] : /^img\/p\d/.test(src) || /_1\.webp$/.test(src) ? "Front view" : /_2\.webp$/.test(src) ? "In the living room" : /_3\.webp$/.test(src) ? "Key features" : /_4\.webp$/.test(src) ? "Specifications" : /_5\.webp$/.test(src) ? "Entertainment" : GALLERY_LABELS[images.indexOf(src)] || "Photo";
  const step = d => { const i = images.indexOf(img); setSpinView(false); setImg(images[(i + d + images.length) % images.length]); };
  const swipeStart = e => { touch.current = e.touches[0].clientX; };
  const swipeEnd = e => { const x = touch.current; touch.current = null; if (x === null) return; const dx = e.changedTouches[0].clientX - x; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); };
  const resName = (/4K/i.test(spec(p, "resolution")) ? "4K Ultra HD" : /Full HD/i.test(spec(p, "resolution")) ? "Full HD" : /HD/i.test(spec(p, "resolution")) ? "HD Ready" : "");
  const spin = p.spin && p.spin.length >= 8 ? p.spin : null; // 360° frames turn the viewer on; otherwise the normal photo + zoom
  const story = p.story && p.story.length ? p.story : autoStory(p); // A+ content: the admin's blocks, or blocks built from the specifications
  const x = aplusExtras(p);
  const aheroImg = (p.images || []).find(i => /^img\/elista\/.*_2\.webp$/.test(i)) || life("aplusHero", "img/hero0.jpg"); // the A+ opener: this model's own room shot when the owner's set has one // the detail modules under the story: at a glance, apps, ports, the right size, peace of mind
  const inch = +((/\((\d+) inch\)/.exec(p.name) || [])[1] || 0); // A+ hero headline varies by screen size so it never reads templated
  const aheroTitle = inch >= 55 ? "The big screen, done right." : inch >= 43 ? "Made for the way you watch." : "Smart entertainment, made simple.";
  // the banner line is built from this TV's own specifications: picture, sound, system, then the store's three promises
  const aheroLead = [p.brand + (spec(p, "screen size") ? " " + spec(p, "screen size") : "") + ": " + (resName || "a clear") + " picture", spec(p, "sound output") ? spec(p, "sound output") + " sound" : "", p.os ? p.os + " with your apps built in" : ""].filter(Boolean).join(", ") + ". Free delivery, cash on delivery and the brand's own warranty.";
  const save$ = p.mrp > p.price;
  const share = encodeURIComponent(location.href), shareText = encodeURIComponent(p.brand + " " + p.name + " at Mytekkstore");
  // the other sizes of this kind of product (TVs by inch, washing machines by kg, ACs by ton): same brand first, else any brand
  const { S, sizeOf, all } = catSizes(P, p.cat), mine = sizeOf(p);
  // the size buttons offer the sizes of this TV's own range only, as Elista's size chart groups them (owner, 7 Dec): a Google TV page shows the
  // Google TV sizes, a Mini-LED page its two sizes; within a range a QLED model leads to the QLED model of the other size
  const range = x => /Mini-LED/.test(x.name) ? "Mini LED" : x.os || "Non-smart", qled = x => /QLED/.test(x.name), kin = P.filter(x => x.cat === p.cat && range(x) === range(p));
  const mineAll = all.filter(s => kin.some(x => (sizeOf(x) || {}).label === s.label));
  const sizes = mineAll.length > 1 ? [...mineAll].sort((a, b) => a.n - b.n).map(s => {
    const same = kin.filter(x => (sizeOf(x) || {}).label === s.label);
    return { s, t: same.find(x => qled(x) === qled(p)) || same[0], on: !!mine && mine.label === s.label };
  }) : [];
  // add-on box: one in-stock product from each other category, same brand first, biggest discount first
  const picks = P.filter(x => x.cat !== p.cat && x.stock > 0).sort((a, b) => (b.brand === p.brand) - (a.brand === p.brand) || off(b) - off(a))
    .filter((x, i, arr) => arr.findIndex(y => y.cat === x.cat) === i).slice(0, 2);
  const ticked = checked === null ? picks.map(x => x.id) : checked;
  const pickedList = picks.filter(x => ticked.includes(x.id));
  const addAll = () => { [p, ...pickedList].forEach(x => setQty(x.id, qtyOf(x.id) + 1)); track("add_to_cart", { id: p.id, with: pickedList.map(x => x.id) }); openCart(); };
  const onTab = e => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); };
  const shareLink = async () => { try { if (navigator.share) await navigator.share({ title: document.title, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast("Link copied"); } } catch {} };
  const zoomMove = e => { const r = zoomRef.current.getBoundingClientRect(); $("img", zoomRef.current).style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%"; };
  const review = async f => { const { product } = await api(`products/${p.id}/reviews`, "POST", { rating: stars, title: f.title, text: f.text }); updateProduct(product); setTab("t-rev"); setWriting(false); toast("Thank you for your review"); };
  const askQ = async f => { const { product } = await api(`products/${p.id}/questions`, "POST", { text: f.text }); updateProduct(product); toast("Question posted"); };
  const answerQ = qid => async f => { const { product } = await api(`products/${p.id}/questions/${qid}/answers`, "POST", { text: f.text }); updateProduct(product); toast("Answer posted"); };

  return <div onClick={onTab}>
    <div className="crumbs"><a href="/">Home</a> › <a href={catUrl(p.cat)}>{p.cat}</a> › {p.brand} {p.name}</div>
    {hero && <Banner b={hero} product={p} eager className="phero" />}
    <nav className={"subnav" + (subOn ? " on" : "")} aria-label="Product sections"><div><b>{p.brand} {p.name}</b>
      <div className="stabs">{[["#overview", "Overview", "overview", "t-specs0"], ["#tabs", "Specs", "tabs", "t-specs"], ["#compare", "Compare", "compare"], ["#tabs", "Reviews", "tabs2", "t-rev"]].map(([h, t, key, dt], i) =>
        <a href={h} className={key === spySec ? "on" : undefined} data-tab={dt && dt !== "t-specs0" ? dt : undefined} key={i}>{t}{key === spySec && <m.i className="ink" layoutId="stab-ink" transition={INK} />}</a>)}</div>
      <span className="sprice">{money(p.price)}</span><Buy p={p} />{p.stock > 0 && <button className="btn ghost sbuy" data-buy={p.id}>Buy now</button>}<Heart p={p} /></div></nav>
    <div className="pdp" id="overview">
      <div className="gallery">{spin && spinView
          ? <Spin frames={spin} alt={p.brand + " " + p.name} />
          : <div className="img zoom" ref={zoomRef} onMouseMove={zoomMove} onTouchStart={swipeStart} onTouchEnd={swipeEnd}><AnimatePresence initial={false} mode="popLayout"><m.img key={img} src={pic(img)} srcSet={picSet(img)} sizes="(max-width:860px) 100vw, 50vw" alt={p.brand + " " + p.name + " — " + labelOf(img)} width="800" height="800" fetchPriority="high" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: .3 }} /></AnimatePresence>{save$ && <span className="badge">{off(p)}% OFF</span>}<button type="button" className="fsbtn" aria-label="View full screen" onClick={() => fullRef.current.showModal()}><Icon k="expand" /></button></div>}
        {images.length > 1 && <div className="gdots" aria-hidden="true">{images.map(s => <i className={!spinView && s === img ? "on" : undefined} key={s}></i>)}</div>}
        <button type="button" className="gcap" onClick={() => fullRef.current.showModal()}>Click to see full view</button>
        <dialog className="full" ref={fullRef} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-label={p.brand + " " + p.name + " photos"}><button type="button" className="x" onClick={() => fullRef.current.close()} aria-label="Close">×</button><img src={pic(img)} alt={labelOf(img)} /><div className="fnav"><button type="button" onClick={() => step(-1)} aria-label="Previous photo">‹</button><span>{labelOf(img)} · {images.indexOf(img) + 1} / {images.length}</span><button type="button" onClick={() => step(1)} aria-label="Next photo">›</button></div></dialog>
        {(spin || images.length > 1) && <div className="thumbs">{spin && <button className={"thumb spin" + (spinView ? " on" : "")} aria-label="360 degree view" onClick={() => setSpinView(true)}><img src={pic(spin[0], 480)} alt="" loading="lazy" width="800" height="800" /><span>360°</span></button>}{images.map((src, i) => <button className={"thumb" + (!spinView && src === img ? " on" : "")} data-img={src} aria-label={labelOf(src)} title={GALLERY_LABELS[i] || undefined} onClick={() => { setSpinView(false); setImg(src); }} onMouseEnter={() => { setSpinView(false); setImg(src); }} key={src}><img src={pic(src, 480)} alt="" loading="lazy" width="800" height="800" /></button>)}</div>}
        <p className="muted hint">{spin && spinView ? "Drag the product to rotate it" : "Move the pointer over the photo to zoom in, tap to view full screen"}</p></div>
      <div className="pinfo">
        <a className={"pbrand" + (brandLogo(p.brand) ? " logo" : "")} href={brandUrl(p.brand)} aria-label={"All " + p.brand + " televisions"}>{brandLogo(p.brand) ? <img src={brandLogo(p.brand)} alt={p.brand} width="297" height="109" /> : p.brand}</a>{p.os ? <a className="ostag" href={osUrl(p.os)}>{p.os}</a> : <span className="ostag plain">Non-smart TV</span>}
        <h1>{p.brand} {p.name}</h1>
        {(p.reviews || []).length > 0 && <p className="rating"><Stars p={p} /> <a className="alink" href="#t-rev" data-tab="t-rev" style={{ fontSize: 13 }}>See reviews</a></p>}
        <div className="price"><b>{money(p.price)}</b>{save$ && <><s>{money(p.mrp)}</s><span className="badge">{off(p)}% OFF</span></>}</div>
        <p className="muted" style={{ fontSize: 13 }}>Inclusive of all taxes{save$ ? ` · You save ${money(p.mrp - p.price)}` : ""}</p>
        {p.low30 && <p className="plow"><b>Lowest price</b>{" "}in the last 30 days</p>}
        {p.emi && <><p className="emiline">From <b>{money(Math.ceil(p.price / 9))}/month</b> with No Cost EMI over 9 months · <a className="alink" href="/offers">See offers</a></p>
          <details className="emiplans"><summary>View EMI plans</summary><table className="specs"><tbody>{emiPlans(p.price).map(([n, m]) => <tr key={n}><th>{n} months</th><td><b>{money(m)}</b>/month · {money(0)} interest · {money(p.price)} in total</td></tr>)}</tbody></table>
            <p className="muted">On participating bank credit cards, subject to the bank's terms. <a className="alink" href="/offers">See all offers</a></p></details></>}
        {/* offers, as Amazon's and Croma's product pages show them: one card per offer with what it saves on this TV, side by side (owner, 7 Dec) */}
        <div className="poff"><div className="poff-h"><b>Offers on this TV</b><a href="/offers">See all offers</a></div>
          <div className="poff-row">{[...BANK_OFFERS].sort((a, b) => /EMI/.test(a[0]) - /EMI/.test(b[0])).filter(o => !/EMI/.test(o[0]) || p.emi).map(o => {
            const [bank, big, terms, c] = o, emi = /EMI/.test(bank), sv = bankSaving(o, p.price), inr = n => "₹" + Math.round(n).toLocaleString("en-IN"), plans = emiPlans(p.price);
            return <a className="poff-c" href="/offers#bank-terms" style={{ "--bc": emi ? "#1F4FA8" : c }} key={bank}>
              <small>{emi ? "No Cost EMI" : "Bank offer"}</small>
              <b>{emi ? <>{inr(plans[plans.length - 1][1])}/month for {plans[plans.length - 1][0]} months</> : sv.ok ? <>Save {inr(sv.v)} with {bank}</> : <>{big} with {bank}</>}</b>
              <span>{emi ? "0% interest. " + terms : sv.ok ? terms : "On orders above " + inr(sv.min) + "."}</span></a>; })}</div></div>
        <p style={{ marginTop: 12 }}>{stock} <span className="muted" style={{ fontSize: 13 }}>· Sold by Mytekkstore</span></p>
        {p.stock > 0 && p.stock <= 10 && <div className="stockbar"><span>Hurry, only {p.stock} left in stock</span><i><b style={{ width: p.stock * 10 + "%" }}></b></i></div>}
        {sizes.length > 0 && <div className="sizes"><span>{S.by}</span>{sizes.map(({ s, t, on }) => <a className={"chip sw" + (on ? " on" : "")} href={productUrl(t)} aria-current={on ? "page" : undefined} key={s.label}><b>{s.label.replace(/ TVs$/, "")}</b><small>{money(t.price)}</small></a>)}</div>}
        {ks ? <div className="kspec"><div className="ks-head"><b>Key specifications</b><a className="alink" href="#tabs" data-tab="t-specs">All specifications →</a></div>
          <div className="ks-stats">{ks.stats.map(([big, small]) => <div className="ks-stat" key={small}><b className={big.length > 6 ? "long" : undefined}>{big}</b><small>{small}</small></div>)}</div>
          <div className="ks-rows">{ks.rows.map(([k, v]) => <div className="ks-row" key={k}><Ico shapes={specIcon(k)} /><small>{k}</small><b>{v}</b></div>)}</div></div>
        : feats.length > 0 && <div className="fstrip"><b className="fhead">Key specifications</b>{feats.map(([k, v]) => <div className="ft" key={k}><Ico shapes={specIcon(k)} /><span><small>{k}</small><b>{v}</b></span></div>)}<a className="alink" href="#tabs" data-tab="t-specs">All specifications →</a></div>}
        <div className="pill"><i></i><b>Free delivery</b><span>usually by {etaText()} · cash on delivery available</span></div>
        <form className="pin" id="pincheck" noValidate ref={pinRef} onSubmit={e => { e.preventDefault(); pinCheck(); }}><label>Deliver to <input name="pin" inputMode="numeric" maxLength="6" placeholder="Enter pincode" defaultValue={(me && me.pin) || load("pin", "")} aria-label="Pincode" /></label><button className="btn ghost">Check</button>
          <p id="pinmsg" className="muted" role="status">{typeof pinMsg === "string" ? pinMsg : <><b>Delivery available</b> to {pinMsg.pin} · usually by {etaText()} · cash on delivery available</>}</p></form>
        {picks.length > 0 && <div className="bundle"><b>Complete your home</b><p className="muted small">Pair it with these and add everything in one go.</p>
          <label className="brow main"><input type="checkbox" checked disabled readOnly /><img src={pic(p.img, 480)} alt="" width="800" height="800" /><span><small>This product</small>{p.name}</span><b>{money(p.price)}</b></label>
          {picks.map(x => <label className="brow" key={x.id}><input type="checkbox" name="pick" value={x.id} checked={ticked.includes(x.id)} onChange={e => setChecked(e.target.checked ? [...ticked, x.id] : ticked.filter(i => i !== x.id))} /><img src={pic(x.img, 480)} alt="" width="800" height="800" /><span><small>{x.brand} · {x.cat}</small><a href={productUrl(x)}>{x.name}</a></span><b>{money(x.price)}</b></label>)}
          <div className="btot"><span>Total for <i>{pickedList.length + 1}</i> items</span><b>{money(p.price + pickedList.reduce((t, x) => t + x.price, 0))}</b><button className="btn" id="addAll" type="button" onClick={addAll}>Add all to cart</button></div></div>}
        <div className="actions"><b className="aprice">{money(p.price)}</b><Buy p={p} />{p.stock > 0 && <button className="btn ghost" data-buy={p.id}>Buy now</button>}<Heart p={p} /></div>
        <div className="perks"><span><Icon k="truck" /> Free delivery</span><span><Icon k="shield" /> Brand warranty</span><span><Icon k="undo" /> Easy returns</span><span><Icon k="check" /> Genuine product</span></div>
        <details className="qbox"><summary><Icon k="shield" /> Warranty, returns and replacement</summary><div>{WARRANTY_QA.slice(0, 3).map(([q, a]) => <p key={q}><b>{q}</b><br />{a}</p>)}<a className="alink" href="#warranty">All warranty and return questions →</a></div></details>
        <div className="sharerow"><span>Share</span>
          <a className="shbtn wa" href={`https://wa.me/?text=${shareText}%20${share}`} target="_blank" rel="noopener" aria-label="Share on WhatsApp" title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 1.8a8.2 8.2 0 1 1-4.2 15.3l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 0 1 12 3.8zm-3 4.4c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.2 5 4.4 2.5 1 3 .8 3.6.7.5-.1 1.7-.7 2-1.4.2-.7.2-1.2.1-1.4-.1-.2-.3-.2-.6-.4l-2.1-1c-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.4.1-.2 0-.4 0-.5L10.5 9c-.3-.7-.6-.6-.8-.6h-.7z"/></svg></a>
          <a className="shbtn fb" href={`https://www.facebook.com/sharer/sharer.php?u=${share}`} target="_blank" rel="noopener" aria-label="Share on Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.6-1.6h1.7V4.4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.3H7.4V14h2.8v8h3.3z"/></svg></a>
          <a className="shbtn mail" href={`mailto:?subject=${shareText}&body=${shareText}%20${share}`} aria-label="Share by email" title="Email"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg></a>
          <a className="shbtn x" href={`https://twitter.com/intent/tweet?url=${share}&text=${shareText}`} target="_blank" rel="noopener" aria-label="Share on X" title="X"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.5 3h3l-6.6 7.6L21.7 21h-6.1l-4.8-6.2L5.3 21h-3l7.1-8.1L2 3h6.2l4.3 5.7L17.5 3zm-1.1 16.2h1.7L7.1 4.7H5.3l11.1 14.5z"/></svg></a>
          <button className="shbtn copy" id="share" type="button" onClick={shareLink} aria-label="Copy link" title="Copy link"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/></svg></button></div>
      </div>
    </div>
    {(p.aplus || []).length > 0 ? <section className="aplus strips" id="aplus"> {/* the owner's A+ strips (27 Oct), stacked the way Amazon and Croma stack A+ banners; the drawn story below stays for a product without them */}
      {me && me.admin && <p className="adminlink"><a href={"/admin?edit=" + p.id}>Edit this product in the admin (photos, A+ creatives, specifications) →</a></p>}
      <div className="ahead-brand">{brandLogo(p.brand) && <img src={brandLogo(p.brand)} alt="" width="297" height="109" />}<div><span className="kicker">From the brand</span><h2>{p.brand} on the {spec(p, "screen size") || ""} {p.name.replace(/^\d+ cm \(\d+ inch\) /, "")}</h2></div></div>
      <div className="astrips">{p.aplus.map((src, i) => <img src={pic(src)} srcSet={picSet(src)} sizes="(max-width:1500px) 100vw, 1464px" alt={p.brand + " " + p.name + ": product story " + (i + 1) + " of " + p.aplus.length} loading="lazy" width="1464" height="600" key={src} />)}</div>
    </section> : story.length > 0 && <section className="aplus" id="aplus">
      {me && me.admin && <p className="adminlink"><a href={"/admin?edit=" + p.id}>Edit this product in the admin (photos, A+ creatives, specifications) →</a></p>}
      <div className="ahero"><img src={pic(aheroImg, 960)} srcSet={picSet(aheroImg)} sizes="(max-width:1240px) 100vw, 1240px" alt="" loading="lazy" /><div className="atext"><span className="kicker">{p.brand}{spec(p, "screen size") ? " · " + spec(p, "screen size") : ""}</span><h2>{aheroTitle}</h2><p>{aheroLead}</p>
        <div className="astats">{callouts(p).map(([big, small]) => <div key={big + small}><b>{big}</b><small>{small}</small></div>)}</div></div></div>
      <div className="showcase">{cutout(p.img) ? <img className="cut" src={cutout(p.img)} alt="" loading="lazy" /> : <img className="tilep" src={pic(p.img)} srcSet={picSet(p.img)} sizes="(max-width:860px) 80vw, 40vw" alt="" loading="lazy" width="800" height="800" />}
        <div><span className="kicker">{story[0].kicker}</span><h2>{story[0].title}.</h2><p>{story[0].text}</p>{p.features && p.features.length > 0 && <ul className="afeat" aria-label="Highlights from the brand's brochure">{p.features.map(f => <li key={f}>{f}</li>)}</ul>}</div></div>
      {story.slice(1).map((b, i) => <div className={"ablock" + (i % 2 ? " flip" : "") + (i === 1 ? " dark" : "")} key={i}>{b.img && (cutout(b.img) ? <img className="cut" src={cutout(b.img)} alt="" loading="lazy" /> : <img src={pic(b.img, 960)} srcSet={picSet(b.img)} sizes="(max-width:860px) 100vw, 50vw" alt="" loading="lazy" />)}<div>{b.kicker && <span className="kicker">{b.kicker}</span>}<h3>{b.title}</h3><p>{b.text}</p>{b.kicker === "Smart" && x.apps.length > 0 && <div className="aapps">{x.apps.map(a => <span key={a}>{a}</span>)}</div>}</div></div>)}
      {x.ports.length > 0 && <div className="ablock aports dark flip"><div className="portbay" aria-hidden="true">{x.ports.map(([k, n]) => <div key={k}><span className="pname">{k}</span>{Array.from({ length: n }, (_, i) => <i key={i} className={"port " + k.toLowerCase()}></i>)}</div>)}</div><div><span className="kicker">Connectivity</span><h3>Plug in everything.</h3><p>{x.portsText} at the back: a set-top box, a game console or a laptop on HDMI, and a pen drive or hard disk on USB for your own films and photos.</p></div></div>}
      {x.room && <div className="ablock aroom"><div className="roomfig" aria-hidden="true"><i className="tvline"><b>{x.room.inch + "\""}</b></i><span className="dist">{x.room.dist}</span><i className="sofa"></i></div><div><span className="kicker">The right size</span><h3>Made for {x.room.note}.</h3><p>Sit about {x.room.dist} from a {x.room.inch} inch screen: close enough to see the detail, far enough that the picture stays smooth. When in doubt, go one size up.</p></div></div>}
      <div className="ablock acare">{p.brand === "Elista" && <figure className="afactory"><img src="/img/br/factory.webp" alt="" loading="lazy" width="860" height="245" /><figcaption>Made at Elista's Smart TV plant, Kopparthy, Andhra Pradesh</figcaption></figure>}<div><span className="kicker">Peace of mind</span><h3>Covered, delivered, returnable.</h3><p>Every order comes with the store's promises and the brand's warranty.</p></div><ul>{x.care.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul></div>
    </section>}
    <section id="tabs">
      <div className="tabbar">{[["t-desc", "Description"], ["t-specs", "Specifications"], ["t-del", "Delivery and returns"], ["t-rev", "Reviews (" + (p.reviews || []).length + ")"]].map(([id, label]) => <button className={tab === id ? "on" : undefined} data-tab={id} key={id}>{label}{tab === id && <m.i className="ink" layoutId="tab-ink" transition={INK} />}</button>)}</div>
      <div className="tabpane" id="t-desc" hidden={tab !== "t-desc"}><p>{p.desc || p.brand + " " + p.name}</p><ul>{DEFAULT_FEATURES.map(f => <li key={f}>{f}</li>)}</ul></div>
      <div className="tabpane" id="t-specs" hidden={tab !== "t-specs"}><div className="specgrid">{groups.filter(([, rows]) => rows.length).map(([g, rows]) => <section className="specgroup" key={g}><h3>{g}</h3><dl>{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>)}</div></div>
      {/* reviews the way Amazon and Flipkart lay them out: the summary with its bars and the call to review on the left, the reviews on the right */}
      <div className="tabpane" id="t-rev" hidden={tab !== "t-rev"}>{(() => {
        const list = [...(p.reviews || [])].reverse(), n = list.length, mean = n ? avg(p) : 0, mine = me && list.find(r => r.name === me.name);
        const Stars5 = ({ v, cls = "" }) => <span className={"rv-stars " + cls} role="img" aria-label={v.toFixed(1) + " out of 5 stars"}>{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ "--f": Math.round(Math.max(0, Math.min(1, v - i)) * 100) + "%" }}>★</i>)}</span>; // each star filled on its own, so 4.0 shows exactly four
        const words = ["", "Poor", "Fair", "Good", "Very good", "Excellent"], shown = hoverStar || stars;
        return <div className="rv">
          <aside className="rv-sum"><h3>Customer reviews</h3>
            {n ? <><div className="rv-avg"><b>{mean.toFixed(1)}</b><div><Stars5 v={mean} /><small>Based on {n} rating{n === 1 ? "" : "s"}</small></div></div>
              <div className="rv-bars">{[5, 4, 3, 2, 1].map(k => { const c = list.filter(r => r.rating === k).length, pct = Math.round(c / n * 100); return <div key={k}><span>{k} star</span><i><b style={{ width: pct + "%" }}></b></i><small>{pct}%</small></div>; })}</div></>
              : <p className="rv-none">No ratings yet</p>}
            <div className="rv-cta"><b>Review this TV</b><p>Tell other buyers about the picture, the sound and the smart features.</p>
              {me && ((me.reviewable || []).includes(p.id) || me.admin) ? <button type="button" className="rv-btn" onClick={() => setWriting(w => !w)} aria-expanded={writing}>{mine ? "Edit your review" : "Write a review"}</button> : me ? <p className="rv-only">Reviews come from customers who bought this TV. Once your order is delivered, you can rate it here or from your order page.</p> : <a className="rv-btn" href={"/account?next=" + encodeURIComponent(productUrl(p) + "#t-rev")}>Sign in to write a review</a>}</div></aside>
          <div className="rv-list">
            {STORE_REVIEWS[p.id] && (sr => <article className="rv-store" aria-label="Review by the Mytekkstore team">
              <div className="rv-store-h"><span className="rv-store-badge">Mytekkstore review</span><small>Written by the Mytekkstore team, not a customer. Not counted in the rating.</small></div>
              <h3>{sr.title}</h3>
              <div className="rv-store-cols"><div><b>What we like</b><ul>{sr.good.map(x => <li key={x}>{x}</li>)}</ul></div><div><b>Good to know</b><ul>{sr.note.map(x => <li key={x}>{x}</li>)}</ul></div></div>
              <p className="rv-store-v"><b>Our verdict:</b> {sr.verdict}</p>
            </article>)(STORE_REVIEWS[p.id])}
            {writing && me && <Form className="rv-form" id="rform" onSubmit={review} after={busy => <div className="rv-acts"><button className="rv-btn solid" disabled={busy}>{busy ? "Posting…" : "Post review"}</button><button type="button" className="rv-btn" onClick={() => setWriting(false)}>Cancel</button></div>}>
              <h3>{mine ? "Edit your review" : "Write a review"}</h3>
              <div className="rv-pick" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHoverStar(0)}>{[1, 2, 3, 4, 5].map(k => <button type="button" role="radio" aria-checked={stars === k} aria-label={k + " star" + (k > 1 ? "s" : "") + ", " + words[k]} className={k <= shown ? "on" : ""} onMouseEnter={() => setHoverStar(k)} onClick={() => setStars(k)} key={k}>★</button>)}<span>{words[shown]}</span></div>
              <label className="rv-f">Headline <small>(optional)</small><input name="title" maxLength="80" placeholder="Sum it up in a few words" defaultValue={mine ? mine.title || "" : ""} /></label>
              <label className="rv-f">Your review<textarea name="text" rows="4" required maxLength="500" placeholder="How are the picture, the sound and the smart features? Anything you did not like?" defaultValue={mine ? mine.text : ""}></textarea></label>
            </Form>}
            {n ? list.map((r, i) => <article className="rv-item" key={i}>
              <div className="rv-who"><span className="rv-av" aria-hidden="true">{(r.name || "?").trim().charAt(0).toUpperCase()}</span><b>{r.name}</b>{r.verified && <em>✓ Verified purchase</em>}</div>
              <div className="rv-head"><Stars5 v={r.rating} cls="sm" />{r.title && <b>{r.title}</b>}</div>
              <small className="rv-date">Reviewed on {new Date(r.at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</small>
              <p>{r.text}</p></article>)
              : !writing && <div className="rv-empty"><span aria-hidden="true">★</span><b>No reviews yet</b><p>Be the first to share how this TV looks and sounds in your home.</p></div>}
          </div>
        </div>; })()}
      </div>
      <div className="tabpane" id="t-del" hidden={tab !== "t-del"}><ul><li>Free delivery on this product, usually by {etaText()} when you order today.</li><li>Check delivery to your area with the pincode box above.</li><li>Pay by cash on delivery.</li><li>See <a className="alink" href="/shipping">Shipping</a> and <a className="alink" href="/returns">Returns</a> for the full policy.</li></ul></div>
    </section>
    <Compare p={p} />
    {(() => { const res = spec(p, "resolution"), snd = spec(p, "sound output"), smart = spec(p, "smart tv"), share = spec(p, "screen share") || spec(p, "screen mirroring"), war = spec(p, "warranty"), plans = emiPlans(p.price);
      const cast = /chromecast/i.test(smart) ? "Yes. Chromecast is built in: cast videos from YouTube, Netflix and other apps on your phone straight to the TV."
        : share ? "Chromecast is not built in, but you can share your phone's screen: " + share.replace(/\.$/, "") + "." : !p.os ? "No. This is not a smart TV. To cast, connect a streaming stick (such as Chromecast or Fire TV) to its HDMI port." : "Chromecast is not built in on this model.";
      const list = [["What is the resolution of this TV?", res ? res.replace(/ x /, " × ") + (/4K/.test(res) ? ": four times the detail of Full HD, sharp even close up on a big screen." : /Full HD/.test(res) ? ": crisp everyday viewing for small and medium rooms." : ": good for smaller screens watched from a little distance.") : "The resolution is listed under Specifications."],
        ["Is No Cost EMI available?", p.emi ? "Yes. " + plans.map(([n, m]) => n + " months at " + money(m) + "/month").join(" or ") + ", with no extra interest, on HDFC, ICICI, SBI, Axis and Kotak credit cards. Choose it at checkout." : "No Cost EMI is not offered on this model. You can pay by cash on delivery, or by UPI, card or net banking once online payment is open."],
        ["What warranty does it have?", war ? war.replace(/^1 \+ 1 year, second year on registration$/, "1 + 1 year: one year from the brand, and a second year when you register the TV with Elista after delivery") + "." : "The brand's warranty; see the Warranty policy."],
        ["How is the sound?", snd ? snd.replace(/\.$/, "") + "." + (/48 W|soundbar/i.test(snd) ? " Loud enough for most living rooms without an extra speaker." : "") : "Built-in speakers. The output is not listed for this model; ask us and we will confirm it."],
        ["Does it support Chromecast?", cast]];
      return <Qa id="tv-qa" title="Questions about this TV" lead="Short answers, from this TV's own specifications." list={list} />; })()}
    <Qa id="warranty" title="Warranty and returns" lead="How a claim works, and what happens if something is wrong with your TV." list={WARRANTY_QA} />
    <section className="qna" id="qna"><h2>Questions and answers</h2><p className="lead">Ask about this TV, or help another shopper with what you know.</p>
      {me ? <Form className="form qform" onSubmit={askQ} after={busy => <button className="btn" disabled={busy}>Ask question</button>}><label>Your question<input name="text" required maxLength="300" placeholder="e.g. Does it support Netflix in 4K?" /></label></Form>
        : <p style={{ marginTop: 12 }}><a className="alink" href={"/account?next=" + encodeURIComponent(productUrl(p))}>Sign in</a> to ask a question.</p>}
      {(p.questions || []).length > 0 ? <div className="qnalist">{p.questions.map(q => <div className="qitem" key={q.id}>
        <p className="qq"><b>Q</b><span>{q.text} <small className="muted">— {q.name}</small></span></p>
        {q.answers.map((a, i) => <p className="qa" key={i}><b>A</b><span>{a.text} <small className="muted">— {a.name}</small></span></p>)}
        {me && <Form className="form qansf" onSubmit={answerQ(q.id)} after={busy => <button className="link" disabled={busy}>Post answer</button>}><input name="text" required maxLength="300" placeholder="Answer this question" aria-label="Your answer" /></Form>}
      </div>)}</div> : <p className="muted" style={{ marginTop: 10 }}>No questions yet. Be the first to ask.</p>}
    </section>
    <Row title={"More in " + p.cat} href={catUrl(p.cat)} list={P.filter(x => x.cat === p.cat && x.id !== p.id)} />
    <Row title="Recently viewed" href="" list={seen.map(byId).filter(Boolean)} />
  </div>;
}

// side-by-side comparison of a product with up to three others of its kind: same brand first, then the closest prices.
// Rows come from the products' own specifications; a row whose values differ is marked, and the cheapest column gets a chip.
function Compare({ p }) {
  const { P, money } = useStore();
  const others = P.filter(x => x.cat === p.cat && x.id !== p.id)
    .sort((a, b) => (b.brand === p.brand) - (a.brand === p.brand) || Math.abs(a.price - p.price) - Math.abs(b.price - p.price)).slice(0, 3);
  if (!others.length) return null;
  const cols = [p, ...others], cheapest = Math.min(...cols.map(x => x.price));
  const keys = [...new Set(cols.flatMap(x => (x.specs || []).map(([k]) => k)))];
  const specOf = (x, k) => ((x.specs || []).find(([n]) => n === k) || [])[1] || "";
  // a missing value says what it means: a smart feature on a non-smart set is "Not a smart TV"; anything else the brand's sheet does not state is "Not listed"
  const SMART = /^(Smart TV|Voice|Wi-Fi|Apps|Memory|Bluetooth|Screen mirroring|Remote|Processor|Screen share)$/;
  const missing = (x, k) => SMART.test(k) && !x.os ? <span className="na">Not a smart TV</span> : <span className="na">Not listed</span>;
  const line = (label, f, cls) => <tr className={cls || undefined} key={label}><th>{label}</th>{cols.map((x, i) => <td className={i ? undefined : "me"} key={x.id}>{f(x)}</td>)}</tr>;
  return <section className="cmp" id="compare"><h2>Compare with similar {p.cat.toLowerCase()}</h2>
    <p className="muted small">Rows marked with a dot are where these models differ.</p>
    <div className="scroll"><table className="ctable">
      <thead><tr><th></th>{cols.map((x, i) => <th className={i ? undefined : "me"} key={x.id}><a href={productUrl(x)}><span className="cimg"><Photo p={x} sizes="120px" /></span><small>{x.brand}</small><b>{x.name}</b></a>{!i && <span className="stock">This product</span>}</th>)}</tr></thead>
      <tbody>
        {line("Price", x => <><b className="cprice">{money(x.price)}</b>{x.mrp > x.price && <><s>{money(x.mrp)}</s><span className="badge">{off(x)}% OFF</span></>}{x.price === cheapest && <><br /><span className="stock">Lowest price</span></>}</>)}
        {line("Rating", x => <Stars p={x} /> && (x.reviews && x.reviews.length ? <Stars p={x} /> : <span className="muted">No reviews yet</span>))}
        {cols.some(x => x.os) && line("Operating system", x => x.os || <span className="na">Non-smart</span>, new Set(cols.map(x => x.os || "")).size > 1 ? "diff" : "")}
        {keys.map(k => line(k, x => specOf(x, k) || missing(x, k), new Set(cols.map(x => specOf(x, k))).size > 1 ? "diff" : ""))}
        {line("No Cost EMI", x => x.emi ? <><Icon k="check" /> Available</> : <span className="na">Not on this model</span>)}
        {line("", x => <Buy p={x} />)}
      </tbody></table></div></section>;
}
