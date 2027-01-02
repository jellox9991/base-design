/* The private payment page. The token stands after # in the address, so no server and no visit counter ever receives it with the page.
   Everything shown comes from the payment service. This page cannot change an amount, and it never says "paid" on its own: it repeats what the
   service confirmed with PayPal. No card number is ever typed here. */
(() => {
  const meta = n => (document.querySelector('meta[name="' + n + '"]') || {}).content || '', API = meta('pay-service') === 'self' ? location.origin : meta('pay-service'), app = document.getElementById('app'), q = new URLSearchParams(location.search);
  const TOKEN = /^[A-Za-z0-9_-]{43}$/, DIGITS = { KWD: 3, BHD: 3, OMR: 3 }, box = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  let token = location.hash.slice(1), lang = box.get('pay-lang') || (/^ar/i.test(navigator.language) ? 'ar' : 'en'), view = null, tab = null;
  if (TOKEN.test(token)) box.set('pay-token', token); else token = box.get('pay-token') || '';
  const L = (en, ar) => lang === 'ar' ? ar : en, two = o => o ? (lang === 'ar' ? o.ar || o.en : o.en || o.ar) || '' : '';
  const el = (tag, o, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) k === 'on' ? n.addEventListener(tag === 'form' ? 'submit' : tag === 'input' ? 'change' : 'click', v) : k === 'class' ? n.className = v : n.setAttribute(k, v === true ? '' : v); n.append(...kids.flat().filter(x => x != null && x !== false)); return n; };
  const cash = (minor, cur) => { const d = DIGITS[cur] || 2; return el('span', { class: 'amt' }, (minor / 10 ** d).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' ' + cur); };
  const day = s => s ? el('span', { class: 'amt' }, s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4)) : L('On delivery', 'عند التسليم');
  const call = async (what, body) => {
    const r = await fetch(API + '/pay/' + what, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(30000) });
    return { status: r.status, ...await r.json().catch(() => ({})) };
  };
  const contact = () => { const d = (view && view.data) || {}, n = (d.wa || meta('pay-whatsapp')).replace(/\D/g, ''); return 'https://wa.me/' + n + '?text=' + encodeURIComponent(d.invoice ? L('Hello BASE, I have a question about invoice ', 'السلام عليكم، عندي استفسار عن الفاتورة ') + d.invoice : L('Hello BASE, I have a question about my payment.', 'السلام عليكم، عندي استفسار عن الدفعة.')); };
  const ask = cls => el('a', { class: cls || 'pay-line', href: contact(), target: '_blank', rel: 'noopener noreferrer' }, L('Ask us on WhatsApp', 'تواصل معنا عبر واتساب'));
  function paint(...kids) { app.replaceChildren(...kids.flat().filter(Boolean)); app.setAttribute('aria-busy', 'false'); }
  function one(kind, title, text, ...more) { paint(el('div', { class: 'pay-one' }, el('div', { class: 'pay-mark ' + kind, 'aria-hidden': 'true' }, { ok: '✓', no: '×', wait: '…' }[kind] || '·'), el('h1', {}, title), text && el('p', {}, text), ...more)); }
  const again = (text, fn) => el('button', { type: 'button', class: 'pay-go', on: fn }, text);

  /* ---------- the invoice ---------- */
  const row = (en, ar, v) => v ? el('div', {}, el('dt', {}, L(en, ar)), el('dd', {}, el('bdi', {}, v))) : null;
  async function pdf(b) {
    b.disabled = true;
    try { const r = await call('invoice', { t: token }); if (!r.pdf) throw 0; const bin = atob(r.pdf), a = new Uint8Array(bin.length); for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i);
      const u = URL.createObjectURL(new Blob([a], { type: 'application/pdf' })), x = el('a', { href: u, download: r.name }); document.body.append(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { b.textContent = L('The file did not load. Try again.', 'تعذّر تنزيل الملف. حاول مرة أخرى.'); }
    b.disabled = false;
  }
  const why = r => ({ paid: L('This payment is already received.', 'هذه الدفعة مستلمة بالفعل.'), processing: L('A payment is already under way. Please wait for its result.', 'توجد دفعة قيد التنفيذ. انتظر نتيجتها من فضلك.'), expired: L('This link has expired. Ask us for a new one.', 'انتهت صلاحية الرابط. اطلب منا رابطاً جديداً.'), revoked: L('This link was closed. Ask us for a new one.', 'أُغلق هذا الرابط. اطلب منا رابطاً جديداً.'), 'slow down': L('Too many attempts. Please wait ten minutes.', 'محاولات كثيرة. انتظر عشر دقائق من فضلك.') }[r.error] || L('That did not work, and nothing was charged. Please try again.', 'تعذّر إتمام الطلب ولم يُخصم أي مبلغ. حاول مرة أخرى.'));
  function paypal(r) {
    const err = el('p', { class: 'pay-err', role: 'alert', hidden: true }), go = el('button', { type: 'button', class: 'pay-go', disabled: true }, el('span', {}, L('Pay now: ', 'ادفع الآن: '), cash(r.minor, r.currency)));
    const tick = el('input', { type: 'checkbox', on: () => { go.disabled = !tick.checked; } });
    go.addEventListener('click', async () => {
      const mine = turn; go.disabled = true; err.hidden = true;
      try { const s = await call('start', { t: token, method: 'paypal', agree: tick.checked, lang }); if (mine !== turn) return; if (s.status === 200 && (/^https:\/\/([a-z0-9-]+\.)*paypal\.com\//.test(s.url) || (view.mode === 'demo' && s.url.startsWith(location.origin + '/demo/')))) return location.assign(s.url); err.textContent = why(s); if (['paid', 'processing', 'expired', 'revoked'].includes(s.error)) setTimeout(load, 2500); } catch (e) { err.textContent = why({}); }
      err.hidden = false; go.disabled = !tick.checked;
    });
    return [el('label', { class: 'pay-agree' }, tick, el('span', {}, L('I have checked the invoice, and I agree to pay ', 'راجعت الفاتورة وأوافق على دفع '), cash(r.minor, r.currency), '.')), go, err,
      el('p', { class: 'pay-fine' }, L('You continue on PayPal’s own secure page. Pay with a PayPal account, or with Visa or Mastercard where PayPal offers card payment. We never see your card details.', 'ستنتقل إلى صفحة PayPal الآمنة. ادفع بحساب PayPal، أو ببطاقة Visa أو Mastercard حيث يتيح PayPal الدفع بالبطاقة. لا نطّلع على بيانات بطاقتك.'))];
  }
  function bank(r, d) {
    const b = d.bank, out = el('dl', { class: 'pay-bank' });
    for (const [en, ar, v] of [['Account holder', 'صاحب الحساب', b.holder], ['Bank', 'البنك', b.name], ['IBAN', 'رقم الآيبان (IBAN)', b.iban], ['SWIFT / BIC', 'رمز SWIFT / BIC', b.swift], ['Bank address', 'عنوان البنك', b.address], ['Payment reference', 'مرجع التحويل', b.ref]]) if (v) {
      const c = el('button', { type: 'button', 'aria-label': L('Copy ', 'نسخ ') + L(en, ar), on: async () => { try { await navigator.clipboard.writeText(v); c.textContent = L('Copied', 'تم النسخ'); } catch (e) {} } }, L('Copy', 'نسخ'));
      out.append(el('div', {}, el('dt', {}, L(en, ar)), el('dd', {}, el('bdi', {}, v)), c));
    }
    out.append(el('div', {}, el('dt', {}, L('Amount', 'المبلغ')), el('dd', {}, cash(b.minor, b.cur))));
    if (r.notice) return [out, el('p', { class: 'pay-note wait' }, L('Thank you. We were told the transfer was sent. We confirm it after we see it in the bank account.', 'شكراً لك. وصلنا إشعارك بإرسال التحويل، وسنؤكده بعد وصوله إلى الحساب البنكي.'))];
    const err = el('p', { class: 'pay-err', role: 'alert', hidden: true }), ref = el('input', { maxlength: 40, dir: 'ltr', autocomplete: 'off' }), on = el('input', { type: 'date' });
    const f = el('form', { class: 'pay-form', on: async e => { e.preventDefault(); const mine = turn, s = await call('notice', { t: token, ref: ref.value, day: on.value }).catch(() => ({})); if (mine !== turn) return; if (s.ok) return load(); err.textContent = s.error ? why(s) : L('That did not work. Please try again.', 'تعذّر الإرسال. حاول مرة أخرى.'); err.hidden = false; } },
      el('h2', {}, L('Already sent it?', 'هل أرسلت التحويل؟')), el('label', {}, L('Transfer reference from your bank', 'مرجع التحويل من البنك'), ref), el('label', {}, L('Date sent', 'تاريخ الإرسال'), on), el('button', { class: 'pay-line' }, L('Tell BASE Design', 'إشعار BASE Design')), err);
    return [out, el('p', { class: 'pay-fine' }, L('Please write the payment reference in the transfer. A bank transfer counts as paid only after we see it in our account.', 'يُرجى كتابة مرجع التحويل. تُعتمد الدفعة بعد وصول التحويل إلى حسابنا.')), f];
  }
  function invoice(r, note) {
    const d = r.data, open = r.state === 'open', ways = r.methods.filter(m => m !== 'bank' || d.bank); if (!ways.includes(tab)) tab = ways[0];
    const files = el('button', { type: 'button', class: 'pay-line', on: e => pdf(e.currentTarget) }, L('Download invoice (PDF)', 'تنزيل الفاتورة (PDF)')), names = { paypal: L('PayPal or card', 'PayPal أو بطاقة'), bank: L('Bank transfer', 'تحويل بنكي') };
    const state = { paid: ['', L('This payment is received. Thank you.', 'تم استلام هذه الدفعة. شكراً لك.')], processing: ['wait', L('A payment is being processed. You do not need to pay again.', 'توجد دفعة قيد التنفيذ. لا حاجة إلى الدفع مرة أخرى.')], review: ['wait', L('We are checking a payment on this invoice. Please do not pay again. We will contact you.', 'نراجع دفعة على هذه الفاتورة. يُرجى عدم الدفع مرة أخرى وسنتواصل معك.')], refunded: ['wait', L('This payment was refunded.', 'تم رد مبلغ هذه الدفعة.')] }[r.state];
    paint(el('div', { class: 'pay-head' }, el('h1', {}, el('bdi', {}, d.project || two(d.lines[0]))), el('p', {}, L('Invoice for ', 'فاتورة إلى '), el('bdi', {}, d.client))), note, state && el('p', { class: 'pay-note ' + state[0] }, state[1]),
      el('div', { class: 'pay-grid' }, el('div', {},
        el('section', { class: 'pay-card' }, el('dl', { class: 'pay-facts' }, row('Invoice number', 'رقم الفاتورة', el('span', { class: 'amt' }, d.invoice)), row('Project reference', 'مرجع المشروع', d.pref), row('Purchase order', 'أمر الشراء', d.po), row('Issue date', 'تاريخ الإصدار', day(d.issue)), row('Payment deadline', 'آخر موعد للدفع', day(d.due)), row('From', 'من', d.seller))),
        el('section', { class: 'pay-card' }, el('h2', {}, L('Services', 'الخدمات')), el('ul', { class: 'pay-lines' }, d.lines.map(x => el('li', {}, el('bdi', {}, two(x)))))),
        el('section', { class: 'pay-card' }, el('h2', {}, L('Account', 'ملخص الحساب')), el('dl', { class: 'pay-sum' }, [['Agreed contract value', 'قيمة العقد المتفق عليها', d.contract], ['Previous payments', 'الدفعات السابقة', d.paid], ['Current amount due', 'المبلغ المستحق الآن', d.now, 'now'], ['Remaining after this payment', 'المتبقي بعد هذه الدفعة', d.after]].map(x => el('div', { class: x[3] }, el('dt', {}, L(x[0], x[1])), el('dd', {}, cash(x[2], d.cur)))))),
        two(d.terms) && el('section', { class: 'pay-card' }, el('h2', {}, L('Payment terms', 'شروط الدفع')), el('p', { dir: 'auto' }, two(d.terms)))),
      el('aside', { class: 'pay-side' }, el('div', { class: 'pay-due' }, el('small', {}, two(d.step) + (d.step.of > 1 ? L(` · payment ${d.step.n} of ${d.step.of}`, ` · الدفعة ${d.step.n} من ${d.step.of}`) : '')), el('strong', {}, cash(d.now, d.cur)),
        d.pay.cur !== d.cur && el('div', { class: 'conv' }, L('Online payment in ', 'الدفع الإلكتروني بعملة ') + d.pay.cur + ': ', el('b', {}, cash(d.pay.minor, d.pay.cur)), el('br'), L('Exchange rate: ', 'سعر الصرف: '), el('span', { class: 'amt' }, `1 ${d.pay.cur} = ${d.pay.rate} ${d.cur}`))),
        el('div', { class: 'pay-card' }, open && ways.length > 1 && el('div', { class: 'pay-tabs', role: 'group', 'aria-label': L('Way to pay', 'طريقة الدفع') }, ways.map(m => el('button', { type: 'button', 'aria-pressed': String(m === tab), on: () => { tab = m; draw(); } }, names[m]))),
          open && tab === 'paypal' && paypal(r), open && tab === 'bank' && bank(r, d), files, ask()))));
  }

  /* ---------- what to show ---------- */
  let note = null;
  function draw() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = L('Secure payment | BASE Design', 'دفع آمن | BASE Design');
    const b = document.getElementById('lang'); b.textContent = lang === 'ar' ? 'English' : 'عربي'; b.lang = lang === 'ar' ? 'en' : 'ar';
    const t = document.getElementById('test'), practice = view && view.mode && view.mode !== 'live'; t.hidden = !practice; t.textContent = practice ? L('Practice mode: no real money is taken.', 'وضع تجريبي: لا يُخصم أي مبلغ حقيقي.') : '';
    document.getElementById('foot').replaceChildren(L('Private page of BASE Design. Questions? ', 'صفحة خاصة من BASE Design. للاستفسار: '), el('a', { href: 'mailto:' + meta('pay-email'), dir: 'ltr' }, meta('pay-email')), ' · ', el('a', { href: lang === 'ar' ? '/ar/privacy/' : '/privacy/' }, L('Privacy', 'الخصوصية')));
    if (!view) return paint(el('p', { class: 'pay-fine' }, L('Loading your invoice…', 'جارٍ تحميل الفاتورة…')));
    if (view.show) return view.show();
    if (view.data) return invoice(view, note && note());
    ({ expired: () => one('no', L('This payment link has expired.', 'انتهت صلاحية رابط الدفع.'), L('Ask us for a new link. Nothing was charged.', 'اطلب منا رابطاً جديداً. لم يُخصم أي مبلغ.'), ask()), revoked: () => one('no', L('This payment link is closed.', 'رابط الدفع مغلق.'), L('A newer invoice or link may have replaced it. Contact us if you are not sure.', 'قد تكون هناك فاتورة أو رابط أحدث. تواصل معنا إذا احتجت إلى التأكد.'), ask()),
      error: () => one('no', L('The page could not reach the payment service.', 'تعذّر الاتصال بخدمة الدفع.'), L('Check your connection and try again. Nothing was charged.', 'تحقق من الاتصال وحاول مرة أخرى. لم يُخصم أي مبلغ.'), again(L('Try again', 'إعادة المحاولة'), load), ask()) }[view.state]
      || (() => one('no', L('This payment link is not valid.', 'رابط الدفع غير صحيح.'), L('Open the full link that BASE Design sent you, or ask us for a new one.', 'افتح الرابط الكامل الذي أرسلته لك BASE Design، أو اطلب رابطاً جديداً.'), ask())))();
  }
  let turn = 0;                                                     // an answer that belongs to an earlier link is thrown away
  async function load() {
    const mine = ++turn; let v;
    if (!API || !TOKEN.test(token)) { view = { state: 'unknown' }; return draw(); }
    try { const r = await call('open', { t: token }); v = r.status === 200 ? r : { state: r.status === 404 ? 'unknown' : 'error' }; } catch (e) { v = { state: 'error' }; }
    if (mine !== turn) return;
    view = v; draw();
  }
  /* back from PayPal: the service asks PayPal. Until it has an answer, this page says so */
  async function back(r) {
    const home = () => { history.replaceState(null, '', location.pathname + (token ? '#' + token : '')); note = null; view = null; draw(); load(); }, more = () => TOKEN.test(token) && el('button', { type: 'button', class: 'pay-line', on: home }, L('Back to the invoice', 'العودة إلى الفاتورة'));
    view = { show: () => one('wait', L('Confirming your payment with PayPal…', 'جارٍ تأكيد الدفعة مع PayPal…'), L('Please keep this page open for a moment.', 'أبقِ هذه الصفحة مفتوحة للحظات.')) }; draw();
    const mine = ++turn;
    for (let i = 0; i < 8; i++) {
      let a; try { a = await call('back', { r }); } catch (e) { a = { status: 0 }; }
      if (mine !== turn) return;
      const amount = a.minor ? cash(a.minor, a.currency) : null, say = (kind, h, p, ...x) => { view = { mode: a.mode, show: () => one(kind, h(), p(), ...x.map(f => f())) }; draw(); };
      if (a.state === 'completed' || a.state === 'already' || a.state === 'paid' || a.state === 'part_refunded') return say('ok', () => L('Payment received. Thank you.', 'تم استلام الدفعة. شكراً لك.'), () => L('PayPal confirmed your payment. We will send you a receipt.', 'أكّد PayPal دفعتك، وسنرسل لك سند القبض.'), () => amount && el('p', {}, amount.cloneNode(true), ' · ', el('span', { class: 'amt' }, a.ref)), more);
      if (a.state === 'pending' || a.state === 'processing') return say('wait', () => L('PayPal is still processing your payment.', 'لا يزال PayPal يعالج الدفعة.'), () => L('You do not need to pay again. We will confirm as soon as it is complete.', 'لا حاجة إلى الدفع مرة أخرى. سنؤكد لك فور اكتمالها.'), more);
      if (a.state === 'refunded' || a.state === 'reversed') return say('wait', () => L('This payment was refunded.', 'تم رد مبلغ هذه الدفعة.'), () => L('Ask us if you have a question about it.', 'تواصل معنا إذا كان لديك استفسار.'), ask);
      if (a.state === 'review') return say('wait', () => L('We are checking this payment.', 'نراجع هذه الدفعة.'), () => L('Please do not pay again. We will contact you.', 'يُرجى عدم الدفع مرة أخرى وسنتواصل معك.'), more, ask);
      if (a.state === 'failed') return say('no', () => L('The payment did not go through.', 'لم تتم عملية الدفع.'), () => a.why === 'declined' ? L('The card or account was declined. Nothing was charged. You can try another way.', 'رُفضت البطاقة أو الحساب ولم يُخصم أي مبلغ. يمكنك تجربة وسيلة أخرى.') : L('Nothing was charged. You can try again.', 'لم يُخصم أي مبلغ. يمكنك المحاولة مرة أخرى.'), more, ask);
      if (a.state === 'expired' || a.state === 'revoked') return say('no', () => L('This link is no longer open.', 'لم يعد هذا الرابط متاحاً.'), () => L('Nothing was charged. Ask us for a new link.', 'لم يُخصم أي مبلغ. اطلب منا رابطاً جديداً.'), ask);
      if (a.status === 404) break;
      await new Promise(x => setTimeout(x, 1500 + 1000 * i));
      if (mine !== turn) return;
    }
    view = { show: () => one('wait', L('We do not have a confirmation yet.', 'لم يصلنا التأكيد بعد.'), L('If you paid, do not pay again: we check with PayPal and send you the result. If you did not finish, you can go back to the invoice.', 'إذا دفعت فلا تدفع مرة أخرى: سنتحقق مع PayPal ونرسل لك النتيجة. وإذا لم تكمل الدفع فيمكنك العودة إلى الفاتورة.'), more(), ask()) }; draw();
  }
  document.getElementById('lang').addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; box.set('pay-lang', lang); draw(); });
  addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TOKEN.test(t) && t !== token) { token = t; box.set('pay-token', t); view = null; note = null; draw(); load(); } });
  draw();
  if (q.get('r')) back(q.get('r')); else {
    if (q.get('c')) { note = () => el('p', { class: 'pay-note wait' }, L('You left PayPal before paying. Nothing was charged.', 'خرجت من PayPal قبل إتمام الدفع. لم يُخصم أي مبلغ.')); history.replaceState(null, '', location.pathname + (TOKEN.test(token) ? '#' + token : '')); }
    load();
  }
})();
