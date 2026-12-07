(() => {
  'use strict';
  const VAPID_PUBLIC_KEY = 'BHYmcXWBXJhETMxmW_S-O1VCYdoQTxtJE6CdsMRO0DOdgkDZlsw4C8J9gP62a6OB0WMWF_rE-N8mHiAyLGwrKWY';
  const db = window.ghSupabase;
  if (!db) { console.error('CryptoTracker alerts: Supabase client unavailable'); return; }
  const $ = id => document.getElementById(id);
  let currentUser = null;
  let alertRows = [];
  let historyRows = [];
  let unreadNotificationCount = 0;
  let editingId = null;
  const defaults = ['BTC','ETH','BNB','SOL','XRP','ADA','DOGE','LINK','AVAX','DOT','ONDO','APT','HBAR','ATOM','VET','OP','CELO'];
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const b64ToBytes = value => {
    const padding = '='.repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, ch => ch.charCodeAt(0));
  };
  function portfolioSymbols() {
    let symbols = [];
    try { if (typeof coins !== 'undefined' && Array.isArray(coins)) symbols = coins.map(c => c.sym); } catch (_) {}
    return [...new Set([...symbols, ...defaults].map(s => String(s || '').toUpperCase()).filter(Boolean))].sort();
  }
  function fillSymbols(selected) {
    $('alertSymbol').innerHTML = portfolioSymbols().map(s => '<option value="'+escapeHtml(s)+'">'+escapeHtml(s)+'</option>').join('');
    if (selected) $('alertSymbol').value = selected;
  }
  function syncFormType() {
    const percent = $('alertType').value === 'percent_change';
    $('alertWindowWrap').hidden = !percent;
    $('alertDirection').innerHTML = percent
      ? '<option value="up">ارتفاع بنسبة</option><option value="down">انخفاض بنسبة</option>'
      : '<option value="above">أعلى من السعر</option><option value="below">أقل من السعر</option>';
    $('alertValueLabel').textContent = percent ? 'نسبة التغير (%)' : 'السعر المستهدف (USDT)';
    $('alertValue').placeholder = percent ? 'مثلاً 5' : 'مثلاً 50000';
  }
  function showMessage(message, error=false) {
    $('alertFormMessage').textContent = message || '';
    $('alertFormMessage').style.color = error ? 'var(--r)' : 'var(--g)';
  }
  async function getUser() {
    const { data, error } = await db.auth.getUser();
    if (error) throw error;
    return data.user;
  }
  async function loadAlerts() {
    if (!currentUser) return;
    const [{data:alerts,error:alertError},{data:history,error:historyError},{count:unreadCount,error:countError}] = await Promise.all([
      db.from('price_alerts').select('*').eq('user_id',currentUser.id).order('created_at',{ascending:false}),
      db.from('alert_history').select('*').eq('user_id',currentUser.id).order('triggered_at',{ascending:false}).limit(30),
      db.from('alert_history').select('id',{count:'exact',head:true}).eq('user_id',currentUser.id).eq('is_read',false)
    ]);
    if (alertError) throw alertError;
    if (historyError) throw historyError;
    if (countError) throw countError;
    alertRows = alerts || [];
    historyRows = history || [];
    unreadNotificationCount = unreadCount || 0;
    renderAlerts();
    renderHistory(historyRows);
    renderNotificationCenter();
  }
  function alertDescription(a) {
    if (a.alert_type === 'target_price') return (a.direction === 'above' ? 'عند تجاوز ' : 'عند الهبوط إلى ') + Number(a.target_value).toLocaleString('en-US') + ' USDT';
    const period = ({10:'10 دقائق',60:'ساعة',240:'4 ساعات',1440:'24 ساعة'})[a.window_minutes] || 'الفترة المحددة';
    return (a.direction === 'up' ? 'ارتفاع ' : 'انخفاض ') + Number(a.target_value) + '% خلال ' + period;
  }
  function renderAlerts() {
    const host = $('managedAlertsList');
    if (!alertRows.length) { host.innerHTML = '<div class="alert-empty">لا توجد تنبيهات. أنشئ أول تنبيه من النموذج أعلاه.</div>'; return; }
    host.innerHTML = alertRows.map(a => {
      const state = a.is_active ? 'نشط' : (a.repeat_mode === 'once' && a.last_triggered_at ? 'اكتمل' : 'متوقف');
      return '<div class="managed-alert" data-id="'+a.id+'"><div class="managed-alert-main"><div class="managed-alert-title">'+escapeHtml(a.symbol)+' · '+escapeHtml(alertDescription(a))+'</div><div class="managed-alert-detail">'+(a.repeat_mode === 'once' ? 'مرة واحدة' : 'متكرر')+' · '+state+(a.last_triggered_at ? ' · آخر تحقق: '+new Date(a.last_triggered_at).toLocaleString('ar-IQ') : '')+'</div></div><div class="managed-alert-actions"><button data-action="edit">تعديل</button><button data-action="toggle">'+(a.is_active ? 'إيقاف' : 'تفعيل')+'</button><button class="danger" data-action="delete">حذف</button></div></div>';
    }).join('');
  }
  function renderHistory(rows) {
    const host = $('managedAlertHistory');
    if (!host) return;
    if (!rows.length) { host.innerHTML = '<div class="alert-empty">لا توجد إشعارات مسجلة بعد</div>'; return; }
    host.innerHTML = rows.map(h => {
      const status = h.delivery_status === 'sent' ? 'تم الإرسال' : h.delivery_status === 'pending' ? 'بانتظار الإرسال' : 'تعذّر الإرسال';
      return '<div class="alert-history-row"><strong>'+escapeHtml(h.symbol)+'</strong> · السعر '+Number(h.observed_price).toLocaleString('en-US')+' USDT · '+status+'<div class="alerts-muted">'+new Date(h.triggered_at).toLocaleString('ar-IQ')+(h.delivery_error ? ' · '+escapeHtml(h.delivery_error) : '')+'</div></div>';
    }).join('');
  }

  function notificationMessage(h) {
    if (h.alert_type === 'target_price') {
      return (h.direction === 'above' ? 'وصل إلى السعر المستهدف أو تجاوزه' : 'هبط إلى السعر المستهدف أو دونه') +
        ' · ' + Number(h.observed_price).toLocaleString('en-US') + ' USDT';
    }
    const direction = h.direction === 'up' ? 'ارتفاع' : 'انخفاض';
    return direction + ' بنسبة ' + Math.abs(Number(h.observed_change_percent || 0)).toFixed(2) +
      '% · السعر ' + Number(h.observed_price).toLocaleString('en-US') + ' USDT';
  }

  function renderNotificationCenter() {
    const badge = $('ghNotificationUnreadCount');
    const list = $('ghNotificationList');
    const summary = $('ghNotificationSummary');
    const unread = unreadNotificationCount;
    if (badge) {
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.classList.toggle('show', unread > 0);
    }
    if (summary) summary.textContent = unread + ' غير مقروء · ' + historyRows.length + ' إشعار';
    if (!list) return;
    if (!historyRows.length) {
      list.innerHTML = '<div class="gh-notif-empty">لا توجد إشعارات حتى الآن</div>';
      return;
    }
    list.innerHTML = historyRows.map(h => {
      const status = h.delivery_status === 'sent' ? 'وصل للهاتف' : h.delivery_status === 'pending' ? 'بانتظار الإرسال' : 'تعذّر الإرسال';
      return '<article class="gh-notif-item '+(h.is_read ? 'read' : 'unread')+'" data-notification-id="'+escapeHtml(h.id)+'">' +
        '<span class="gh-notif-dot"></span><div class="gh-notif-body"><div class="gh-notif-line"><strong>'+escapeHtml(h.symbol)+'</strong> · '+escapeHtml(notificationMessage(h))+'</div>' +
        '<div class="gh-notif-meta">'+new Date(h.triggered_at).toLocaleString('ar-IQ')+' · '+status+'</div>' +
        '<div class="gh-notif-item-actions">'+(!h.is_read ? '<button type="button" data-notification-item-action="read">تحديد كمقروء</button>' : '') +
        '<button type="button" data-notification-item-action="delete">حذف</button></div></div></article>';
    }).join('');
  }

  async function refreshNotificationCenter() {
    if (!currentUser) return;
    const [{data,error},{count:unreadCount,error:countError}] = await Promise.all([
      db.from('alert_history').select('*').eq('user_id', currentUser.id).order('triggered_at', {ascending:false}).limit(50),
      db.from('alert_history').select('id',{count:'exact',head:true}).eq('user_id',currentUser.id).eq('is_read',false)
    ]);
    if (error || countError) {
      console.warn('Notification center refresh failed:', error || countError);
      return;
    }
    historyRows = data || [];
    unreadNotificationCount = unreadCount || 0;
    renderHistory(historyRows);
    renderNotificationCenter();
  }

  async function onNotificationAction(event) {
    const button = event.target.closest('button[data-notification-action],button[data-notification-item-action]');
    if (!button || !currentUser) return;
    const action = button.dataset.notificationAction || button.dataset.notificationItemAction;
    const item = button.closest('[data-notification-id]');
    try {
      button.disabled = true;
      if (action === 'read-all') {
        const { error } = await db.from('alert_history').update({is_read:true})
          .eq('user_id', currentUser.id).eq('is_read', false);
        if (error) throw error;
      } else if (action === 'clear-all') {
        if (!window.confirm('هل تريد حذف جميع الإشعارات؟ لا يمكن التراجع عن هذه العملية.')) return;
        const { error } = await db.from('alert_history').delete().eq('user_id', currentUser.id);
        if (error) throw error;
      } else if (action === 'read' && item) {
        const { error } = await db.from('alert_history').update({is_read:true})
          .eq('id', item.dataset.notificationId).eq('user_id', currentUser.id);
        if (error) throw error;
      } else if (action === 'delete' && item) {
        const { error } = await db.from('alert_history').delete()
          .eq('id', item.dataset.notificationId).eq('user_id', currentUser.id);
        if (error) throw error;
      }
      await refreshNotificationCenter();
    } catch (error) {
      window.alert('تعذّر تحديث الإشعارات: ' + error.message);
    } finally {
      button.disabled = false;
    }
  }
  function resetForm() {
    editingId = null;
    $('priceAlertForm').reset();
    $('alertType').value = 'target_price';
    $('alertRepeat').value = 'once';
    $('alertFormTitle').textContent = 'إنشاء تنبيه جديد';
    $('savePriceAlert').textContent = 'حفظ التنبيه';
    $('cancelEditAlert').hidden = true;
    fillSymbols();
    syncFormType();
    showMessage('');
  }
  function editAlert(a) {
    editingId = a.id;
    fillSymbols(a.symbol);
    $('alertType').value = a.alert_type;
    syncFormType();
    $('alertDirection').value = a.direction;
    $('alertValue').value = a.target_value;
    $('alertWindow').value = String(a.window_minutes || 10);
    $('alertRepeat').value = a.repeat_mode;
    $('alertFormTitle').textContent = 'تعديل التنبيه';
    $('savePriceAlert').textContent = 'حفظ التعديلات';
    $('cancelEditAlert').hidden = false;
    $('priceAlertForm').scrollIntoView({behavior:'smooth',block:'center'});
  }
  async function saveAlert(event) {
    event.preventDefault();
    if (!currentUser) return;
    const value = Number($('alertValue').value);
    if (!(value > 0) || !Number.isFinite(value)) { showMessage('أدخل قيمة صحيحة أكبر من صفر.',true); return; }
    const type = $('alertType').value;
    const payload = {
      user_id: currentUser.id,
      symbol: $('alertSymbol').value,
      alert_type: type,
      direction: $('alertDirection').value,
      target_value: value,
      window_minutes: type === 'percent_change' ? Number($('alertWindow').value) : null,
      repeat_mode: $('alertRepeat').value,
      is_active: true,
      updated_at: new Date().toISOString()
    };
    $('savePriceAlert').disabled = true;
    try {
      const result = editingId
        ? await db.from('price_alerts').update({...payload,last_condition_met:false}).eq('id',editingId).eq('user_id',currentUser.id)
        : await db.from('price_alerts').insert(payload);
      if (result.error) throw result.error;
      showMessage(editingId ? 'تم تحديث التنبيه.' : 'تم إنشاء التنبيه.');
      resetForm();
      await loadAlerts();
    } catch (error) { showMessage('تعذّر حفظ التنبيه: '+error.message,true); }
    finally { $('savePriceAlert').disabled = false; }
  }
  async function onAlertAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const row = button.closest('[data-id]');
    const alertRow = alertRows.find(a => a.id === row?.dataset.id);
    if (!alertRow) return;
    const action = button.dataset.action;
    try {
      let result;
      if (action === 'edit') return editAlert(alertRow);
      if (action === 'toggle') result = await db.from('price_alerts').update({is_active:!alertRow.is_active,last_condition_met:false,updated_at:new Date().toISOString()}).eq('id',alertRow.id).eq('user_id',currentUser.id);
      if (action === 'delete') {
        if (!confirm('هل تريد حذف هذا التنبيه نهائياً؟')) return;
        result = await db.from('price_alerts').delete().eq('id',alertRow.id).eq('user_id',currentUser.id);
      }
      if (result?.error) throw result.error;
      await loadAlerts();
    } catch (error) { window.alert(error.message); }
  }
  async function enablePush() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      $('pushStatus').textContent = 'هذا المتصفح لا يدعم إشعارات Push أو يجب فتح التطبيق عبر HTTPS.';
      return;
    }
    if (!currentUser) { $('pushStatus').textContent = 'سجّل الدخول أولاً.'; return; }
    $('enablePushBtn').disabled = true;
    try {
      let permission = Notification.permission;
      if (permission === 'default') permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error(permission === 'denied' ? 'إذن الإشعارات مرفوض من إعدادات المتصفح.' : 'لم يتم منح إذن الإشعارات.');
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) subscription = await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToBytes(VAPID_PUBLIC_KEY)});
      const sub = subscription.toJSON();
      const payload = {
        user_id:currentUser.id, endpoint:sub.endpoint,
        p256dh:sub.keys?.p256dh, auth:sub.keys?.auth,
        expiration_time:sub.expirationTime || null,
        user_agent:navigator.userAgent, is_active:true, updated_at:new Date().toISOString()
      };
      const {error} = await db.from('push_subscriptions').upsert(payload,{onConflict:'user_id,endpoint'});
      if (error) throw error;
      $('pushStatus').textContent = 'إشعارات الهاتف مفعّلة على هذا الجهاز.';
      $('enablePushBtn').textContent = 'تحديث اشتراك هذا الجهاز';
    } catch (error) { $('pushStatus').textContent = error.message; }
    finally { $('enablePushBtn').disabled = false; }
  }
  async function initForUser(user) {
    if (!user || currentUser?.id === user.id) return;
    currentUser = user;
    fillSymbols();
    syncFormType();
    $('pushStatus').textContent = ('Notification' in window && Notification.permission === 'granted')
      ? 'إذن المتصفح ممنوح؛ اضغط لتسجيل هذا الجهاز لاستقبال التنبيهات.'
      : 'فعّل الإذن حتى تصل الإشعارات إلى الهاتف.';
    try { await loadAlerts(); }
    catch (error) { $('managedAlertsList').innerHTML = '<div class="alert-empty">تعذّر تحميل التنبيهات: '+escapeHtml(error.message)+'</div>'; }
  }
  $('alertType').addEventListener('change',syncFormType);
  $('priceAlertForm').addEventListener('submit',saveAlert);
  $('cancelEditAlert').addEventListener('click',resetForm);
  $('enablePushBtn').addEventListener('click',enablePush);
  $('managedAlertsList').addEventListener('click',onAlertAction);
  document.addEventListener('click',onNotificationAction);
  window.refreshNotificationCenter = refreshNotificationCenter;
  setInterval(() => { if (currentUser) refreshNotificationCenter(); }, 20000);
  db.auth.onAuthStateChange((event,session) => {
    if (session?.user) { initForUser(session.user); }
    else { currentUser = null; alertRows = []; historyRows = []; unreadNotificationCount = 0; renderNotificationCenter(); }
  });
  getUser().then(user => initForUser(user)).catch(error => console.warn('Alert manager auth check:',error));
})();