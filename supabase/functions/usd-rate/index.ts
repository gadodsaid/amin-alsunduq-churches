// Supabase Edge Function: usd-rate (وسيط سعر الدولار)
// يجلب سعر الدولار شراءً ومبيعًا من موقع «الليرة اليوم»
// (sp-today.com/currencies، سوريا - عام) من جهة الخادم، لأن الجلب
// المباشر من متصفح الهاتف يتعذر (حظر CORS/الشبكة)، ويعيده JSON
// بترويسات CORS مفتوحة لتطبيق «صندوق الكنيسة للكنائس».
// لا أسرار ولا بيانات مستخدم هنا: سعر عام فقط، مع تخزين مؤقت
// بالذاكرة عشر دقائق حتى لا نضغط على الموقع المصدر.
// يُنشر على مشروع Supabase نفسه مع إيقاف Verify JWT مثل بقية الوسطاء:
//   supabase functions deploy usd-rate --no-verify-jwt
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" },
  });
}
function parseSpTodayUsd(html: string) {
  const text = String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/(\d+\.\d{2})(\d{1,3},\d{3})/g, "$1 $2")
    .replace(/\s+/g, " ");
  const i = text.search(/\bUSD\b/);
  if (i < 0) return null;
  const seg = text.slice(i, i + 500);
  const nums = (seg.match(/[0-9][0-9,]*(?:\.[0-9]+)?/g) || [])
    .map((x) => Number(x.replace(/,/g, "")))
    .filter((x) => x > 0);
  const old = nums.filter((x) => x >= 1000 && x <= 60000);
  let buy: number, sell: number;
  if (old.length >= 2) { buy = old[0]; sell = old[1]; }
  else {
    const nw = nums.filter((x) => x >= 50 && x <= 600);
    if (nw.length < 2) return null;
    buy = Math.round(nw[0] * 100);
    sell = Math.round(nw[1] * 100);
  }
  if (!(buy >= 5000 && sell >= buy && sell - buy <= 2000)) return null;
  return { buy, sell };
}
let cache: { buy: number; sell: number; at: string } | null = null;
async function fetchSource(url: string) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "ar",
      },
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.text();
  } finally { clearTimeout(timer); }
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ ok: false, reason: "method" }, 405);
  }
  if (cache && Date.now() - new Date(cache.at).getTime() < 10 * 60 * 1000) {
    return json({ ok: true, ...cache, buyNew: cache.buy / 100, sellNew: cache.sell / 100, source: "sp-today.com", cached: true });
  }
  const urls = ["https://sp-today.com/currencies", "https://test.sp-today.com/currencies"];
  let lastError = "";
  for (const url of urls) {
    try {
      const parsed = parseSpTodayUsd(await fetchSource(url));
      if (parsed) {
        cache = { buy: parsed.buy, sell: parsed.sell, at: new Date().toISOString() };
        return json({ ok: true, ...cache, buyNew: cache.buy / 100, sellNew: cache.sell / 100, source: "sp-today.com" });
      }
      lastError = "parse";
    } catch (e) { lastError = String((e as Error)?.message || e); }
  }
  if (cache) {
    return json({ ok: true, ...cache, buyNew: cache.buy / 100, sellNew: cache.sell / 100, source: "sp-today.com", cached: true, stale: true });
  }
  return json({ ok: false, reason: "source-unavailable", detail: lastError }, 502);
});
