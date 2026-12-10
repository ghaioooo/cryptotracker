/* Supabase integration for GH Portfolio */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://txmrneuzhytialdosrzq.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SWuODawbJaYVE6IuIdGvpg_0Gjx3wen';

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('Supabase SDK did not load.');
    return;
  }

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.ghSupabase = db;

  let activeUserId = null;
  let authGate;

  function addAuthStyles() {
    const style = document.createElement('style');
    style.textContent = `
      body.auth-locked > :not(#ghAuthGate) { visibility:hidden !important; pointer-events:none !important; }
      #ghAuthGate{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;
        padding:20px;background:radial-gradient(ellipse at top,#122844 0%,#070b14 65%);font-family:'IBM Plex Sans Arabic',sans-serif}
      #ghAuthGate .auth-card{width:min(420px,100%);padding:30px;background:#0d1524;border:1px solid #1a2e4a;
        border-radius:18px;box-shadow:0 18px 60px rgba(0,0,0,.4);color:#dde6f5}
      #ghAuthGate h2{font-size:22px;margin-bottom:8px;color:#00d4ff}
      #ghAuthGate p{font-size:13px;color:#8ba0bd;line-height:1.7;margin-bottom:20px}
      #ghAuthGate label{display:block;font-size:12px;color:#9bb0ca;margin:12px 0 6px}
      #ghAuthGate input{width:100%;padding:12px;border-radius:9px;border:1px solid #29405e;background:#09111e;
        color:#fff;font:14px 'IBM Plex Sans Arabic',sans-serif;outline:none}
      #ghAuthGate input:focus{border-color:#00d4ff}
      #ghAuthGate button{width:100%;margin-top:18px;padding:12px;border:0;border-radius:9px;background:#087eaa;
        color:#fff;font:700 14px 'IBM Plex Sans Arabic',sans-serif;cursor:pointer}
      #ghAuthGate button:disabled{opacity:.55;cursor:wait}
      #ghAuthError{min-height:22px;margin-top:12px;color:#ff7188;font-size:12px}
      #ghAuthGate .auth-foot{font-size:11px;color:#607795;margin-top:14px;text-align:center}
      #ghSignOut{background:rgba(255,77,109,.12);border:1px solid rgba(255,77,109,.3);color:#ff7188}
      html.light-mode #ghAuthGate{background:radial-gradient(ellipse at top,#e5f1ff 0%,#f8f9fa 65%)}
      html.light-mode #ghAuthGate .auth-card{background:#fff;color:#1a1f36;border-color:#d4dce6}
      html.light-mode #ghAuthGate input{background:#f8fafc;color:#1a1f36;border-color:#d4dce6}
    `;
    style.textContent += "#ghAuthGate{background:radial-gradient(ellipse 55% 42% at 12% 8%,rgba(0,212,255,.13),transparent 72%),radial-gradient(ellipse 48% 40% at 88% 92%,rgba(125,91,255,.13),transparent 72%),#05070b;backdrop-filter:blur(18px)}#ghAuthGate .auth-card{width:min(440px,100%);padding:34px 32px 28px;background:linear-gradient(145deg,rgba(19,22,30,.98),rgba(12,14,20,.99));border:1px solid rgba(255,255,255,.1);border-radius:24px;box-shadow:0 28px 90px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,255,255,.04);animation:ghAuthEnter .5s cubic-bezier(.2,.8,.2,1) both}@keyframes ghAuthEnter{from{opacity:0;transform:translateY(15px) scale(.985)}to{opacity:1;transform:none}}#ghAuthGate h2{font-size:25px;text-align:center;letter-spacing:-.5px;color:#f7f8fc;margin-bottom:8px}#ghAuthGate p{font-size:13px;text-align:center;color:#8993a5;line-height:1.8;margin-bottom:26px}#ghAuthGate label{font-size:12px;font-weight:600;color:#c5ccda;margin:14px 0 8px}#ghAuthGate input{height:49px;padding:0 14px;border-radius:11px;border:1px solid #2a303c;background:rgba(6,8,13,.8);color:#f5f7fb;transition:border-color .2s,box-shadow .2s}#ghAuthGate input:focus{border-color:#8795ff;box-shadow:0 0 0 3px rgba(123,140,255,.13)}#ghAuthGate .auth-input-wrap{position:relative}#ghAuthGate .auth-input-wrap input{padding-left:48px;direction:ltr;text-align:left;letter-spacing:2px}#ghAuthGate .auth-eye{position:absolute;left:7px;top:50%;transform:translateY(-50%);width:35px;height:35px;margin:0;padding:0;display:grid;place-items:center;border:0;border-radius:8px;background:transparent;color:#8e98aa;cursor:pointer}#ghAuthGate .auth-eye svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}#ghAuthGate .auth-meta{display:flex;justify-content:flex-end;margin-top:10px}#ghAuthGate .auth-link{width:auto;margin:0;padding:0;background:none;color:#a6b1ff;font:600 12px 'IBM Plex Sans Arabic',sans-serif;text-decoration:none}#ghAuthGate .auth-submit{height:50px;margin-top:23px;border-radius:11px;background:#f5f6f8;color:#10131a;font-weight:700;box-shadow:0 7px 24px rgba(255,255,255,.08);transition:transform .18s,box-shadow .18s}#ghAuthGate .auth-submit:hover{transform:translateY(-1px);background:#fff;box-shadow:0 10px 28px rgba(255,255,255,.13)}#ghAuthGate .auth-divider{display:flex;align-items:center;gap:13px;margin:20px 0;color:#687184;font-size:11px}#ghAuthGate .auth-divider:before,#ghAuthGate .auth-divider:after{content:'';height:1px;flex:1;background:#252b36}#ghAuthGate .auth-secondary{height:46px;margin-top:0;border:1px solid #303744;border-radius:11px;background:rgba(255,255,255,.025);color:#dce1eb;font-size:12px}#ghAuthGate .auth-secondary:hover{background:rgba(255,255,255,.065);border-color:#505a6b}#ghAuthGate .auth-error-state{animation:ghAuthShake .38s ease}@keyframes ghAuthShake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}#ghAuthGate .auth-success-state{border-color:rgba(58,211,145,.7)!important;box-shadow:0 0 0 3px rgba(58,211,145,.08),0 28px 90px rgba(0,0,0,.58)!important}#ghAuthGate .auth-foot{font-size:10px;color:#657084;margin-top:20px;text-align:center}html.light-mode #ghAuthGate .auth-card{background:rgba(255,255,255,.97);color:#171b25;border-color:#e2e6ee;box-shadow:0 28px 80px rgba(20,30,55,.14)}html.light-mode #ghAuthGate h2{color:#171b25}html.light-mode #ghAuthGate p{color:#737d8f}html.light-mode #ghAuthGate label{color:#343d4d}html.light-mode #ghAuthGate input{background:#f8f9fc;color:#171b25;border-color:#dce1ea}html.light-mode #ghAuthGate .auth-secondary{background:#fff;color:#30394a;border-color:#dce1ea}@media(max-width:480px){#ghAuthGate{padding:14px}#ghAuthGate .auth-card{padding:27px 21px 23px;border-radius:20px}}@media(prefers-reduced-motion:reduce){#ghAuthGate .auth-card{animation:none}#ghAuthGate .auth-error-state{animation:none}}";
    document.head.appendChild(style);
  }

  function showAuthGate() {
    document.body.classList.add('auth-locked');
    authGate = document.createElement('div');
    authGate.id = 'ghAuthGate';
    authGate.innerHTML = `
      <form class="auth-card" id="ghLoginForm">
        <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:26px">
          <span style="display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#6ce7ff,#8d9bff);color:#061018;font:800 20px 'JetBrains Mono',monospace">₿</span>
          <span style="font:700 17px 'JetBrains Mono',monospace;letter-spacing:-.7px;color:inherit">CryptoTracker</span>
        </div>
        <h2>مرحباً بعودتك</h2>
        <p>سجّل الدخول لمتابعة محفظتك واستثماراتك بأمان.</p>
        <label for="ghLoginEmail">البريد الإلكتروني</label>
        <input id="ghLoginEmail" type="email" autocomplete="username" required placeholder="name@example.com" dir="ltr">
        <label for="ghLoginPassword">كلمة المرور</label>
        <div class="auth-input-wrap">
          <input id="ghLoginPassword" type="password" autocomplete="current-password" required placeholder="••••••••">
          <button class="auth-eye" id="ghTogglePassword" type="button" aria-label="إظهار كلمة المرور">
            <svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
        <div class="auth-meta"><button class="auth-link" id="ghForgotPassword" type="button">نسيت كلمة المرور؟</button></div>
        <button class="auth-submit" id="ghLoginButton" type="submit">تسجيل الدخول</button>
        <div class="auth-divider">أو</div>
        <button class="auth-secondary" id="ghEmailLink" type="button">إرسال رابط تسجيل الدخول إلى البريد</button>
        <div id="ghAuthError" role="alert" aria-live="polite"></div>
        <div class="auth-foot">التسجيل العام مغلق. الدخول للحسابات المصرّح بها فقط.</div>
      </form>`;
    document.body.appendChild(authGate);

    const form = document.getElementById('ghLoginForm');
    const passwordInput = document.getElementById('ghLoginPassword');
    const errorBox = document.getElementById('ghAuthError');
    const loginButton = document.getElementById('ghLoginButton');

    document.getElementById('ghTogglePassword').addEventListener('click', () => {
      const show = passwordInput.type === 'password';
      passwordInput.type = show ? 'text' : 'password';
      document.getElementById('ghTogglePassword').setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
      document.getElementById('ghTogglePassword').innerHTML = show
        ? '<svg viewBox="0 0 24 24"><path d="M3 3 21 21M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    });

    document.getElementById('ghForgotPassword').addEventListener('click', async () => {
      const email = document.getElementById('ghLoginEmail').value.trim();
      if (!email) { errorBox.textContent = 'أدخل بريدك الإلكتروني أولاً.'; return; }
      const forgot = document.getElementById('ghForgotPassword');
      forgot.disabled = true;
      errorBox.textContent = '';
      try {
        const redirectTo = location.origin + location.pathname + '?auth=recovery';
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        errorBox.style.color = '#54d6a0';
        errorBox.textContent = 'أرسلنا رابط استعادة كلمة المرور إلى بريدك الإلكتروني.';
      } catch (error) {
        errorBox.textContent = 'تعذّر إرسال رابط الاستعادة: ' + (error.message || 'حاول مجدداً');
        forgot.disabled = false;
      }
    });

    document.getElementById('ghEmailLink').addEventListener('click', async () => {
      const email = document.getElementById('ghLoginEmail').value.trim();
      if (!email) { errorBox.textContent = 'أدخل بريدك الإلكتروني أولاً.'; return; }
      const link = document.getElementById('ghEmailLink');
      link.disabled = true;
      errorBox.textContent = '';
      try {
        const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        errorBox.style.color = '#54d6a0';
        errorBox.textContent = 'تم إرسال رابط تسجيل الدخول. افحص بريدك الإلكتروني.';
      } catch (error) {
        errorBox.textContent = 'تعذّر إرسال رابط الدخول: ' + (error.message || 'حاول مجدداً');
        link.disabled = false;
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = document.getElementById('ghLoginButton');
      const errorBox = document.getElementById('ghAuthError');
      const card = document.getElementById('ghLoginForm');
      card.classList.remove('auth-error-state','auth-success-state');
      button.disabled = true;
      button.textContent = 'جارٍ التحقق...';
      errorBox.textContent = '';
      const email = document.getElementById('ghLoginEmail').value.trim();
      const password = document.getElementById('ghLoginPassword').value;
      try {
        const { data, error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        card.classList.add('auth-success-state');
        button.innerHTML = 'مرحباً بعودتك ✓';
        setTimeout(() => enterApp(data.user), 650);
      } catch (error) {
        card.classList.add('auth-error-state');
        errorBox.textContent = 'تعذّر تسجيل الدخول: ' + (error.message || 'تحقق من الاتصال وحاول مجدداً');
        button.disabled = false;
        button.textContent = 'تسجيل الدخول';
        setTimeout(() => card.classList.remove('auth-error-state'), 450);
      }
    });
  }

  function addSignOutButton(user) {
    const row = document.querySelector('.hdr .btn-row');
    if (!row || document.getElementById('ghSignOut')) return;

    const accountBox = document.createElement('div');
    accountBox.id = 'ghAccountBox';

    const actions = document.createElement('div');
    actions.id = 'ghAccountActions';

    const priceButton = document.getElementById('priceBtn');
    const themeButton = document.getElementById('themeBtn');
    if (priceButton) actions.append(priceButton);
    if (themeButton) actions.append(themeButton);

    const bell = document.createElement('button');
    bell.id = 'ghNotificationBell';
    bell.type = 'button';
    bell.title = 'الإشعارات';
    bell.setAttribute('aria-label', 'فتح الإشعارات');
    bell.setAttribute('aria-expanded', 'false');
    bell.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"></path><path d="M10 21h4"></path></svg><span class="gh-bell-count" id="ghNotificationUnreadCount">0</span>';

    const notificationPanel = document.createElement('section');
    notificationPanel.id = 'ghNotificationPanel';
    notificationPanel.setAttribute('aria-label', 'مركز الإشعارات');
    notificationPanel.innerHTML = '<div class="gh-notif-head"><div><div class="gh-notif-title">الإشعارات</div><div class="gh-notif-count" id="ghNotificationSummary">جارٍ تحميل الإشعارات...</div></div><div class="gh-notif-actions"><button type="button" data-notification-action="read-all">تحديد الكل كمقروء</button><button type="button" data-notification-action="clear-all">تنظيف الكل</button></div></div><div class="gh-notif-list" id="ghNotificationList"><div class="gh-notif-empty">جارٍ التحميل...</div></div>';

    bell.addEventListener('click', () => {
      const isOpen = notificationPanel.classList.toggle('open');
      bell.setAttribute('aria-expanded', String(isOpen));
      if (isOpen && typeof window.refreshNotificationCenter === 'function') window.refreshNotificationCenter();
    });
    document.addEventListener('click', event => {
      if (!accountBox.contains(event.target)) {
        notificationPanel.classList.remove('open');
        bell.setAttribute('aria-expanded', 'false');
      }
    });

    const button = document.createElement('button');
    button.id = 'ghSignOut';
    button.className = 'btn';
    button.type = 'button';
    button.textContent = 'تسجيل الخروج';

    const emailLabel = document.createElement('span');
    emailLabel.id = 'ghUserEmail';
    emailLabel.textContent = user.email || 'حساب مسجل';
    emailLabel.title = user.email || '';
    emailLabel.style.cssText = 'display:block;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;line-height:1.3;color:var(--mut);direction:ltr;text-align:center';

    button.addEventListener('click', async () => {
      button.disabled = true;
      const { error } = await db.auth.signOut();
      if (error) {
        button.disabled = false;
        setStatus('err', 'تعذّر تسجيل الخروج: ' + error.message);
      } else {
        location.reload();
      }
    });

    actions.append(bell, button, notificationPanel);
    accountBox.append(actions, emailLabel);
    row.append(accountBox);
  }

  function derivePortfolio(transactions, metadataRows) {
    const ordered = [...transactions].sort((a, b) => {
      const legacyA = String(a.notes || '').startsWith('Imported from crypto plan 2026');
      const legacyB = String(b.notes || '').startsWith('Imported from crypto plan 2026');
      if (legacyA !== legacyB) return legacyA ? -1 : 1;
      if (legacyA && legacyB) {
        const rowA = Number((a.notes || '').match(/row (\d+)/i)?.[1] || 0);
        const rowB = Number((b.notes || '').match(/row (\d+)/i)?.[1] || 0);
        return rowA - rowB;
      }
      if (!a.executed_at) return -1;
      if (!b.executed_at) return 1;
      return new Date(a.executed_at) - new Date(b.executed_at) ||
        String(a.created_at).localeCompare(String(b.created_at));
    });
    const ledger = new Map();
    for (const tx of ordered) {
      const symbol = String(tx.symbol || '').toUpperCase();
      if (!symbol) continue;
      if (!ledger.has(symbol)) ledger.set(symbol, { qty: 0, cost: 0, realized: 0, count: 0 });
      const item = ledger.get(symbol), qty = Number(tx.quantity);
      const gross = Number(tx.price_usdt) * qty, fee = Number(tx.fee_usdt || 0);
      if (!(qty > 0) || !(Number(tx.price_usdt) > 0)) throw new Error('بيانات صفقة غير صالحة للعملة ' + symbol);
      if (tx.side === 'buy') {
        item.qty += qty;
        item.cost += gross + fee;
      } else if (tx.side === 'sell') {
        const avg = item.qty > 0 ? item.cost / item.qty : 0;
        if (qty > item.qty + 1e-10) throw new Error('كمية البيع تتجاوز الرصيد المتاح للعملة ' + symbol);
        item.realized += gross - fee - (avg * qty);
        item.qty = Math.max(0, item.qty - qty);
        item.cost = Math.max(0, item.cost - avg * qty);
      }
      item.count++;
    }
    const metadata = new Map(metadataRows.map(row => [String(row.symbol).toUpperCase(), row]));
    const holdings = [...ledger.entries()].filter(([,v]) => v.qty > 1e-12).map(([sym,v]) => {
      const m = metadata.get(sym) || {};
      return {
        sym, id:m.coin_id || (typeof BN !== 'undefined' ? BN[sym] : null) || sym+'USDT',
        color:m.color || (typeof COLORS !== 'undefined' ? COLORS[sym] : null) || '#888',
        qty:v.qty, inv:v.cost, avg:v.qty>0?v.cost/v.qty:0,
        sector:m.sector || '—', realizedPL:v.realized, transactionCount:v.count
      };
    });
    // Keep realized P/L from fully closed positions as well as currently open ones.
    holdings.realizedPLTotal = [...ledger.values()].reduce((sum, item) => sum + item.realized, 0);
    return holdings;
  }

  function formatNumber(value, maximumFractionDigits = 12, minimumFractionDigits = 0) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    return number.toLocaleString('en-US', {
      minimumFractionDigits,
      maximumFractionDigits
    });
  }

  function formatCoinQty(value) {
    return formatNumber(value, 12);
  }

  // Keep thousands separators in editable price/quantity/fee fields without
  // changing the numeric value stored in the database.
  function parseFormattedNumber(value) {
    const parsed = Number(String(value == null ? '' : value).replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function formatEditableNumber(input) {
    if (!input) return;
    const original = input.value;
    const cursor = input.selectionStart == null ? original.length : input.selectionStart;
    const beforeCursor = original.slice(0, cursor);
    const cleanBefore = beforeCursor.replace(/,/g, '');
    let clean = original.replace(/,/g, '').replace(/[^0-9.]/g, '');
    const firstDot = clean.indexOf('.');
    if (firstDot !== -1) {
      clean = clean.slice(0, firstDot + 1) + clean.slice(firstDot + 1).replace(/\./g, '');
    }
    const parts = clean.split('.');
    const integer = parts[0] || '';
    const decimal = parts.length > 1 ? '.' + parts.slice(1).join('') : '';
    const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const formatted = grouped + decimal;
    if (formatted !== original) {
      const digitsBefore = cleanBefore.replace(/[^0-9]/g, '').length;
      input.value = formatted;
      let nextCursor = 0, digitsSeen = 0;
      while (nextCursor < formatted.length && digitsSeen < digitsBefore) {
        if (/\d/.test(formatted[nextCursor])) digitsSeen++;
        nextCursor++;
      }
      if (cleanBefore.includes('.')) {
        const dotPosition = formatted.indexOf('.');
        if (dotPosition >= 0 && cursor > original.indexOf('.')) nextCursor = Math.max(nextCursor, dotPosition + 1);
      }
      try { input.setSelectionRange(nextCursor, nextCursor); } catch (_) {}
    }
  }

  function bindThousandsFormatting() {
    ['txPrice', 'txQuantity', 'txFee'].forEach(id => {
      const input = document.getElementById(id);
      if (!input || input.dataset.groupingBound === 'true') return;
      input.dataset.groupingBound = 'true';
      input.addEventListener('input', () => formatEditableNumber(input));
      input.addEventListener('blur', () => formatEditableNumber(input));
    });
  }

  function updateCoinSuggestions() {
    const input = document.getElementById('txSymbol');
    const list = document.getElementById('txCoinSuggestions');
    const balance = document.getElementById('txCoinBalance');
    if (!input || !list || !balance) return;

    const current = Array.isArray(coins) ? coins.filter(c => Number(c.qty) > 1e-12) : [];
    list.innerHTML = current
      .slice()
      .sort((a, b) => a.sym.localeCompare(b.sym))
      .map(c => {
        const option = document.createElement('option');
        option.value = c.sym;
        option.label = 'الرصيد: ' + formatCoinQty(c.qty) + ' ' + c.sym;
        return option;
      })
      .reduce((html, option) => html + option.outerHTML, '');

    const symbol = input.value.trim().toUpperCase();
    const holding = current.find(c => c.sym.toUpperCase() === symbol);
    if (holding) {
      balance.textContent = 'الرصيد الحالي: ' + formatCoinQty(holding.qty) + ' ' + holding.sym;
      balance.style.color = 'var(--g)';
    } else if (symbol) {
      balance.textContent = 'لا يوجد رصيد حالي لهذه العملة — يمكنك شراؤها';
      balance.style.color = 'var(--mut)';
    } else {
      balance.textContent = 'ابدأ بكتابة رمز العملة لعرض الاقتراحات ورصيدك';
      balance.style.color = 'var(--c)';
    }
  }

  function bindCoinAutocomplete() {
    const input = document.getElementById('txSymbol');
    const side = document.getElementById('txSide');
    if (!input || input.dataset.autocompleteBound === 'true') return;
    input.dataset.autocompleteBound = 'true';
    input.addEventListener('input', updateCoinSuggestions);
    input.addEventListener('change', updateCoinSuggestions);
    if (side) side.addEventListener('change', updateCoinSuggestions);
    updateCoinSuggestions();
  }

  // Escape untrusted text before inserting it into transaction history HTML.
  function safe(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  let editingTransactionId = null;

  function transactionPayloadFromForm() {
    const side=document.getElementById('txSide').value;
    const symbol=document.getElementById('txSymbol').value.trim().toUpperCase();
    const date=document.getElementById('txDate').value;
    const price=parseFormattedNumber(document.getElementById('txPrice').value);
    const quantity=parseFormattedNumber(document.getElementById('txQuantity').value);
    const fee=parseFormattedNumber(document.getElementById('txFee').value||0);
    const notes=document.getElementById('txNotes').value.trim();
    if(notes.startsWith('Imported from crypto plan 2026')) throw new Error('هذه العبارة محجوزة لصفقات الاستيراد التاريخية');
    if(!activeUserId||!date||! /^[A-Z0-9]{1,20}$/.test(symbol)||!(price>0)||!(quantity>0)||fee<0) {
      throw new Error('تحقق من القيم المدخلة');
    }
    if(date<'2026-12-05') throw new Error('تاريخ الصفقة يجب أن يكون 5 ديسمبر 2026 أو بعده');
    return {
      symbol, coin_id:(typeof BN!=='undefined'?BN[symbol]:null), side,
      executed_at:new Date(date+'T12:00:00').toISOString(),
      price_usdt:price, quantity, fee_amount:fee, fee_asset:'USDT',
      fee_usdt:fee, notes
    };
  }


  function previewMoney(value, digits = 2) {
    return Number(value || 0).toLocaleString('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function renderTransactionPreview() {
    const panel = document.getElementById('txPreview');
    const content = document.getElementById('txPreviewContent');
    if (!panel || !content) return;
    const symbol = String(document.getElementById('txSymbol')?.value || '').trim().toUpperCase();
    const side = document.getElementById('txSide')?.value || 'buy';
    const date = document.getElementById('txDate')?.value || '';
    const price = parseFormattedNumber(document.getElementById('txPrice')?.value);
    const quantity = parseFormattedNumber(document.getElementById('txQuantity')?.value);
    const feeRaw = document.getElementById('txFee')?.value;
    const fee = feeRaw === '' ? 0 : parseFormattedNumber(feeRaw);
    if (!symbol || !/^[A-Z0-9]{1,20}$/.test(symbol) || !(price > 0) ||
        !(quantity > 0) || !(fee >= 0) || !Number.isFinite(fee)) {
      panel.hidden = true;
      content.innerHTML = '';
      return;
    }

    panel.hidden = false;
    if (editingTransactionId) {
      content.innerHTML = '<div class="tx-preview-note">أنت تعدّل صفقة موجودة. لا أعرض أرقاماً تقديرية هنا حتى لا أعطيك متوسطاً أو رصيداً مضللاً؛ لأن تعديل صفقة سابقة قد يؤثر في الصفقات التي جاءت بعدها. سيُعاد فحص كامل سجل العملة والسيولة عند الحفظ.</div>';
      return;
    }

    const gross = price * quantity;
    const latestTradeDate = (transactionHistoryRows || [])
      .filter(tx => String(tx.symbol || '').toUpperCase() === symbol && tx.executed_at)
      .reduce((latest, tx) => {
        const tradeDate = String(tx.executed_at).slice(0, 10);
        return tradeDate > latest ? tradeDate : latest;
      }, '');
    if (date && latestTradeDate && date < latestTradeDate) {
      panel.hidden = false;
      content.innerHTML = '<div class="tx-preview-note warning">تاريخ الصفقة أقدم من آخر صفقة مسجلة لهذه العملة (' +
        latestTradeDate + '). لا يمكن استخدام الرصيد الحالي لحساب متوسط تاريخي دقيق؛ سيتم التحقق من كامل التسلسل عند الحفظ.</div>';
      return;
    }
    if (side === 'sell' && fee > gross) {
      panel.hidden = false;
      content.innerHTML = '<div class="tx-preview-note warning">رسوم البيع أكبر من قيمة الصفقة. خفّض الرسوم؛ لأن صافي البيع سيصبح سالباً.</div>';
      return;
    }
    const holding = (Array.isArray(coins) ? coins : []).find(item => String(item.sym).toUpperCase() === symbol);
    const currentQty = Number(holding?.qty || 0);
    const currentCost = Number(holding?.inv || 0);
    const average = currentQty > 0 ? currentCost / currentQty : 0;
    const cash = Number(window.cashBalanceValue);
    const cashKnown = Number.isFinite(cash);
    const parts = [];
    const item = (label, value, tone = '') => parts.push(
      '<div class="tx-preview-item"><div class="tx-preview-label">' + label +
      '</div><div class="tx-preview-value ' + tone + '">' + value + '</div></div>'
    );
    item('قيمة الصفقة قبل الرسوم', previewMoney(gross) + ' USDT');
    item('الرسوم', previewMoney(fee) + ' USDT');
    if (side === 'buy') {
      const total = gross + fee;
      const nextQty = currentQty + quantity;
      const nextCost = currentCost + total;
      const nextAverage = nextQty > 0 ? nextCost / nextQty : 0;
      item('إجمالي المبلغ المطلوب', previewMoney(total) + ' USDT');
      item('الرصيد بعد الشراء', previewMoney(nextQty, 8) + ' ' + symbol);
      item('متوسط الشراء الجديد', previewMoney(nextAverage, 8) + ' USDT', 'positive');
      item('إجمالي تكلفة العملة بعد الشراء', previewMoney(nextCost) + ' USDT');
      if (cashKnown) {
        const afterCash = cash - total;
        item('السيولة المتبقية', previewMoney(afterCash) + ' USDT', afterCash < -1e-8 ? 'negative' : 'positive');
        if (afterCash < -1e-8) parts.push('<div class="tx-preview-note warning">تنبيه: السيولة الحالية لا تكفي لهذه الصفقة. لن يسمح النظام بحفظها ما لم يتوفر رصيد كافٍ.</div>');
      }
    } else {
      const net = gross - fee;
      if (quantity > currentQty + 1e-10) {
        parts.push('<div class="tx-preview-note warning">كمية البيع أكبر من رصيدك الحالي (' +
          previewMoney(currentQty, 8) + ' ' + symbol + '). لا يمكن حفظ هذه الصفقة.</div>');
        item('الرصيد الحالي', previewMoney(currentQty, 8) + ' ' + symbol);
      } else {
        const realized = net - average * quantity;
        const remainingQty = Math.max(0, currentQty - quantity);
        const remainingCost = Math.max(0, currentCost - average * quantity);
        item('صافي مبلغ البيع بعد الرسوم', previewMoney(net) + ' USDT');
        item('الربح / الخسارة المحققة', (realized >= 0 ? '+' : '') + previewMoney(realized) + ' USDT', realized >= 0 ? 'positive' : 'negative');
        item('الكمية المتبقية', previewMoney(remainingQty, 8) + ' ' + symbol);
        item('تكلفة الكمية المتبقية', previewMoney(remainingCost) + ' USDT');
      }
      if (cashKnown) item('السيولة بعد البيع', previewMoney(cash + net) + ' USDT', 'positive');
    }
    parts.push('<div class="tx-preview-note">الحساب تقديري باستخدام متوسط التكلفة المتحرك والرسوم المدخلة. لا تُسجّل أي بيانات في قاعدة البيانات إلا بعد الضغط على «حفظ الصفقة».</div>');
    content.innerHTML = parts.join('');
  }

  function bindTransactionPreview() {
    ['txSide', 'txSymbol', 'txDate', 'txPrice', 'txQuantity', 'txFee'].forEach(id => {
      const input = document.getElementById(id);
      if (input && input.dataset.previewBound !== 'true') {
        input.dataset.previewBound = 'true';
        input.addEventListener('input', renderTransactionPreview);
        input.addEventListener('change', renderTransactionPreview);
        if (id === 'txSymbol') {
          input.addEventListener('input', () => {
            if (typeof window.updateTransactionMarketPrice === 'function') window.updateTransactionMarketPrice();
          });
          input.addEventListener('change', () => {
            if (typeof window.updateTransactionMarketPrice === 'function') window.updateTransactionMarketPrice();
            if (typeof window.fetchPrices === 'function') window.fetchPrices();
          });
        }
      }
    });
    renderTransactionPreview();
    if (typeof window.updateTransactionMarketPrice === 'function') window.updateTransactionMarketPrice();
  }
  window.renderTransactionPreview = renderTransactionPreview;

  function resetTransactionEditor() {
    editingTransactionId = null;
    const form=document.getElementById('transactionForm');
    form.reset();
    document.getElementById('txFee').value='0';
    document.getElementById('txSubmit').textContent='حفظ الصفقة';
    document.getElementById('txCancelEdit').style.display='none';
    document.getElementById('txMessage').textContent='';
    renderTransactionPreview();
  }

  window.resetTransactionEditor=resetTransactionEditor;

  const TX_FILTER_STORAGE_KEY = 'cryptotracker:transaction-date-filter:v1';
  const TX_FILTER_MODES = new Set(['all','today','7','30','month','custom']);

  function validFilterDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(new Date(value + 'T00:00:00').getTime());
  }

  function restoreTransactionDateFilter() {
    try {
      const saved = JSON.parse(localStorage.getItem(TX_FILTER_STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return;
      const preset = document.getElementById('txDatePreset');
      const from = document.getElementById('txDateFrom');
      const to = document.getElementById('txDateTo');
      if (!preset || !TX_FILTER_MODES.has(saved.mode)) return;
      preset.value = saved.mode;
      if (from) from.value = validFilterDate(saved.from) ? saved.from : '';
      if (to) to.value = validFilterDate(saved.to) ? saved.to : '';
    } catch (error) {
      console.warn('Could not restore transaction date filter:', error);
    }
  }

  function saveTransactionDateFilter() {
    try {
      const preset = document.getElementById('txDatePreset');
      const from = document.getElementById('txDateFrom');
      const to = document.getElementById('txDateTo');
      if (!preset || !TX_FILTER_MODES.has(preset.value)) return;
      localStorage.setItem(TX_FILTER_STORAGE_KEY, JSON.stringify({
        mode: preset.value,
        from: validFilterDate(from?.value) ? from.value : '',
        to: validFilterDate(to?.value) ? to.value : ''
      }));
    } catch (error) {
      console.warn('Could not save transaction date filter:', error);
    }
  }

  let transactionHistoryRows = [];

  function renderTransactionHistory(rows) {
    const body=document.getElementById('transactionsBody');
    if(!body)return;
    body.innerHTML=(rows||[]).map(tx=>{
      const isOpening=String(tx.notes||'').startsWith('Imported from crypto plan 2026');
      const date=tx.executed_at?new Date(tx.executed_at).toLocaleDateString('en-CA'):'رصيد افتتاحي';
      const side=tx.side==='buy'?'شراء':'بيع';
      const actions=isOpening
        ? '<span title="صفقة رصيد افتتاحي مستورد؛ لا يمكن تعديلها من هذه الواجهة" style="color:var(--mut)">رصيد افتتاحي</span>'
        : `<button type="button" class="btn btn-file" style="padding:5px 8px" onclick="editTransaction('${tx.id}')">تعديل</button> <button type="button" class="btn" style="padding:5px 8px;background:rgba(255,77,109,.12);color:var(--r)" onclick="deleteTransaction('${tx.id}')">حذف</button>`;
      return `<tr><td>${date}</td><td>${side}</td><td>${safe(tx.symbol)}</td><td>${formatNumber(tx.price_usdt, 12)}</td><td>${formatNumber(tx.quantity, 12)}</td><td>${formatNumber(tx.gross_usdt, 2, 2)}</td><td>${formatNumber(tx.fee_usdt || 0, 4)}</td><td>${safe(tx.notes||'')}</td><td>${actions}</td></tr>`;
    }).join('')||'<tr><td colspan="9">لا توجد صفقات ضمن الفترة المحددة.</td></tr>';
    const count=document.getElementById('txDateCount');
    if(count)count.textContent='عدد الصفقات: '+(rows||[]).length+' / '+transactionHistoryRows.length;
  }

  function filterTransactionHistory() {
    const preset=document.getElementById('txDatePreset');
    if(!preset)return;
    const mode=preset.value;
    saveTransactionDateFilter();
    const fromInput=document.getElementById('txDateFrom');
    const toInput=document.getElementById('txDateTo');
    document.querySelectorAll('.tx-custom-date').forEach(el=>el.style.display=mode==='custom'?'block':'none');
    const now=new Date();
    const today=now.toLocaleDateString('en-CA');
    let from='',to=today;
    if(mode==='today')from=today;
    else if(mode==='7'||mode==='30'){
      const start=new Date(now);
      start.setDate(start.getDate()-Number(mode)+1);
      from=start.toLocaleDateString('en-CA');
    }else if(mode==='month'){
      from=new Date(now.getFullYear(),now.getMonth(),1).toLocaleDateString('en-CA');
    }else if(mode==='custom'){
      from=fromInput.value;
      to=toInput.value||'9999-12-31';
    }
    let rows=transactionHistoryRows;
    if(mode!=='all'){
      rows=rows.filter(tx=>{
        if(!tx.executed_at)return false;
        const day=new Date(tx.executed_at).toLocaleDateString('en-CA');
        return (!from||day>=from)&&(!to||day<=to);
      });
    }
    renderTransactionHistory(rows);
  }
  window.filterTransactionHistory=filterTransactionHistory;

  function resetTransactionDateFilter(){
    const preset=document.getElementById('txDatePreset');
    if(preset)preset.value='all';
    const from=document.getElementById('txDateFrom'),to=document.getElementById('txDateTo');
    if(from)from.value='';
    if(to)to.value='';
    filterTransactionHistory();
  }
  window.resetTransactionDateFilter=resetTransactionDateFilter;

  async function loadTransactions() {
    const body=document.getElementById('transactionsBody');
    if(!body||!activeUserId)return;
    const {data,error}=await db.from('portfolio_transactions').select('*').eq('user_id',activeUserId).order('executed_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false});
    if(error)throw error;
    transactionHistoryRows=data||[];
    filterTransactionHistory();
  }

  function cashMovementForTransaction(tx) {
    if (!tx || String(tx.notes || '').startsWith('Imported from crypto plan 2026')) return 0;
    const gross = Number(tx.price_usdt) * Number(tx.quantity);
    const fee = Number(tx.fee_usdt || 0);
    return tx.side === 'buy' ? -(gross + fee) : tx.side === 'sell' ? gross - fee : 0;
  }

  async function getCashLedgerBalance(ensureOpening = false) {
    if (!activeUserId) throw new Error('لا يوجد مستخدم مسجل');
    let { data, error } = await db.from('cash_ledger').select('amount,entry_type').eq('user_id', activeUserId);
    if (error) throw error;
    if (ensureOpening && !(data || []).some(row => row.entry_type === 'opening')) {
      const { error: openingError } = await db.from('cash_ledger').insert({
        user_id: activeUserId, entry_type: 'opening', amount: 88,
        notes: 'الرصيد الفعلي عند تفعيل سجل السيولة'
      });
      if (openingError && openingError.code !== '23505') throw openingError;
      const refreshed = await db.from('cash_ledger').select('amount,entry_type').eq('user_id', activeUserId);
      if (refreshed.error) throw refreshed.error;
      data = refreshed.data || [];
    }
    return (data || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  }

  async function loadCashBalance() {
    const balance = await getCashLedgerBalance(true);
    window.cashBalanceValue = balance;
    const element = document.getElementById('cashBalance');
    if (element) {
      element.textContent = balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
      element.style.color = balance < 0 ? 'var(--r)' : 'var(--g)';
    }
    if (typeof window.refreshIqdDisplay === 'function') window.refreshIqdDisplay();
    return balance;
  }

  const currencyPreferences = { usdIqdRate: null, showIqd: true, featuredCoinSymbol: "BTC", updatedAt: null };

  function publishCurrencyPreferences() {
    window.cryptoTrackerCurrency = {
      usdIqdRate: currencyPreferences.usdIqdRate,
      showIqd: currencyPreferences.showIqd,
      updatedAt: currencyPreferences.updatedAt
    };
    window.cryptoTrackerPreferences = { featuredCoinSymbol: currencyPreferences.featuredCoinSymbol };
    if (typeof window.refreshIqdDisplay === 'function') window.refreshIqdDisplay();
  }

  async function loadUserPreferences() {
    const { data, error } = await db.from('user_preferences')
      .select('usd_iqd_rate,show_iqd,featured_coin_symbol,updated_at')
      .eq('user_id', activeUserId).maybeSingle();
    if (error) throw error;

    currencyPreferences.usdIqdRate = data?.usd_iqd_rate == null ? null : Number(data.usd_iqd_rate);
    currencyPreferences.showIqd = data?.show_iqd !== false;
    currencyPreferences.featuredCoinSymbol = String(data?.featured_coin_symbol || "BTC").toUpperCase();
    currencyPreferences.updatedAt = data?.updated_at || null;

    const rateInput = document.getElementById('usdIqdRateInput');
    const toggle = document.getElementById('showIqdToggle');
    const featuredSelect = document.getElementById("featuredCoinSelect");
    if (featuredSelect) featuredSelect.value = currencyPreferences.featuredCoinSymbol;
    const message = document.getElementById('currencySettingsMessage');
    if (rateInput) rateInput.value = currencyPreferences.usdIqdRate || '';
    if (toggle) toggle.checked = currencyPreferences.showIqd;
    if (message) message.textContent = currencyPreferences.usdIqdRate
      ? 'سعر الصرف المحفوظ: 1 USD = ' + currencyPreferences.usdIqdRate.toLocaleString('en-US') + ' IQD'
      : 'أدخل سعر الصرف ثم احفظه لبدء عرض القيم بالدينار.';
    publishCurrencyPreferences();
  }

  async function persistUserPreferences() {
    const { error } = await db.from('user_preferences').upsert({
      user_id: activeUserId,
      usd_iqd_rate: currencyPreferences.usdIqdRate,
      show_iqd: currencyPreferences.showIqd,
      featured_coin_symbol: currencyPreferences.featuredCoinSymbol,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' });
    if (error) throw error;
    currencyPreferences.updatedAt = new Date().toISOString();
    publishCurrencyPreferences();
  }

  function refreshIqdReportIfActive() {
    const activeTab = document.querySelector('.report-tab.active');
    if (activeTab?.getAttribute('onclick') === "showReport('iqd')" &&
        typeof window.generateIqdReport === 'function') window.generateIqdReport();
  }

  async function saveUsdIqdRate() {
    if (!activeUserId) return;
    const input = document.getElementById('usdIqdRateInput');
    const message = document.getElementById('currencySettingsMessage');
    const rate = Number(String(input?.value || '').replace(/,/g, '').trim());
    if (!(rate > 0) || !Number.isFinite(rate)) {
      if (message) message.textContent = 'أدخل سعر صرف صحيحاً أكبر من صفر.';
      return;
    }
    const previousRate = currencyPreferences.usdIqdRate;
    try {
      currencyPreferences.usdIqdRate = rate;
      await persistUserPreferences();
      if (message) message.textContent = 'تم حفظ سعر الصرف: 1 USD = ' + rate.toLocaleString('en-US') + ' IQD';
      refreshIqdReportIfActive();
    } catch (error) {
      currencyPreferences.usdIqdRate = previousRate;
      if (input) input.value = previousRate || '';
      publishCurrencyPreferences();
      if (message) message.textContent = 'تعذّر حفظ سعر الصرف: ' + error.message;
    }
  }
  window.saveUsdIqdRate = saveUsdIqdRate;

  async function toggleIqdDisplay(show) {
    if (!activeUserId) return;
    const previous = currencyPreferences.showIqd;
    currencyPreferences.showIqd = !!show;
    publishCurrencyPreferences();
    const message = document.getElementById('currencySettingsMessage');
    try {
      await persistUserPreferences();
      if (message) message.textContent = currencyPreferences.showIqd
        ? 'تم تفعيل عرض القيم بالدينار.'
        : 'تم إخفاء القيم بالدينار. تبقى جميع الحسابات بالدولار كما هي.';
      refreshIqdReportIfActive();
    } catch (error) {
      currencyPreferences.showIqd = previous;
      const toggle = document.getElementById('showIqdToggle');
      if (toggle) toggle.checked = previous;
      publishCurrencyPreferences();
      if (message) message.textContent = 'تعذّر حفظ الإعداد: ' + error.message;
    }
  }
  window.toggleIqdDisplay = toggleIqdDisplay;

  async function saveFeaturedCoin(symbol) {
    if (!activeUserId) return;
    const allowed = new Set(["BTC","ETH","SOL","BNB","XRP","ADA","LINK","DOT","AVAX","ARB","OP","APT","SUI","ATOM","FET","GALA","SEI","VET","ONDO","PYR","USDT"]);
    const next = String(symbol || "").toUpperCase();
    const message = document.getElementById("currencySettingsMessage");
    if (!allowed.has(next)) { if(message) message.textContent = "العملة المختارة غير مدعومة."; return; }
    const previous = currencyPreferences.featuredCoinSymbol;
    currencyPreferences.featuredCoinSymbol = next;
    publishCurrencyPreferences();
    const select = document.getElementById("featuredCoinSelect");
    if (select) select.value = next;
    if (typeof window.updateFeaturedCoinCard === "function") window.updateFeaturedCoinCard();
    try {
      await persistUserPreferences();
      if (message) message.textContent = "تم حفظ العملة المفضلة: " + next;
      if (typeof window.fetchPrices === "function") await window.fetchPrices();
    } catch (error) {
      currencyPreferences.featuredCoinSymbol = previous;
      if (select) select.value = previous;
      publishCurrencyPreferences();
      if (typeof window.updateFeaturedCoinCard === "function") window.updateFeaturedCoinCard();
      if (message) message.textContent = "تعذّر حفظ العملة المفضلة: " + error.message;
    }
  }
  window.saveFeaturedCoin = saveFeaturedCoin;

  async function addCashMovement(type) {
    if (!['deposit', 'withdrawal'].includes(type) || !activeUserId) return;
    const label = type === 'deposit' ? 'الإيداع' : 'السحب';
    const rawAmount = prompt('أدخل مبلغ ' + label + ' بعملة USDT:');
    if (rawAmount === null) return;
    const amount = parseFormattedNumber(rawAmount);
    if (!(amount > 0) || !Number.isFinite(amount)) {
      alert('أدخل مبلغاً صحيحاً أكبر من صفر');
      return;
    }
    const note = prompt('ملاحظة (اختياري):') || '';
    try {
      const balance = await getCashLedgerBalance(true);
      if (type === 'withdrawal' && amount > balance + 1e-8) {
        alert('رصيد USDT غير كافٍ. المتاح: ' + balance.toFixed(2) + ' USDT');
        return;
      }
      const { error } = await db.from('cash_ledger').insert({
        user_id: activeUserId,
        entry_type: type,
        amount: type === 'deposit' ? amount : -amount,
        notes: note.trim() || (type === 'deposit' ? 'إيداع يدوي' : 'سحب يدوي')
      });
      if (error) throw error;
      await loadCashBalance();
    } catch (error) {
      alert('تعذّر تسجيل الحركة: ' + error.message);
    }
  }
  window.addCashMovement = addCashMovement;

  async function editTransaction(id) {
    const {data:tx,error}=await db.from('portfolio_transactions').select('*').eq('id',id).eq('user_id',activeUserId).single();
    if(error){setStatus('err','تعذّر فتح الصفقة: '+error.message);return;}
    if(String(tx.notes||'').startsWith('Imported from crypto plan 2026')) {
      setStatus('err','صفقات الرصيد الافتتاحي المستوردة محمية من التعديل والحذف');return;
    }
    editingTransactionId=id;
    document.getElementById('txSide').value=tx.side;
    document.getElementById('txSymbol').value=tx.symbol;
    document.getElementById('txDate').value=tx.executed_at?new Date(tx.executed_at).toLocaleDateString('en-CA'):'';
    document.getElementById('txPrice').value=formatNumber(tx.price_usdt, 12);
    document.getElementById('txQuantity').value=formatNumber(tx.quantity, 12);
    document.getElementById('txFee').value=formatNumber(tx.fee_usdt||0, 12);
    document.getElementById('txNotes').value=tx.notes||'';
    document.getElementById('txSubmit').textContent='حفظ التعديلات';
    document.getElementById('txCancelEdit').style.display='inline-flex';
    document.getElementById('txMessage').textContent='تعديل الصفقة المحددة — سيتم فحص أثرها على كامل سجل العملة';
    updateCoinSuggestions();
    renderTransactionPreview();
    if (typeof window.updateTransactionMarketPrice === 'function') window.updateTransactionMarketPrice();
    if (typeof window.fetchPrices === 'function') await window.fetchPrices();
    document.getElementById('transactionForm').scrollIntoView({behavior:'smooth',block:'start'});
  }
  window.editTransaction=editTransaction;

  async function deleteTransaction(id) {
    if(!confirm('هل أنت متأكد من حذف هذه الصفقة؟ سيتم إعادة احتساب رصيد العملة ومتوسط التكلفة والأرباح.')) return;
    const {data:all,error:fetchError}=await db.from('portfolio_transactions').select('*').eq('user_id',activeUserId);
    if(fetchError){setStatus('err','تعذّر فحص سجل الصفقات: '+fetchError.message);return;}
    const target=all.find(tx=>tx.id===id);
    if(!target)return;
    if(String(target.notes||'').startsWith('Imported from crypto plan 2026')) {
      setStatus('err','صفقات الرصيد الافتتاحي المستوردة محمية من التعديل والحذف');return;
    }
    try { derivePortfolio(all.filter(tx=>tx.id!==id),[]); }
    catch(err){setStatus('err','لا يمكن حذف الصفقة لأن السجل الناتج غير صالح: '+err.message);return;}
    if(editingTransactionId===id) resetTransactionEditor();
    const {error}=await db.from('portfolio_transactions').delete().eq('id',id).eq('user_id',activeUserId);
    if(error){setStatus('err','فشل حذف الصفقة: '+error.message);return;}
    await refreshAfterTransactionChange('تم حذف الصفقة وإعادة احتساب المحفظة');
  }
  window.deleteTransaction=deleteTransaction;

  async function refreshAfterTransactionChange(successMessage) {
    const {data:userData}=await db.auth.getUser();
    await loadPortfolio(userData.user);
    await loadTransactions();
    await loadCashBalance();
    document.getElementById('txMessage').textContent=successMessage;
  }

  async function saveTransaction(event) {
    event.preventDefault();
    const button=document.getElementById('txSubmit'),msg=document.getElementById('txMessage');
    let payload;
    try { payload=transactionPayloadFromForm(); }
    catch(err){msg.textContent=err.message;return;}
    const {data:all,error:fetchError}=await db.from('portfolio_transactions').select('*').eq('user_id',activeUserId);
    if(fetchError){msg.textContent='تعذّر التحقق من سجل الصفقات: '+fetchError.message;return;}
    const candidate=editingTransactionId
      ? all.map(tx=>tx.id===editingTransactionId?{...tx,...payload}:tx)
      : [...all,{...payload,id:'__new__',user_id:activeUserId,created_at:new Date().toISOString()}];
    try { derivePortfolio(candidate,[]); }
    catch(err){msg.textContent='لا يمكن حفظ العملية لأن سجل الصفقات الناتج غير صالح: '+err.message;return;}
    try {
      const cashBalance = await getCashLedgerBalance(true);
      const previous = editingTransactionId ? all.find(tx => tx.id === editingTransactionId) : null;
      let previousLedgerMovement = 0;
      let newLedgerMovement = cashMovementForTransaction(payload);
      if (editingTransactionId) {
        const { data: existingCashEntry, error: cashEntryError } = await db
          .from('cash_ledger').select('id').eq('user_id', activeUserId)
          .eq('source_transaction_id', editingTransactionId).maybeSingle();
        if (cashEntryError) throw cashEntryError;
        if (existingCashEntry) previousLedgerMovement = cashMovementForTransaction(previous);
        else newLedgerMovement = 0;
      }
      const projectedBalance = cashBalance - previousLedgerMovement + newLedgerMovement;
      if (projectedBalance < -1e-8) {
        msg.textContent='رصيد USDT غير كافٍ لهذه الصفقة. الرصيد المتاح: '+cashBalance.toFixed(2)+' USDT';
        return;
      }
    } catch(err) {
      msg.textContent='تعذّر التحقق من رصيد USDT: '+err.message;
      return;
    }
    button.disabled=true;msg.textContent=editingTransactionId?'جارٍ تحديث الصفقة...':'جارٍ حفظ الصفقة...';
    const result=editingTransactionId
      ? await db.from('portfolio_transactions').update(payload).eq('id',editingTransactionId).eq('user_id',activeUserId)
      : await db.from('portfolio_transactions').insert({user_id:activeUserId,...payload});
    if(result.error){msg.textContent='فشل الحفظ: '+result.error.message;button.disabled=false;return;}
    const wasEditing=!!editingTransactionId;
    resetTransactionEditor();
    try {
      await refreshAfterTransactionChange(wasEditing?'تم تعديل الصفقة وإعادة احتساب المحفظة':'تم حفظ الصفقة');
    } catch(err){msg.textContent='تم الحفظ لكن تعذّر تحديث العرض: '+err.message;}
    button.disabled=false;
  }
  window.saveTransaction=saveTransaction;
  window.loadTransactions=loadTransactions;

  async function loadPortfolio(user) {
    setStatus('wait', '☁️ جاري تحميل المحفظة من Supabase...');
    const [txResult, holdingsResult] = await Promise.all([
      db.from('portfolio_transactions').select('*').eq('user_id', user.id),
      db.from('portfolio_holdings').select('*').eq('user_id', user.id)
    ]);
    if (txResult.error) throw txResult.error;
    if (holdingsResult.error) throw holdingsResult.error;

    const nextCoins = derivePortfolio(txResult.data || [], holdingsResult.data || []);
    coins = nextCoins;
    window.cryptoTrackerRealizedPL = Number(nextCoins.realizedPLTotal) || 0;
    updateCoinSuggestions();
    await loadCashBalance();
    if (!coins.length) {
      document.getElementById('tbody').innerHTML =
        '<tr class="sk"><td colspan="11">لا توجد صفقات بعد. أضف أول صفقة من صفحة الصفقات عند تفعيلها.</td></tr>';
      document.getElementById('srcLabel').textContent = 'Supabase · لا توجد صفقات';
      setStatus('ok', 'تم الاتصال بقاعدة البيانات، ولا توجد صفقات لهذا الحساب.');
      return;
    }

    document.getElementById('priceBtn').disabled = false;
    document.getElementById('srcLabel').textContent =
      '☁️ Supabase · ' + coins.length + ' عملة · سجل الصفقات هو مصدر المحفظة';
    buildSectorFilters();
    setStatus('ok', 'تم تحميل ' + (txResult.data || []).length + ' صفقة من Supabase بنجاح');
    render();
    await fetchPrices();
  }

  async function enterApp(user) {
    if (!user || !user.id) return;
    activeUserId = user.id;
    if (authGate) authGate.remove();
    document.body.classList.remove('auth-locked');
    addSignOutButton(user);
    try {
      await loadUserPreferences();
      await loadPortfolio(user);
      await loadTransactions();
    } catch (error) {
      console.error(error);
      setStatus('err', 'فشل تحميل بيانات Supabase: ' + (error.message || error));
    }
  }

  function showRecoveryForm(user) {
    const card = document.querySelector('#ghAuthGate .auth-card');
    if (!card) return;
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:26px"><span style="display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#6ce7ff,#8d9bff);color:#061018;font:800 20px 'JetBrains Mono',monospace">₿</span><span style="font:700 17px 'JetBrains Mono',monospace">CryptoTracker</span></div>
      <h2>تعيين كلمة مرور جديدة</h2>
      <p>اختر كلمة مرور جديدة وآمنة لحسابك.</p>
      <label for="ghRecoveryPassword">كلمة المرور الجديدة</label>
      <input id="ghRecoveryPassword" type="password" minlength="8" autocomplete="new-password" required placeholder="8 أحرف على الأقل">
      <button class="auth-submit" id="ghRecoverySubmit" type="submit">حفظ كلمة المرور</button>
      <div id="ghRecoveryError" role="alert" aria-live="polite"></div>`;
    card.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submit = document.getElementById('ghRecoverySubmit');
      const message = document.getElementById('ghRecoveryError');
      const password = document.getElementById('ghRecoveryPassword').value;
      if (password.length < 8) { message.textContent = 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'; return; }
      submit.disabled = true;
      submit.textContent = 'جارٍ تحديث كلمة المرور...';
      const { data, error } = await db.auth.updateUser({ password });
      if (error) { message.textContent = 'تعذّر تحديث كلمة المرور: ' + error.message; submit.disabled = false; submit.textContent = 'حفظ كلمة المرور'; return; }
      card.classList.add('auth-success-state');
      submit.textContent = 'تم تحديث كلمة المرور ✓';
      setTimeout(() => { history.replaceState({}, document.title, location.pathname); enterApp(data.user || user); }, 650);
    });
  }

  async function boot() {
    bindCoinAutocomplete();
    bindThousandsFormatting();
    bindTransactionPreview();
    addAuthStyles();
    restoreTransactionDateFilter();
    const recoveryMode = new URLSearchParams(location.search).get('auth') === 'recovery';
    showAuthGate();
    const { data, error } = await db.auth.getSession();
    if (error) {
      document.getElementById('ghAuthError').textContent = error.message;
      return;
    }
    if (recoveryMode && data.session?.user) showRecoveryForm(data.session.user);
    else if (data.session?.user) await enterApp(data.session.user);
    else if (recoveryMode) document.getElementById('ghAuthError').textContent = 'رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً.';
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
