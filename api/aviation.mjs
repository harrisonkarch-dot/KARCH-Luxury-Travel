// Live aviation data for the Private Jets page. Keyless public sources:
// NOAA Aviation Weather Center (METAR), FAA NAS Status, Google News RSS.
// Usage: /api/aviation?kind=airports | faa | news
const AIRPORTS = {
 "na": [["KJFK","JFK","New York"],["KEWR","EWR","Newark"],["KATL","ATL","Atlanta"],["KORD","ORD","Chicago"],["KLAX","LAX","Los Angeles"],["KDFW","DFW","Dallas"],["KDEN","DEN","Denver"],["KSFO","SFO","San Francisco"],["KMIA","MIA","Miami"],["KBOS","BOS","Boston"],["CYYZ","YYZ","Toronto"],["CYVR","YVR","Vancouver"],["MMMX","MEX","Mexico City"]],
 "eu": [["EGLL","LHR","London"],["LFPG","CDG","Paris"],["EDDF","FRA","Frankfurt"],["EHAM","AMS","Amsterdam"],["LEMD","MAD","Madrid"],["LIRF","FCO","Rome"],["LSZH","ZRH","Zurich"],["EGKK","LGW","London Gatwick"],["EDDM","MUC","Munich"],["LTFM","IST","Istanbul"],["EKCH","CPH","Copenhagen"]],
 "me": [["OMDB","DXB","Dubai"],["OTHH","DOH","Doha"],["OMAA","AUH","Abu Dhabi"],["OEJN","JED","Jeddah"],["LLBG","TLV","Tel Aviv"]],
 "af": [["FAOR","JNB","Johannesburg"],["HECA","CAI","Cairo"],["HKJK","NBO","Nairobi"],["DNMM","LOS","Lagos"],["GMMN","CMN","Casablanca"]],
 "as": [["RJTT","HND","Tokyo Haneda"],["RKSI","ICN","Seoul"],["VHHH","HKG","Hong Kong"],["WSSS","SIN","Singapore"],["ZBAA","PEK","Beijing"],["ZSPD","PVG","Shanghai"],["VIDP","DEL","Delhi"],["VABB","BOM","Mumbai"],["VTBS","BKK","Bangkok"],["WMKK","KUL","Kuala Lumpur"]],
 "oc": [["YSSY","SYD","Sydney"],["YMML","MEL","Melbourne"],["NZAA","AKL","Auckland"],["YBBN","BNE","Brisbane"]],
 "sa": [["SBGR","GRU","São Paulo"],["SCEL","SCL","Santiago"],["SAEZ","EZE","Buenos Aires"],["SKBO","BOG","Bogotá"],["SPJC","LIM","Lima"],["SBGL","GIG","Rio de Janeiro"]],
}

const REGIONS = { na: "North America", eu: "Europe", me: "Middle East", af: "Africa", as: "Asia", oc: "Oceania", sa: "South America" };
const UA = { "User-Agent": "Mozilla/5.0 (KarchAviation)" };
const unesc = (s) => String(s || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)); return m ? unesc(m[1]).trim() : ""; };
const get = async (url) => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status); return r; };

async function airports() {
  const flat = Object.entries(AIRPORTS).flatMap(([region, l]) => l.map(([icao, iata, city]) => ({ icao, iata, city, region })));
  const data = await (await get(`https://aviationweather.gov/api/data/metar?ids=${flat.map((a) => a.icao).join(",")}&format=json`)).json();
  const by = Object.fromEntries(data.map((d) => [d.icaoId, d]));
  const items = flat.map((a) => {
    const d = by[a.icao];
    if (!d) return { ...a, status: "unknown", note: "No recent report" };
    const wx = d.wxString || "", gust = d.wgst || 0, cat = d.fltCat;
    let level = cat === "LIFR" ? 2 : cat === "IFR" ? 2 : cat === "MVFR" ? 1 : 0;
    if (/TS|FZ|SN|GR|SQ|FC/.test(wx) || gust >= 35) level = Math.max(level, 2);
    else if (/RA|DZ|FG|BR|HZ/.test(wx) || gust >= 25) level = Math.max(level, 1);
    const bits = [];
    if (cat && cat !== "VFR") bits.push(cat === "MVFR" ? "Reduced visibility or low cloud" : "Low visibility or low cloud");
    if (/TS/.test(wx)) bits.push("Thunderstorms"); else if (/SN/.test(wx)) bits.push("Snow"); else if (/FZ/.test(wx)) bits.push("Freezing conditions"); else if (/RA|DZ/.test(wx)) bits.push("Rain"); else if (/FG/.test(wx)) bits.push("Fog");
    if (gust >= 25) bits.push(`Gusts ${gust} kt`);
    return { ...a, status: ["normal", "watch", "alert"][level], note: bits.join(", ") || "Clear operating conditions", temp: d.temp, wspd: d.wspd };
  });
  return { fetchedAt: Date.now(), items };
}

async function faa() {
  const x = await (await get("https://nasstatus.faa.gov/api/airport-status-information")).text();
  const items = [];
  for (const m of x.matchAll(/<Delay_type>([\s\S]*?)<\/Delay_type>/g)) {
    const kind = tag(m[1], "Name");
    if (/closure/i.test(kind)) continue; // mostly general-aviation NOTAMs
    for (const it of m[1].matchAll(/<(?!Name)(\w+)>((?:(?!<\/\1>)[\s\S])*?<ARPT>[\s\S]*?)<\/\1>/g)) {
      const b = it[2];
      items.push({ kind, airport: tag(b, "ARPT"), reason: tag(b, "Reason"), avg: tag(b, "Avg"), max: tag(b, "Max"), type: tag(b, "Arrival_Departure") || tag(b, "Type") });
    }
  }
  return { updated: tag(x, "Update_Time"), items };
}

async function news() {
  const q = encodeURIComponent("airport flight delays cancellations disruption when:2d");
  const xml = await (await get(`https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`)).text();
  const seen = new Set(), items = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    let title = tag(m[1], "title"); const outlet = tag(m[1], "source");
    if (outlet && title.endsWith(" - " + outlet)) title = title.slice(0, -(outlet.length + 3));
    const k = title.toLowerCase().slice(0, 60); if (seen.has(k)) continue; seen.add(k);
    items.push({ title, url: tag(m[1], "link"), outlet, ts: Date.parse(tag(m[1], "pubDate")) || 0 });
  }
  return { items: items.slice(0, 12) };
}

export default async function handler(req, res) {
  const kind = String(req.query?.kind || "");
  const fn = { airports, faa, news }[kind];
  if (!fn) return res.status(400).json({ error: "Unknown kind" });
  try {
    const out = await fn();
    res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=600");
    return res.status(200).json(out);
  } catch (e) {
    return res.status(502).json({ error: "Upstream unavailable" });
  }
}
