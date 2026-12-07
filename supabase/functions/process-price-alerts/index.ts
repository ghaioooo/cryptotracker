import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import webpush from "npm:web-push@3.6.7";
import { Pool } from "jsr:@db/postgres@^0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const secretBag = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); } catch { return {}; } })();
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || secretBag.default;
const VAPID_PUBLIC = "BHYmcXWBXJhETMxmW_S-O1VCYdoQTxtJE6CdsMRO0DOdgkDZlsw4C8J9gP62a6OB0WMWF_rE-N8mHiAyLGwrKWY";
const VAPID_SUBJECT = "mailto:ghaithking1992@gmail.com";
const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const dbPool = new Pool(Deno.env.get("SUPABASE_DB_URL")!, 1, true);

async function getWorkerSecrets(): Promise<Record<string, string>> {
  const connection = await dbPool.connect();
  try {
    const result = await connection.queryObject<{ name: string; decrypted_secret: string }>`
      select name, decrypted_secret
      from vault.decrypted_secrets
      where name in ('alert_cron_secret', 'vapid_private_key')
    `;
    return Object.fromEntries(result.rows.map(row => [row.name, row.decrypted_secret]));
  } finally {
    connection.release();
  }
}
const retryDelays = [10, 30, 60, 300, 900];
const intervals: Record<number, { interval: string; limit: number }> = {
  10: { interval: "1m", limit: 10 },
  60: { interval: "1m", limit: 60 },
  240: { interval: "1m", limit: 240 },
  1440: { interval: "1h", limit: 24 },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

async function getTickerPrices(): Promise<Map<string, number>> {
  const response = await fetch("https://api.binance.com/api/v3/ticker/price");
  if (!response.ok) throw new Error("Binance ticker request failed: " + response.status);
  const rows = await response.json();
  return new Map(rows.map((row: { symbol: string; price: string }) => [row.symbol, Number(row.price)]));
}

async function getWindowChange(symbol: string, minutes: number, currentPrice: number, cache: Map<string, number>) {
  const cfg = intervals[minutes];
  if (!cfg) throw new Error("Unsupported percentage window: " + minutes);
  const key = symbol + ":" + minutes;
  if (cache.has(key)) return cache.get(key)!;
  const params = new URLSearchParams({ symbol, interval: cfg.interval, limit: String(cfg.limit) });
  const response = await fetch("https://api.binance.com/api/v3/klines?" + params.toString());
  if (!response.ok) throw new Error("Binance kline request failed: " + response.status);
  const candles = await response.json();
  if (!Array.isArray(candles) || !candles.length) throw new Error("No historical candle data");
  const openingPrice = Number(candles[0][1]);
  if (!(openingPrice > 0)) throw new Error("Invalid candle opening price");
  const change = ((currentPrice - openingPrice) / openingPrice) * 100;
  cache.set(key, change);
  return change;
}

async function processPendingPushes() {
  const { data: pending, error } = await supabase.from("alert_history")
    .select("id,user_id,symbol,alert_type,direction,target_value,observed_price,observed_change_percent,triggered_at,delivery_attempts")
    .in("delivery_status", ["pending", "failed"])
    .lte("next_attempt_at", new Date().toISOString())
    .lt("delivery_attempts", 5)
    .gte("triggered_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
    .order("triggered_at", { ascending: true }).limit(50);
  if (error) throw error;
  if (!pending?.length) return { attempted: 0, sent: 0, failed: 0 };

  let sent = 0, failed = 0;
  for (const item of pending) {
    const { data: subscriptions, error: subError } = await supabase.from("push_subscriptions")
      .select("id,endpoint,p256dh,auth").eq("user_id", item.user_id).eq("is_active", true);
    if (subError) throw subError;
    let delivered = 0;
    const errors: string[] = [];
    for (const sub of subscriptions || []) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: "CryptoTracker · " + item.symbol,
            body: item.alert_type === "target_price"
              ? "وصل السعر إلى " + Number(item.observed_price).toLocaleString("en-US") + " USDT"
              : (item.direction === "up" ? "ارتفاع " : "انخفاض ") +
                Math.abs(Number(item.observed_change_percent || 0)).toFixed(2) + "% · السعر " +
                Number(item.observed_price).toLocaleString("en-US") + " USDT",
            tag: "cryptotracker-alert-" + item.id,
            url: "./"
          }),
          { TTL: 300, urgency: "high" }
        );
        delivered++;
      } catch (error) {
        const statusCode = Number((error as { statusCode?: number }).statusCode || 0);
        errors.push(error instanceof Error ? error.message : String(error));
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from("push_subscriptions").update({ is_active: false, updated_at: new Date().toISOString() }).eq("id", sub.id);
        }
      }
    }
    if (delivered > 0) {
      const { error: updateError } = await supabase.from("alert_history").update({
        delivery_status: "sent", sent_at: new Date().toISOString(), delivery_error: null
      }).eq("id", item.id);
      if (updateError) throw updateError;
      sent++;
    } else {
      const attempts = Number(item.delivery_attempts || 0) + 1;
      const delay = retryDelays[Math.min(attempts - 1, retryDelays.length - 1)];
      const { error: updateError } = await supabase.from("alert_history").update({
        delivery_status: "failed", delivery_attempts: attempts,
        next_attempt_at: new Date(Date.now() + delay * 1000).toISOString(),
        delivery_error: (subscriptions?.length ? errors.join(" | ") : "No active push subscriptions").slice(0, 1000)
      }).eq("id", item.id);
      if (updateError) throw updateError;
      failed++;
    }
  }
  return { attempted: pending.length, sent, failed };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  if (!SERVICE_KEY) return json({ error: "Supabase secret key is not configured" }, 503);

  try {
    const workerSecrets = await getWorkerSecrets();
    const cronSecret = workerSecrets.alert_cron_secret || "";
    const vapidPrivate = workerSecrets.vapid_private_key || "";
    if (!cronSecret || req.headers.get("x-alert-cron-secret") !== cronSecret) return json({ error: "Unauthorized" }, 401);
    if (!vapidPrivate) return json({ error: "VAPID private key is missing from Vault" }, 503);
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, vapidPrivate);
    const { data: activeAlerts, error } = await supabase.from("price_alerts").select("*").eq("is_active", true).limit(500);
    if (error) throw error;
    let evaluated = 0, triggered = 0, errors = 0;
    if (activeAlerts?.length) {
      const prices = await getTickerPrices();
      const changeCache = new Map<string, number>();
      for (const alert of activeAlerts) {
        try {
          const symbol = String(alert.symbol).toUpperCase() + "USDT";
          const price = prices.get(symbol);
          if (!(price > 0)) continue;
          let conditionMet = false;
          let observedChange: number | null = null;
          if (alert.alert_type === "target_price") {
            conditionMet = alert.direction === "above" ? price >= Number(alert.target_value) : price <= Number(alert.target_value);
          } else {
            observedChange = await getWindowChange(symbol, Number(alert.window_minutes), price, changeCache);
            conditionMet = alert.direction === "up" ? observedChange >= Number(alert.target_value) : observedChange <= -Number(alert.target_value);
          }
          const { data: claim, error: claimError } = await supabase.rpc("claim_price_alert_condition", {
            p_alert_id: alert.id, p_condition_met: conditionMet
          });
          if (claimError) throw claimError;
          evaluated++;
          if (claim?.length && claim[0]?.triggered) {
            const { error: historyError } = await supabase.from("alert_history").insert({
              user_id: alert.user_id, alert_id: alert.id, symbol: alert.symbol,
              alert_type: alert.alert_type, direction: alert.direction,
              target_value: alert.target_value, observed_price: price,
              observed_change_percent: observedChange, delivery_status: "pending",
              next_attempt_at: new Date().toISOString()
            });
            if (historyError) throw historyError;
            triggered++;
          }
        } catch (error) {
          errors++;
          console.error("Alert evaluation failed", alert.id, error);
        }
      }
    }
    const delivery = await processPendingPushes();
    return json({ ok: true, evaluated, triggered, errors, delivery });
  } catch (error) {
    console.error("Price alert worker failed", error);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
