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
    document.head.appendChild(style);
  }

  function showAuthGate() {
    document.body.classList.add('auth-locked');
    authGate = document.createElement('div');
    authGate.id = 'ghAuthGate';
    authGate.innerHTML = `
      <form class="auth-card" id="ghLoginForm">
        <h2>GH Portfolio</h2>
        <p>سجّل الدخول للوصول إلى محفظتك وصفقاتك المحفوظة بأمان في Supabase.</p>
        <label for="ghLoginEmail">البريد الإلكتروني</label>
        <input id="ghLoginEmail" type="email" autocomplete="username" required placeholder="name@example.com">
        <label for="ghLoginPassword">كلمة المرور</label>
        <input id="ghLoginPassword" type="password" autocomplete="current-password" required placeholder="••••••••">
        <button id="ghLoginButton" type="submit">تسجيل الدخول</button>
        <div id="ghAuthError" role="alert"></div>
        <div class="auth-foot">التسجيل العام مغلق. الدخول للحسابات المصرّح بها فقط.</div>
      </form>`;
    document.body.appendChild(authGate);

    document.getElementById('ghLoginForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = document.getElementById('ghLoginButton');
      const errorBox = document.getElementById('ghAuthError');
      button.disabled = true;
      button.textContent = 'جارٍ التحقق...';
      errorBox.textContent = '';
      const email = document.getElementById('ghLoginEmail').value.trim();
      const password = document.getElementById('ghLoginPassword').value;
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      if (error) {
        errorBox.textContent = 'تعذّر تسجيل الدخول: ' + error.message;
        button.disabled = false;
        button.textContent = 'تسجيل الدخول';
        return;
      }
      await enterApp(data.user);
    });
  }

  function addSignOutButton(user) {
    const row = document.querySelector('.hdr .btn-row');
    if (!row || document.getElementById('ghSignOut')) return;
    const userLabel = document.createElement('span');
    userLabel.id = 'ghUserLabel';
    userLabel.style.cssText = 'font-size:11px;color:var(--mut);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    userLabel.textContent = user.email || 'حساب مسجل';
    const button = document.createElement('button');
    button.id = 'ghSignOut';
    button.className = 'btn';
    button.type = 'button';
    button.textContent = 'تسجيل الخروج';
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
    row.append(userLabel, button);
  }

  function derivePortfolio(transactions, metadataRows) {
    const ordered = [...transactions].sort((a, b) => {
      if (!a.executed_at && !b.executed_at) {
        const rowA = Number((a.notes || '').match(/Excel row (\d+)/i)?.[1] || 0);
        const rowB = Number((b.notes || '').match(/Excel row (\d+)/i)?.[1] || 0);
        return rowA - rowB || String(a.created_at).localeCompare(String(b.created_at));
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
      const item = ledger.get(symbol);
      const qty = Number(tx.quantity);
      const gross = Number(tx.price_usdt) * qty;
      const fee = Number(tx.fee_usdt || 0);
      if (!(qty > 0) || !(Number(tx.price_usdt) > 0)) {
        throw new Error('بيانات صفقة غير صالحة للعملة ' + symbol);
      }

      if (tx.side === 'buy') {
        item.qty += qty;
        item.cost += gross + fee;
      } else if (tx.side === 'sell') {
        const avg = item.qty > 0 ? item.cost / item.qty : 0;
        if (qty > item.qty + 1e-10) {
          throw new Error('كمية البيع تتجاوز الرصيد المتاح للعملة ' + symbol);
        }
        item.realized += gross - fee - (avg * qty);
        item.qty = Math.max(0, item.qty - qty);
        item.cost = Math.max(0, item.cost - avg * qty);
      }
      item.count++;
    }

    const metadata = new Map(metadataRows.map(row => [String(row.symbol).toUpperCase(), row]));
    return [...ledger.entries()]
      .filter(([, v]) => v.qty > 1e-12)
      .map(([sym, v]) => {
        const m = metadata.get(sym) || {};
        return {
          sym,
          id: m.coin_id || (typeof BN !== 'undefined' ? BN[sym] : null) || sym + 'USDT',
          color: m.color || (typeof COLORS !== 'undefined' ? COLORS[sym] : null) || '#888',
          qty: v.qty,
          inv: v.cost,
          avg: v.qty > 0 ? v.cost / v.qty : 0,
          buy: Number(m.buy_target || 0),
          sell: Number(m.sell_target || 0),
          cap: Number(m.allocation_target || 0),
          mc: Number(m.market_cap || 0),
          ts: Number(m.total_supply || 0),
          fdv: Number(m.fully_diluted_valuation || 0),
          sup: Number(m.supply_percent || 0),
          mst: Number(m.market_supply_target || 0),
          sector: m.sector || '—',
          risk: m.risk || '—',
          score: Number(m.risk_score || 0),
          realizedPL: v.realized,
          transactionCount: v.count
        };
      });
  }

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
    if (!coins.length) {
      document.getElementById('tbody').innerHTML =
        '<tr class="sk"><td colspan="11">لا توجد صفقات بعد. أضف أول صفقة من صفحة الصفقات عند تفعيلها.</td></tr>';
      document.getElementById('srcLabel').textContent = 'Supabase · لا توجد صفقات';
      setStatus('ok', 'تم الاتصال بقاعدة البيانات، ولا توجد صفقات لهذا الحساب.');
      return;
    }

    document.getElementById('dropzone').classList.add('hidden');
    document.getElementById('howto').style.display = 'none';
    document.getElementById('priceBtn').disabled = false;
    document.getElementById('srcLabel').textContent =
      '☁️ Supabase · ' + coins.length + ' عملة · سجل الصفقات هو مصدر المحفظة';
    document.getElementById('sC').textContent = coins.length;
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
      await loadPortfolio(user);
    } catch (error) {
      console.error(error);
      setStatus('err', 'فشل تحميل بيانات Supabase: ' + (error.message || error));
    }
  }

  async function boot() {
    addAuthStyles();
    showAuthGate();
    const { data, error } = await db.auth.getSession();
    if (error) {
      document.getElementById('ghAuthError').textContent = error.message;
      return;
    }
    if (data.session?.user) await enterApp(data.session.user);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
