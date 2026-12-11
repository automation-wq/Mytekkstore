// Self-check for the store server. Run: node test.js   (uses a temporary data folder, never the real one)
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), http = require("http");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "elista-test-"));
const server = require("./server.js");

server.listen(0, "127.0.0.1", async () => {
  const base = "http://127.0.0.1:" + server.address().port;
  const call = async (p, method = "GET", body, cookie, headers) => {
    const r = await fetch(base + p, { method, headers: headers || { ...(method !== "GET" && { "Content-Type": "application/json" }), ...(cookie && { cookie }) }, body: method !== "GET" ? JSON.stringify(body || {}) : undefined });
    return { status: r.status, cookie: (r.headers.get("set-cookie") || "").split(";")[0], data: await r.json().catch(() => null) };
  };
  const addr = { name: "Test User", phone: "9999999999", address: "1 Test Street", pin: "110001" };
  try {
    let r = await call("/api/products");
    assert.equal(r.data.products.length, 22, "televisions only: the brochure's models, the Xplore sizes and the two Cloud TV QLED sets, less the two 50 inch models Elista's size chart leaves out");
    assert.ok(r.data.products.every(p => p.cat === "Televisions" && (p.os || !p.specs.some(([k]) => /smart/i.test(k)))), "every smart TV carries its operating system (a sheet without a Smart TV row is a non-smart set)");
    assert.equal(r.data.products[0].emi, true); // sample products carry the No Cost EMI tag

    // orders need a signed-in customer
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 26, qty: 2 }] })).status, 401);
    const buyer = (await call("/api/register", "POST", { name: "Buyer One", email: "buyer@example.com", password: "longenough1" })).cookie;
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 26, qty: 2 }] }, buyer)).status, 403, "an order needs a verified mobile number");
    { const s = await call("/api/otp/send", "POST", { to: "9000000001" }, buyer); const v = await call("/api/otp/verify", "POST", { to: "9000000001", code: s.data.demoCode }, buyer); assert.equal(v.status, 200); assert.equal(v.data.linked, true, "a signed-in account claims the number it verifies"); assert.equal(v.data.user.email, "buyer@example.com"); assert.equal(v.data.user.phone, "+919000000001"); assert.equal(s.data.newUser, true); }
    // without gateway keys, a request that came through a proxy (the live site) cannot get an order marked paid online; only the local test window can
    r = await call("/api/orders", "POST", { ...addr, pay: "online", items: [{ id: 3, qty: 1 }] }, buyer, { "Content-Type": "application/json", cookie: buyer, "x-forwarded-for": "203.0.113.9" });
    assert.equal(r.status, 400, "the live site refuses an online order while the gateway is not connected"); assert.match(r.data.error, /cash on delivery/);
    assert.equal((await call("/api/config", "GET", null, null, { "x-forwarded-for": "203.0.113.9" })).data.payDemo, false, "and the live checkout shows the online methods as coming soon");
    // order: total comes from server prices, stock goes down, a demo message is recorded
    r = await call("/api/orders", "POST", { ...addr, pay: "online", items: [{ id: 26, qty: 2, price: 1 }, { id: 3, qty: 1 }] }, buyer);
    assert.equal(r.status, 200);
    const orderId = r.data.id;
    r = await call("/api/orders/" + orderId, "GET", null, buyer);
    assert.equal(r.data.order.total, 69990 * 2 + 48990); // both models sit at their MRP (27 Oct: the demo discounts went)
    assert.equal(r.data.order.userId, undefined);
    assert.equal(r.data.order.pay, "Paid online (demo payment)");
    r = await call("/api/products");
    assert.equal(r.data.products.find(p => p.id === 26).stock, 8);

    // bad orders are refused
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 9, qty: 1 }] }, buyer)).status, 400); // a product in a hidden category cannot be ordered
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [] }, buyer)).status, 400);
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [null] }, buyer)).status, 400);
    assert.equal((await call("/api/orders", "POST", { ...addr, phone: "abc", items: [{ id: 1, qty: 1 }] }, buyer)).status, 400);
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 1, qty: -1 }] }, buyer)).status, 400);
    assert.equal((await call("/api/orders/MT0000000000", "GET", null, buyer)).status, 404);
    assert.equal((await call("/api/orders/" + orderId)).status, 401); // orders are private to the customer who placed them

    // accounts
    r = await call("/api/register", "POST", { name: "Asha", email: "Asha@Example.com", password: "longenough1" });
    assert.equal(r.status, 200);
    const user = r.cookie;
    assert.match(user, /^sid=/);
    { const s = await call("/api/otp/send", "POST", { to: "9000000002" }, user); assert.equal((await call("/api/otp/verify", "POST", { to: "9000000002", code: s.data.demoCode }, user)).data.linked, true); }
    assert.equal((await call("/api/orders/" + orderId, "GET", null, user)).status, 404); // another customer cannot see it
    assert.equal((await call("/api/register", "POST", { name: "A", email: "asha@example.com", password: "longenough1" })).status, 409);
    assert.equal((await call("/api/register", "POST", { name: "A", email: "b@example.com", password: "short" })).status, 400);
    assert.equal((await call("/api/login", "POST", { email: "asha@example.com", password: "wrong-password" })).status, 401);
    assert.equal((await call("/api/login", "POST", { email: "asha@example.com", password: "longenough1" })).status, 200);
    assert.equal((await call("/api/me", "GET", null, user)).data.user.email, "asha@example.com");
    assert.equal((await call("/api/me")).data.user, null);
    assert.equal((await call("/api/orders")).status, 401);
    await call("/api/orders", "POST", { ...addr, items: [{ id: 1, qty: 1 }] }, user);
    r = await call("/api/orders", "GET", null, user);
    assert.equal(r.data.orders.length, 1);
    assert.equal((await call("/api/me", "GET", null, user)).data.user.pin, "110001"); // address saved to profile
    // profile edit: name, phone and address can be changed; a blank name is refused; sign-in required
    r = await call("/api/me", "PATCH", { name: "Asha Rao", phone: "9999999999", address: "2 New Street", pin: "400001" }, user);
    assert.equal(r.status, 200); assert.equal(r.data.user.name, "Asha Rao"); assert.equal(r.data.user.pin, "400001"); assert.equal(r.data.user.phone, "+919999999999");
    assert.equal((await call("/api/me", "PATCH", { name: "" }, user)).status, 400);
    assert.equal((await call("/api/me/password", "POST", { password: "short" }, user)).status, 400, "a new password needs 8 characters");
    assert.equal((await call("/api/me/password", "POST", { password: "brand-new-pass-1" }, user)).status, 200, "the signed-in customer sets a new password");
    assert.equal((await call("/api/login", "POST", { email: "asha@example.com", password: "brand-new-pass-1" })).status, 200, "the new password signs in");
    assert.equal((await call("/api/me/password", "POST", { password: "nobody-signed-in" })).status, 401, "not without a session");
    assert.equal((await call("/api/me", "PATCH", { name: "X" })).status, 401);
    assert.equal((await call("/api/me", "PATCH", { name: "Asha", phone: "9999999999", address: "1 Test Street", pin: "110001" }, user)).status, 200); // back as it was
    assert.equal((await call("/api/me", "GET", null, user)).data.user.phoneVerified, false, "a changed number has to be verified again");
    { const s = await call("/api/otp/send", "POST", { to: "9999999999" }, user); assert.equal((await call("/api/otp/verify", "POST", { to: "9999999999", code: s.data.demoCode }, user)).data.linked, true, "and the same account claims it on verification"); }

    // admin
    assert.equal((await call("/api/admin/orders", "GET", null, user)).status, 403);
    assert.equal((await call("/api/admin/orders")).status, 401);
    const pw = /Password: (\S+)/.exec(fs.readFileSync(path.join(process.env.DATA_DIR, "ADMIN_LOGIN.txt"), "utf8"))[1];
    const admin = (await call("/api/login", "POST", { email: "admin@mytekkstore.local", password: pw })).cookie;
    assert.equal((await call("/api/admin/orders", "GET", null, admin)).data.orders.length, 2);
    assert.ok((await call("/api/admin/outbox", "GET", null, admin)).data.messages.some(m => m.text.includes(orderId) && m.sent === "recorded only"));
    assert.equal((await call("/api/products?all=1", "GET", null, admin)).data.products.length, 29, "the admin still sees the hidden categories");

    // sign in with a mobile number: the code is hashed, expires, works once and (with no SMS provider, on localhost only) comes back for testing
    const wrongFor = c => String((+c + 1) % 1e6).padStart(6, "0");
    assert.equal((await call("/api/otp/send", "POST", { phone: "12" })).status, 400);
    { // the sign-up design's routes: a new number with a name creates the account and its welcome coupon; addresses; the coupon on an order
      const s1 = await call("/api/otp/send", "POST", { to: "9123456780" }); assert.equal(s1.status, 200);
      const v1 = await call("/api/otp/verify", "POST", { to: "9123456780", code: s1.data.demoCode, name: "Rahul Sharma", email: "rahul@example.com", pin: "560038" });
      assert.equal(v1.status, 200); assert.equal(v1.data.created, true); assert.equal(v1.data.user.coupons.length, 1); assert.equal(v1.data.user.coupons[0].code, "MYTEKK500"); assert.equal(v1.data.user.pin, "560038");
      const rahul = v1.cookie;
      const a1 = await call("/api/me/addresses", "POST", { label: "Home", name: "Rahul Sharma", line1: "Flat 402, Sunrise Residency", line2: "12th Main Road", landmark: "Opp. Indiranagar Club", city: "Bengaluru", state: "Karnataka", pin: "560038", phone: "9123456780" }, rahul);
      assert.equal(a1.status, 200); assert.equal(a1.data.addresses.length, 1); assert.equal(a1.data.addresses[0].isDefault, true); assert.equal(a1.data.user.pin, "560038"); assert.match(a1.data.user.address, /Sunrise Residency/);
      const a2 = await call("/api/me/addresses", "POST", { label: "Work", name: "Rahul Sharma", line1: "4th Floor, Prestige Tech Park", city: "Bengaluru", state: "Karnataka", pin: "560103", phone: "9123456780", isDefault: true }, rahul);
      assert.equal(a2.data.addresses.filter(a => a.isDefault).length, 1); assert.equal(a2.data.user.pin, "560103");
      assert.equal((await call("/api/me/addresses", "POST", { label: "Home", name: "R", line1: "x", city: "c", state: "s", pin: "12", phone: "9123456780" }, rahul)).status, 400, "a pincode is six digits");
      const id1 = a1.data.addresses[0].id;
      assert.equal((await call("/api/me/addresses/" + id1 + "/default", "POST", {}, rahul)).data.user.pin, "560038", "set as default");
      assert.equal((await call("/api/me/addresses/" + id1 + "/delete", "POST", {}, rahul)).data.addresses.length, 1, "deleted; the other becomes default");
      assert.equal((await call("/api/me", "PATCH", { smsOffers: false }, rahul)).data.user.smsOffers, false, "one field at a time");
      assert.equal((await call("/api/me", "GET", null, rahul)).data.user.name, "Rahul Sharma", "the other fields stay");
      assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 1, qty: 1 }], coupon: "NOPE" }, rahul)).status, 400, "an unknown coupon is refused");
      assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 25, qty: 1 }], coupon: "MYTEKK500" }, rahul)).status, 400, "the coupon needs the minimum order");
      const o1 = await call("/api/orders", "POST", { ...addr, items: [{ id: 30, qty: 1 }], coupon: "mytekk500" }, rahul); assert.equal(o1.status, 200);
      const g1 = await call("/api/orders/" + o1.data.id, "GET", null, rahul); assert.equal(g1.data.order.discount, 500); assert.equal(g1.data.order.total, 73600 - 500); assert.equal(g1.data.order.coupon, "MYTEKK500");
      assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 30, qty: 1 }], coupon: "MYTEKK500" }, rahul)).status, 400, "the coupon is single use");
      assert.equal((await call("/api/me/reviews", "GET", null, rahul)).data.reviews.length, 0);
      assert.equal((await call("/api/coupons/validate", "POST", { code: "MYTEKK500", items: [{ id: 30, qty: 1 }] }, rahul)).status, 400, "the checkout's coupon check says a used coupon no longer applies");
      { const s2 = await call("/api/otp/send", "POST", { to: "9123456781" }); const v2 = await call("/api/otp/verify", "POST", { to: "9123456781", code: s2.data.demoCode, name: "Meera" }); const c2 = await call("/api/coupons/validate", "POST", { code: "mytekk500", items: [{ id: 30, qty: 1 }] }, v2.cookie); assert.equal(c2.status, 200); assert.equal(c2.data.discount, 500, "the checkout's coupon check prices the cart on the server"); assert.equal((await call("/api/coupons/validate", "POST", { code: "MYTEKK500", items: [{ id: 25, qty: 1 }] }, v2.cookie)).status, 400, "below the minimum order"); }
    }
    r = await call("/api/otp/send", "POST", { phone: "98765 43210" });
    assert.equal(r.status, 200); assert.match(r.data.demoCode, /^\d{6}$/);
    const code = r.data.demoCode;
    assert.equal((await call("/api/otp/verify", "POST", { phone: "9876543210", code: wrongFor(code) })).status, 401);
    r = await call("/api/otp/verify", "POST", { phone: "9876543210", code });
    assert.deepEqual(r.data, { newUser: true }); // a new number needs a name before an account is made
    r = await call("/api/otp/verify", "POST", { phone: "+91 98765 43210", code, name: "Priya" });
    assert.equal(r.status, 200); assert.equal(r.data.user.name, "Priya"); assert.equal(r.data.user.phoneVerified, true);
    const priya = r.cookie;
    assert.equal((await call("/api/me", "GET", null, priya)).data.user.phone, "+919876543210");
    assert.equal((await call("/api/otp/verify", "POST", { phone: "9876543210", code })).status, 400); // a code works once
    assert.equal((await call("/api/login", "POST", { email: "", password: "x" })).status, 401); // a phone-only account has no email to sign in with
    // an order with the same number keeps the account; the next code then signs straight into it
    await call("/api/orders", "POST", { ...addr, phone: "98765 43210", items: [{ id: 1, qty: 1 }] }, priya);
    assert.equal((await call("/api/me", "GET", null, priya)).data.user.phoneVerified, true);
    r = await call("/api/otp/send", "POST", { phone: "9876543210" });
    r = await call("/api/otp/verify", "POST", { phone: "9876543210", code: r.data.demoCode });
    assert.equal(r.data.user.name, "Priya");
    assert.equal((await call("/api/otp/send", "POST", { phone: "9876543210" })).status, 200);
    assert.equal((await call("/api/otp/send", "POST", { phone: "9876543210" })).status, 429); // three codes per fifteen minutes
    r = await call("/api/otp/send", "POST", { phone: "9876500000" });
    for (let i = 0; i < 5; i++) await call("/api/otp/verify", "POST", { phone: "9876500000", code: wrongFor(r.data.demoCode) });
    assert.equal((await call("/api/otp/verify", "POST", { phone: "9876500000", code: r.data.demoCode })).status, 423, "five wrong tries lock the number for 15 minutes");
    assert.equal((await call("/api/otp/send", "POST", { phone: "9876500000" })).status, 423, "no new code while locked");
    assert.ok((await call("/api/admin/outbox", "GET", null, admin)).data.messages.some(m => /sign-in code/.test(m.text) && m.sent === "recorded only"));
    // contact form: a valid message lands in the admin outbox; a bad one is refused
    assert.equal((await call("/api/contact", "POST", { name: "Asha", email: "asha@example.com", message: "Do you deliver to Pune?" })).status, 200);
    assert.equal((await call("/api/contact", "POST", { name: "", email: "nope", message: "x" })).status, 400);
    assert.ok((await call("/api/admin/outbox", "GET", null, admin)).data.messages.some(m => m.text.includes("Do you deliver to Pune?") && m.sent === "received"));
    // Google sign-in and SMS stay off until their keys are set
    assert.equal((await call("/api/login/google", "POST", { credential: "x" })).status, 503);
    { const c = (await call("/api/config")).data; assert.deepEqual({ google: c.google, sms: c.sms, mail: c.mail, demoCodes: c.demoCodes, clarity: c.clarity, chat: c.chat }, { google: "", sms: false, mail: false, demoCodes: false, clarity: false, chat: false }); } // the optional services are all off here; pay, fx and destinations are checked at the end
    // a code by email signs into the account with that email; a new email gets its own account
    r = await call("/api/otp/send", "POST", { to: "Asha@Example.com" });
    assert.equal(r.status, 200); assert.equal(r.data.via, "demo");
    r = await call("/api/otp/verify", "POST", { to: "asha@example.com", code: r.data.demoCode });
    assert.equal(r.data.user.name, "Asha");
    r = await call("/api/otp/send", "POST", { to: "new.person@example.com" });
    assert.deepEqual((await call("/api/otp/verify", "POST", { to: "new.person@example.com", code: r.data.demoCode })).data, { newUser: true });
    assert.equal((await call("/api/otp/verify", "POST", { to: "new.person@example.com", code: r.data.demoCode, name: "Neel" })).data.user.email, "new.person@example.com");
    assert.equal((await call("/api/otp/send", "POST", { to: "not-a-destination" })).status, 400);
    // delivery check through India Post (the test passes offline too)
    assert.equal((await call("/api/pincode/12")).status, 404);
    r = await call("/api/pincode/110001");
    assert.ok([200, 503].includes(r.status), "pincode route answers");
    if (r.status === 200) { assert.equal(r.data.state, "Delhi"); assert.equal((await call("/api/pincode/110001")).data.district, r.data.district); }
    // reviews: sign-in needed, one per customer, user ids never exposed
    assert.equal((await call("/api/products/1/reviews", "POST", { rating: 5, text: "Great" })).status, 401);
    assert.equal((await call("/api/products/1/reviews", "POST", { rating: 9, text: "Great" }, user)).status, 400);
    assert.equal((await call("/api/products/1/reviews", "POST", { rating: 4, text: "Good" }, user)).status, 403, "only a customer whose order of this TV was delivered can review it");
    { const o = (await call("/api/orders", "POST", { ...addr, pay: "cod", items: [{ id: 1, qty: 1 }] }, user)).data; assert.ok(o.id, "an order of TV 1");
      for (const st of ["Confirmed", "Shipped", "Delivered"]) assert.equal((await call("/api/admin/orders/" + o.id, "PATCH", { status: st }, admin)).status, 200);
      assert.ok((await call("/api/me", "GET", null, user)).data.user.reviewable.includes(1), "once delivered, the TV is reviewable"); }
    assert.equal((await call("/api/products/1/reviews", "POST", { rating: 4, text: "Good" }, user)).status, 200);
    r = await call("/api/products/1/reviews", "POST", { rating: 5, text: "Great after a week" }, user);
    const mine = r.data.product.reviews.filter(x => x.name === "Asha");
    assert.equal(mine.length, 1); assert.equal(mine[0].rating, 5); assert.equal(mine[0].userId, undefined);
    assert.ok(!JSON.stringify((await call("/api/products")).data).includes("userId"));
    // questions and answers: sign-in needed, newest first, answers nested, user ids never exposed
    assert.equal((await call("/api/products/1/questions", "POST", { text: "Does it support Netflix?" })).status, 401);
    r = await call("/api/products/1/questions", "POST", { text: "Does it support Netflix in 4K?" }, user);
    assert.equal(r.status, 200);
    const qid = r.data.product.questions[0].id;
    assert.equal(r.data.product.questions[0].text, "Does it support Netflix in 4K?");
    assert.equal(r.data.product.questions[0].userId, undefined);
    r = await call("/api/products/1/questions/" + qid + "/answers", "POST", { text: "Yes, 4K streaming works." }, user);
    assert.equal(r.status, 200);
    const q = r.data.product.questions.find(x => x.id === qid);
    assert.equal(q.answers.length, 1); assert.equal(q.answers[0].text, "Yes, 4K streaming works."); assert.equal(q.answers[0].userId, undefined);
    assert.equal((await call("/api/products/1/questions/99999/answers", "POST", { text: "x" }, user)).status, 404);
    // photo upload: must be a small JPEG
    assert.equal((await call("/api/admin/upload", "POST", { data: "data:image/jpeg;base64," + Buffer.from("not a jpeg at all, just text").toString("base64") }, admin)).status, 400);
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
    r = await call("/api/admin/upload", "POST", { data: "data:image/jpeg;base64," + jpeg.toString("base64") }, admin);
    if (process.env.DATABASE_URL) { // with a database (test-db.js) the photo is a row, served at /files/<id>.jpg, because a host like Vercel cannot write to the app folder
      assert.match(r.data.img, /^files\/[0-9a-f]{16}\.jpg$/);
      const got = await fetch(base + "/" + r.data.img); assert.equal(got.status, 200, "the uploaded photo is served from the database");
      assert.equal(got.headers.get("content-type"), "image/jpeg"); assert.ok(Buffer.from(await got.arrayBuffer()).equals(jpeg), "byte for byte");
    } else { assert.match(r.data.img, /^img\/u-[0-9a-f]{12}\.jpg$/); fs.unlinkSync(path.join(__dirname, "public", r.data.img)); }
    assert.equal((await call("/api/admin/orders/" + orderId, "PATCH", { status: "Nope" }, admin)).status, 400);
    assert.equal((await call("/api/admin/orders/" + orderId, "PATCH", { status: "Cancelled" }, admin)).status, 200);
    r = await call("/api/products");
    assert.equal(r.data.products.find(p => p.id === 26).stock, 10); // cancel returned the stock
    // the catalogue follows Elista's size chart: the two 50 inch models start hidden, the admin sees them and can switch one back on
    { const shown = async () => (await call("/api/products")).data.products.map(p => p.id), all = (await call("/api/products?all=1", "GET", null, admin)).data.products;
      assert.ok(!(await shown()).includes(11) && !(await shown()).includes(28), "the 50 inch models are off the store");
      assert.equal(all.find(p => p.id === 28).hidden, true, "the admin sees them, marked hidden");
      assert.equal((await call("/api/orders", "POST", { ...addr, pay: "cod", items: [{ id: 28, qty: 1 }] }, buyer)).status, 400, "a hidden TV cannot be ordered");
      assert.equal((await call("/api/admin/products/28", "PUT", { ...all.find(p => p.id === 28), hidden: false }, admin)).status, 200);
      assert.ok((await shown()).includes(28), "switched back on in the admin, it is on the store again");
      assert.equal((await call("/api/admin/products/28", "PUT", { ...all.find(p => p.id === 28), hidden: true }, admin)).status, 200); }
    // orders report: admins only; CSV with a header and one row per item; a name starting with = is made safe
    { const none = await fetch(base + "/api/admin/orders/report"); assert.equal(none.status, 401, "the report needs a sign-in");
      const r = await fetch(base + "/api/admin/orders/report?status=all", { headers: { cookie: admin } }), csv = await r.text();
      assert.equal(r.status, 200); assert.match(r.headers.get("content-disposition"), /attachment; filename="mytekkstore-orders.*\.csv"/);
      const lines = csv.replace(/^\uFEFF/, "").trim().split("\r\n"); assert.match(lines[0], /^Order ID,Order date \(IST\),Status/);
      const items = (await call("/api/admin/orders", "GET", null, admin)).data.orders.reduce((n, o) => n + o.items.length, 0);
      assert.equal(lines.length - 1, items, "one row per TV ordered");
      const future = await (await fetch(base + "/api/admin/orders/report?from=2099-01-01", { headers: { cookie: admin } })).text();
      assert.equal(future.replace(/^\uFEFF/, "").trim().split("\r\n").length, 1, "a date range with no orders gives just the header"); }
    // browse-only: the admin closes orders, an order is refused with the opening-soon message, config says so; opening again works
    { assert.equal((await call("/api/admin/shop", "PUT", { ordersOff: true }, admin)).status, 200); assert.equal((await call("/api/config")).data.ordersOff, true);
      const r2 = await call("/api/orders", "POST", { ...addr, pay: "cod", items: [{ id: 26, qty: 1 }] }, buyer); assert.equal(r2.status, 409, "no orders while browse-only"); assert.match(r2.data.error, /opening for orders/);
      assert.equal((await call("/api/admin/shop", "PUT", { ordersOff: false }, admin)).status, 200); assert.equal((await call("/api/config")).data.ordersOff, false); }
    // "Lowest price in 30 days": on a price unchanged for 30 days; on after a drop; off when the price goes back up within the 30 days
    { const get = async () => (await call("/api/products")).data.products.find(p => p.id === 17), p17 = await get();
      assert.equal(p17.low30, true, "a price unchanged for 30 days is the lowest of those 30 days"); assert.equal(p17.prices, undefined, "the price history stays on the server");
      assert.equal((await call("/api/admin/products/17", "PUT", { ...p17, price: p17.price - 5000 }, admin)).status, 200);
      assert.equal((await get()).low30, true, "after a price drop it is the lowest price in 30 days");
      assert.equal((await call("/api/admin/products/17", "PUT", { ...p17 }, admin)).status, 200);
      assert.equal((await get()).low30, false, "back up to the old price, the claim goes"); }
    { const np = (await call("/api/admin/products", "POST", { brand: "Elista", cat: "Televisions", name: "Low30 Test TV", price: 20000, mrp: 20000, stock: 1, img: "img/p1.jpg" }, admin)).data.product;
      assert.equal((await call("/api/products")).data.products.find(p => p.id === np.id).low30, false, "a TV added today has no 30 days of prices yet");
      await call("/api/admin/products/" + np.id, "DELETE", null, admin); }
    // reopening a cancelled order takes the stock again, and is refused once someone else has bought it
    const p4 =(await call("/api/products")).data.products.find(p => p.id === 15);
    assert.equal((await call("/api/admin/products/15", "PUT", { ...p4, stock: 3 }, admin)).status, 200); // only 3 left of this TV
    const small = (await call("/api/orders", "POST", { ...addr, items: [{ id: 15, qty: 3 }] }, buyer)).data.id; // all 3 in stock
    assert.equal((await call("/api/admin/orders/" + small, "PATCH", { status: "Cancelled" }, admin)).status, 200);
    assert.equal((await call("/api/orders", "POST", { ...addr, items: [{ id: 15, qty: 3 }] }, user)).status, 200);
    assert.equal((await call("/api/admin/orders/" + small, "PATCH", { status: "Placed" }, admin)).status, 409);
    assert.equal((await call("/api/admin/orders/" + small, "PATCH", { status: "Cancelled" }, admin)).status, 200); // same status again is harmless
    assert.equal((await call("/api/admin/orders/" + orderId, "GET", null, admin)).status, 404); // no such admin route, orders come as a list
    const np = { brand: "Mytekkstore", cat: "Audio", name: "Test <b>Speaker", price: 100, mrp: 200, stock: 5, img: "img/p0.jpg" };
    r = await call("/api/admin/products", "POST", np, admin);
    const nid = r.data.product.id; assert.equal(nid, 35); // one more than the biggest id in the catalogue (34 since the Cloud TV QLED sets joined)
    assert.equal(r.data.product.emi, false);
    assert.equal((await call("/api/admin/products/" + nid, "PUT", { ...np, emi: true }, admin)).data.product.emi, true); // No Cost EMI flag from the admin
    assert.deepEqual((await call("/api/admin/products/" + nid, "PUT", { ...np, images: ["img/p1.jpg", "https://example.com/a.jpg"] }, admin)).data.product.images, ["img/p1.jpg", "https://example.com/a.jpg"]); // gallery photos
    assert.deepEqual((await call("/api/admin/products/" + nid, "PUT", { ...np, spin: ["img/p0.jpg", "img/p1.jpg", "img/p2.jpg", "img/p3.jpg"] }, admin)).data.product.spin, ["img/p0.jpg", "img/p1.jpg", "img/p2.jpg", "img/p3.jpg"]); // 360-degree spin frames round-trip
    assert.equal((await call("/api/admin/products/" + nid, "PUT", { ...np, spin: ["javascript:alert(1)"] }, admin)).status, 400, "a spin frame must be an image path or https link");
    assert.equal((await call("/api/admin/products/" + nid, "PUT", { ...np, images: ["javascript:alert(1)"] }, admin)).status, 400);
    assert.equal((await fetch(base + "/img/hero-a.mp4")).headers.get("content-type"), "video/mp4"); // hero clips are served
    r = await call("/api/admin/products/" + nid, "PUT", { ...np, desc: "Nice", specs: [["Power", "20 W"]] }, admin);
    assert.deepEqual(r.data.product.specs, [["Power", "20 W"]]);
    assert.equal((await call("/api/admin/products/" + nid, "PUT", { ...np, desc: "  " }, admin)).data.product.desc, ""); // description is optional
    assert.equal((await call("/api/admin/products/" + nid, "PUT", { ...np, specs: [["only-name"]] }, admin)).status, 400);
    assert.equal((await call("/api/admin/products", "POST", { ...np, img: "javascript:alert(1)" }, admin)).status, 400);
    assert.equal((await call("/api/admin/products", "POST", { ...np, mrp: 50 }, admin)).status, 400);
    assert.equal((await call("/api/admin/products/" + nid, "PUT", { ...np, price: 150 }, admin)).data.product.price, 150);
    assert.equal((await call("/api/admin/products/" + nid, "DELETE", null, admin)).status, 200);
    assert.equal((await call("/api/admin/products/9", "DELETE", null, admin)).status, 200);
    assert.equal((await call("/api/admin/products", "POST", np, admin)).data.product.id, 35); // the biggest remaining id is 34; an ordered product's id is never reused
    assert.equal((await call("/api/admin/products", "POST", np, user)).status, 403);

    // sign out ends the session
    await call("/api/logout", "POST", null, user);
    assert.equal((await call("/api/me", "GET", null, user)).data.user, null);

    // request safety
    assert.equal((await call("/api/orders", "POST", addr, buyer, { "Content-Type": "text/plain", cookie: buyer })).status, 415);
    assert.equal((await call("/api/logout", "POST", null, null, { "Content-Type": "application/json", Origin: "https://evil.example" })).status, 403);
    assert.equal((await call("/api/logout", "POST", null, null, { "Content-Type": "application/json", Origin: "null" })).status, 403);
    for (const p of ["/../server.js", "/%2e%2e/server.js", "/..%5cserver.js", "/%2e%2e%2fdata%2fusers.json", "/%00.html"]) assert.equal((await fetch(base + p)).status, 404, p);
    assert.equal((await fetch(base + "/")).status, 200);
    assert.equal((await fetch(base + "//")).status, 404); // malformed address must not crash the server
    assert.equal((await fetch(base + "/", { method: "HEAD" })).status, 200); // health checks
    assert.equal((await fetch(base + "/")).status, 200);
    assert.equal((await fetch(base + "/img/p0.jpg")).headers.get("content-type"), "image/jpeg");

    // web standards: SEO tags and structured data on pages, sitemap and robots, gzip, 304 caching, security headers, styled 404
    const raw = (p, headers) => new Promise(ok => http.get(base + p, { headers }, r => { r.resume(); r.on("end", () => ok(r)); }));
    let html = await (await fetch(base + "/product.html?id=26")).text();
    assert.ok(html.includes("<title>Elista 140 cm (55 inch) 4K Ultra HD Smart TV | Mytekkstore</title>") && html.includes('"@type":"Product"') && html.includes('property="og:image"'), "product page carries its SEO tags");
    assert.ok((await (await fetch(base + "/category.html?cat=Televisions")).text()).includes("<title>Televisions | Mytekkstore</title>"));
    html = await (await fetch(base + "/")).text();
    assert.ok(html.includes('name="description"') && html.includes('"@type":"WebSite"') && html.includes('"SearchAction"'), "home page carries the site and search structured data");
    assert.ok((await (await fetch(base + "/category.html?cat=Televisions")).text()).includes('"@type":"ItemList"'), "category pages list their products as structured data");
    const map = await (await fetch(base + "/sitemap.xml")).text();
    assert.ok(map.includes("/televisions/elista-80-cm-32-inch-hd-ready-smart-led-tv") && map.includes("<lastmod>") && !map.includes("product.html"), "the sitemap lists clean addresses with lastmod");
    assert.ok(!map.includes("washing-machines") && !map.includes("/stores"), "hidden categories and the store locator are not in the sitemap");
    assert.equal((await fetch(base + "/washing-machines")).status, 404, "a hidden category has no page"); assert.equal((await fetch(base + "/stores")).status, 404, "the store locator is hidden");
    // clean addresses: the server serves the page, its own tags, and tells the app what to draw
    html = await (await fetch(base + "/televisions/elista-140-cm-55-inch-4k-ultra-hd-smart-tv")).text();
    assert.ok(html.includes("<title>Elista 140 cm (55 inch) 4K Ultra HD Smart TV | Mytekkstore</title>") && html.includes('data-id="26"') && html.includes('"@type":"Product"') && html.includes('rel="canonical" href="' + base + '/televisions/elista-140-cm-55-inch-4k-ultra-hd-smart-tv"'), "a clean product address");
    assert.ok((await (await fetch(base + "/televisions")).text()).includes('data-cat="Televisions"'), "a clean category address");
    assert.ok((await (await fetch(base + "/shipping")).text()).includes("<title>Shipping and delivery | Mytekkstore</title>"), "a clean info address with its own title");
    assert.ok((await (await fetch(base + "/product.html?id=26")).text()).includes('rel="canonical" href="' + base + '/televisions/elista-140-cm-55-inch-4k-ultra-hd-smart-tv"'), "the old address points at the clean one");
    assert.ok((await (await fetch(base + "/account")).text()).includes('name="robots" content="noindex'), "private pages are not indexed");
    assert.ok((await (await fetch(base + "/robots.txt")).text()).includes("Allow: /api/products"), "search engines may fetch the product data");
    assert.ok((await (await fetch(base + "/category.html")).text()).includes("<title>All products | Mytekkstore</title>"), "the full list has its own title");
    assert.ok((await (await fetch(base + "/robots.txt")).text()).includes("Sitemap:"));
    assert.ok(/s-maxage=60/.test((await raw("/televisions")).headers["cache-control"]), "public pages may be cached at the edge"); assert.equal((await raw("/cart")).headers["cache-control"], "no-store", "private pages are never cached");
    assert.equal((await call("/api/config")).data.clarity, false, "Clarity is off until CLARITY_ID is set");
    assert.equal((await raw("/seed-data.js", { "Accept-Encoding": "gzip" })).headers["content-encoding"], "gzip");
    assert.equal((await raw("/img/p0.jpg", { "Accept-Encoding": "gzip" })).headers["content-encoding"], undefined); // photos are not re-compressed
    const lm = (await raw("/seed-data.js")).headers["last-modified"];
    assert.equal((await raw("/seed-data.js", { "If-Modified-Since": lm })).statusCode, 304);
    assert.ok((await raw("/")).headers["content-security-policy"].includes("script-src 'self'"));
    assert.equal((await fetch(base + "/api/products")).headers.get("x-frame-options"), "DENY");
    const nf = await fetch(base + "/nowhere.html");
    assert.equal(nf.status, 404); assert.ok((await nf.text()).includes('data-page="notfound"'), "unknown pages get the styled 404 page");
    assert.equal((await fetch(base + "/manifest.webmanifest")).headers.get("content-type"), "application/manifest+json");

    // banners and campaigns: public lists carry only live records, the admin edits them, campaign pages are clean addresses
    r = await call("/api/banners"); assert.ok(r.data.banners.length >= 5 && r.data.banners.every(b => b.live) && r.data.banners.filter(b => b.slot === "home").length === 3, "the seeded banners: three home slides (factory, Elista, promo), product and campaign banners");
    r = await call("/api/campaigns"); assert.equal(r.data.campaigns[0].slug, "festive-tv-days");
    assert.equal((await call("/api/admin/banners", "POST", { slot: "home", title: "x" })).status, 401, "banners are the admin's");
    assert.equal((await call("/api/admin/banners", "POST", { slot: "product:999", title: "Nope", preset: "cinematic" }, admin)).status, 400, "a banner needs a real product");
    assert.equal((await call("/api/admin/banners", "POST", { slot: "home", title: "Nope", href: "https://elsewhere.example" }, admin)).status, 400, "buttons link only inside the site");
    r = await call("/api/admin/banners", "POST", { slot: "product:3", preset: "feature", title: "Elista 43 inch.", text: "4K.", cta: "Buy", href: "#overview", tone: "green", productId: 3, live: false }, admin);
    assert.equal(r.status, 200, JSON.stringify(r.data)); const bid = r.data.banner.id;
    assert.ok(!(await call("/api/banners")).data.banners.some(b => b.id === bid), "a banner that is not live stays off the site");
    assert.ok((await call("/api/banners?all=1", "GET", null, admin)).data.banners.some(b => b.id === bid), "the admin sees it");
    assert.equal((await call("/api/admin/banners/" + bid, "PUT", { slot: "product:3", preset: "promo", title: "Elista 43 inch.", productId: 3, live: true }, admin)).data.banner.preset, "promo");
    assert.equal((await call("/api/admin/banners/" + bid, "DELETE", null, admin)).status, 200);
    r = await call("/api/admin/campaigns", "POST", { slug: "diwali-week", title: "Diwali Week", lead: "Two picks.", theme: "green", productIds: [26, 3], features: [{ title: "4K", text: "Both are 4K." }], offers: true, faq: [["Q?", "A."]], seo: { title: "Diwali Week", desc: "Two picks." } }, admin);
    assert.equal(r.status, 200, JSON.stringify(r.data)); const cid = r.data.campaign.id;
    assert.equal((await call("/api/admin/campaigns", "POST", { slug: "diwali-week", title: "Again", productIds: [] }, admin)).status, 400, "campaign addresses are unique");
    html = await (await fetch(base + "/campaigns/diwali-week")).text();
    assert.ok(html.includes("<title>Diwali Week | Mytekkstore</title>") && html.includes('data-slug="diwali-week"') && html.includes('rel="canonical" href="' + base + '/campaigns/diwali-week"'), "a campaign page with its own title");
    assert.ok((await (await fetch(base + "/sitemap.xml")).text()).includes("/campaigns/diwali-week"), "live campaigns are in the sitemap");
    assert.equal((await call("/api/admin/campaigns/" + cid, "PUT", { slug: "diwali-week", title: "Diwali Week", productIds: [26], live: false }, admin)).status, 200);
    assert.equal((await fetch(base + "/campaigns/diwali-week")).status, 404, "a campaign that is not live has no page");
    assert.equal((await call("/api/admin/campaigns/" + cid, "DELETE", null, admin)).status, 200);
    assert.ok((await (await fetch(base + "/compare?ids=2,3")).text()).includes('data-page="compare"'), "the compare page");
    assert.equal((await call("/api/chat", "POST", { message: "Is it 4K?", page: { page: "product", id: 2 } })).status, 503, "no chat provider until ANTHROPIC_API_KEY is set; the browser answers from the catalogue");
    assert.equal((await call("/api/creative/status", "GET", null, admin)).data.connected, false, "the creative agent is a documented interface until CREATIVE_URL is set");

    // data survives on disk and passwords are not stored in plain text
    const users = fs.readFileSync(path.join(process.env.DATA_DIR, "users.json"), "utf8");
    assert.ok(!users.includes("longenough1") && !users.includes(pw));
    // payments: Razorpay documents both HMACs; the checks are pure functions, so they are tested here without gateway keys
    const pay = require("./server.js").pay;
    assert.equal(pay.verifyCheckoutSignature("order_A", "pay_B", pay.hmac("secret", "order_A|pay_B"), "secret"), true, "a correct checkout signature passes");
    assert.equal(pay.verifyCheckoutSignature("order_A", "pay_B", pay.hmac("secret", "order_A|pay_C"), "secret"), false, "a signature for another payment fails");
    assert.equal(pay.verifyCheckoutSignature("order_A", "pay_B", "", "secret"), false, "an empty signature fails");
    assert.equal(pay.verifyCheckoutSignature("order_A", "pay_B", pay.hmac("secret", "order_A|pay_B"), ""), false, "no secret, no verification");
    assert.equal(pay.verifyWebhookSignature('{"event":"order.paid"}', pay.hmac("whsec", '{"event":"order.paid"}'), "whsec"), true, "a webhook signed over the raw body passes");
    assert.equal(pay.verifyWebhookSignature('{"event":"order.paid"}', pay.hmac("whsec", '{"event":"order.paid" }'), "whsec"), false, "the raw body must match byte for byte");
    r = await call("/api/pay/order", "POST", { ...addr, items: [{ id: 1, qty: 1 }] }, buyer); assert.equal(r.status, 200); assert.equal(r.data.provider, "demo", "without gateway keys the demo flow stays");
    assert.equal((await call("/api/pay/webhook", "POST", { event: "order.paid" })).status, 503, "the webhook refuses until a secret is set");
    assert.equal((await call("/api/orders", "POST", { ...addr, country: "AE", items: [{ id: 1, qty: 1 }] }, buyer)).status, 422, "only India can be ordered to until a destination is approved");
    assert.equal((await call("/api/orders", "POST", { ...addr, country: "IN", items: [{ id: 1, qty: 1 }] }, buyer)).status, 200, "India orders as before");
    // the admin clears the test accounts and orders before launch; the catalogue and the admin stay
    assert.equal((await call("/api/admin/reset-customers", "POST", {}, buyer)).status, 403, "customers cannot clear the store");
    { const nBefore = (await call("/api/products")).data.products.length; const rr = await call("/api/admin/reset-customers", "POST", {}, admin); assert.equal(rr.status, 200); assert.ok(rr.data.users >= 3, "the test accounts were counted: " + rr.data.users);
      assert.equal((await call("/api/me", "GET", null, buyer)).data.user, null, "a cleared account is signed out");
      assert.equal((await call("/api/admin/orders", "GET", null, admin)).data.orders.length, 0, "no orders left");
      assert.equal((await call("/api/me", "GET", null, admin)).data.user.admin, true, "the admin stays");
      assert.equal((await call("/api/products")).data.products.length, nBefore, "the catalogue stays"); }
    r = await call("/api/config"); assert.equal(r.data.pay, "demo"); assert.ok(r.data.fx && r.data.fx.rates && r.data.fx.rates.USD > 0 && r.data.destinations.IN.ship === true && r.data.destinations.AE.ship === false, "config carries the pay provider, display rates and destinations");
    // GST invoice: the business details are checked; dispatch issues consecutive numbers; CGST + SGST within the store's state, IGST across states
    { r = await call("/api/admin/business", "PUT", { legalName: "Test Retail Pvt Ltd", gstin: "29ABCDE1234F1ZX", state: "Karnataka" }, admin); assert.equal(r.status, 400, "a GSTIN with a wrong check digit is refused");
      r = await call("/api/admin/business", "PUT", { legalName: "Test Retail Pvt Ltd", gstin: "27AAPFU0939F1ZV", state: "Karnataka" }, admin); assert.match(r.data.error, /27.*Maharashtra.*Karnataka/, "a GSTIN of another state is refused");
      r = await call("/api/admin/business", "PUT", { legalName: "Test Retail Pvt Ltd", tradeName: "Mytekkstore", address: "12 MG Road", city: "Bengaluru", state: "Karnataka", pin: "560001", gstin: "29ABCDE1234F1ZW", signatory: "A. Owner", prefix: "MTS", alertsEmail: "orders@example.com" }, admin);
      assert.equal(r.status, 200); assert.equal(r.data.ready, true, "complete details make the store ready to invoice");
      const cfg = (await call("/api/config")).data.business; assert.equal(cfg.gstin, "29ABCDE1234F1ZW"); assert.equal(cfg.alertsEmail, undefined, "the alert address stays private");
      const code = (await call("/api/otp/send", "POST", { to: "9811177788" })).data.demoCode, shopper = (await call("/api/otp/verify", "POST", { to: "9811177788", code, name: "Invoice Test", email: "invoice@example.com" })).cookie; // the reset above cleared the earlier customers
      const place = async pin => (await call("/api/orders", "POST", { ...addr, pin, pay: "cod", items: [{ id: 14, qty: 1 }] }, shopper)).data.id;
      const inKa = await place("560038"), inDl = await place("110001");
      for (const id of [inKa, inDl]) assert.equal((await call("/api/admin/orders/" + id, "PATCH", { status: "Shipped" }, admin)).status, 200);
      const all = (await call("/api/admin/orders", "GET", null, admin)).data.orders, ka = all.find(o => o.id === inKa), dl = all.find(o => o.id === inDl);
      assert.match(ka.invoice.no, /^MTS\/\d{2}-\d{2}\/\d{5}$/, "the invoice number: prefix, financial year, serial");
      assert.equal(+dl.invoice.no.slice(-5), +ka.invoice.no.slice(-5) + 1, "consecutive numbers, no gaps");
      const page = async o => { const x = await fetch(base + "/o/" + o.id + "/" + o.key); return { status: x.status, html: await x.text() }; };
      const pk = await page(ka), pd = await page(dl);
      assert.equal(pk.status, 200); assert.match(pk.html, /Tax invoice/); assert.match(pk.html, /29ABCDE1234F1ZW/); assert.match(pk.html, /CGST 9%/); assert.match(pk.html, /SGST 9%/); assert.doesNotMatch(pk.html, /IGST/, "within Karnataka: CGST and SGST");
      assert.match(pd.html, /IGST 18%/); assert.doesNotMatch(pd.html, /CGST/, "Karnataka to Delhi: IGST"); assert.match(pd.html, /Place of supply: Delhi \(07\)/);
      assert.match(pk.html, /Rupees [A-Za-z ]+ Only/, "the amount in words"); assert.match(pk.html, /\/print\.js/);
      assert.equal((await fetch(base + "/o/" + ka.id + "/" + "0".repeat(24))).status, 404, "a wrong key shows nothing");
      const out = (await call("/api/admin/outbox", "GET", null, admin)).data.messages;
      assert.ok(out.some(m => m.text.includes("/o/" + ka.id + "/" + ka.key)), "the customer's messages carry the private link to the order and its invoice");
      { const legal = /updated: "([^"]+)"/.exec(require("fs").readFileSync(__dirname + "/web/src/data.js", "utf8"))[1];
        assert.equal(ka.agreed, legal, "the order keeps the date of the policies agreed to at checkout, the same date the policy pages show");
        for (const h of ["/terms", "/privacy", "/refund-policy", "/shipping-policy", "/warranty"]) assert.ok(pk.html.includes('href="' + h + '"'), "the order page links the " + h + " page"); }
      assert.ok(out.some(m => /Email to the store \(orders@example\.com\)/.test(m.to) && m.text.includes(ka.id)), "the store is told of each new order");
      assert.ok(out.some(m => m.text.includes(ka.invoice.no)), "the shipped message names the invoice"); }
    // security: the browser may share its position with this site only; password guessing is limited per visitor and per account
    assert.match((await fetch(base + "/")).headers.get("permissions-policy"), /geolocation=\(self\)/, "Use my current location is allowed for this site, camera and microphone are not");
    { assert.equal((await call("/api/register", "POST", { name: "Lock Test", email: "lock@example.com", password: "right-password-1" })).status, 200);
      process.env.VERCEL = "1"; // on Vercel the visitor is Vercel's own x-real-ip header
      const as = ip => ({ "Content-Type": "application/json", "x-real-ip": ip }), login = (pw, ip) => call("/api/login", "POST", { email: "lock@example.com", password: pw }, null, as(ip)).then(x => x.status);
      for (let i = 0; i < 5; i++) assert.equal(await login("wrong", "198.51.100.1"), 401);
      assert.equal(await login("wrong", "198.51.100.1"), 429, "five wrong passwords from one visitor block that visitor");
      assert.equal(await login("right-password-1", "198.51.100.2"), 200, "and only that visitor");
      for (let i = 0; i < 20; i++) await login("wrong", "198.51.100." + (10 + i));
      assert.equal(await login("right-password-1", "198.51.100.99"), 429, "twenty wrong passwords spread over twenty addresses lock the account itself");
      delete process.env.VERCEL; }
    console.log("ALL TESTS PASSED");
  } catch (e) { console.error("TEST FAILED:", e.message, e.stack.split("\n")[2]); process.exitCode = 1; }
  server.close(); server.closeAllConnections();
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
});
