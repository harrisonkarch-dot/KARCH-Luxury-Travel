(() => {
const F = window.FLEET || [], OPS = window.OPS || {}, JO = window.JET_OPS || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const TIERS = [["all","All"],["short","Light"],["mid","Midsize"],["long","Large cabin"],["ultra","Ultra-long range"],["vip","VIP airliners"]];
const TDESC = {all:"Every class, from the smallest jet to a private airliner.",short:"Light jets for short hops, up to about 2,000 nm.",mid:"Midsize and super-midsize, roughly 2,700 to 4,000 nm.",long:"Large cabins for 4,000 to 6,600 nm.",ultra:"Flagship jets that fly 6,400 nm and beyond.",vip:"Airliner-based aircraft with the largest cabins."};
const TN = Object.fromEntries(TIERS);
const st = {tier:"all", op:"all", region:"all"};
const opsOf = j => (JO[j.id] || []).map(([id, n]) => ({...OPS[id], note: n}));

/* ---------- Fleet ---------- */
function renderFleet(){
  $("#fleetTier").innerHTML = TIERS.map(([k,n]) => `<button data-t="${k}" aria-pressed="${st.tier===k}">${n}</button>`).join("");
  const sel = $("#fleetOp");
  if (!sel.options.length) sel.innerHTML = '<option value="all">All operators</option>' + Object.entries(OPS).sort((a,b)=>a[1].n.localeCompare(b[1].n)).map(([id,o]) => `<option value="${id}">${esc(o.n)}</option>`).join("");
  sel.value = st.op;
  const l = F.filter(j => (st.tier==="all"||j.tier===st.tier) && (st.op==="all"||(JO[j.id]||[]).some(o=>o[0]===st.op))).sort((a,b)=>a.range-b.range);
  $("#fleetDesc").textContent = TDESC[st.tier] + ` ${l.length} aircraft.`;
  $("#fleetGrid").innerHTML = l.map(j => `<button class="av-card" data-id="${j.id}" aria-label="${esc(j.maker+" "+j.name)} details">
    <img src="${j.img}" alt="${esc(j.maker+" "+j.name)}" loading="lazy" width="450" height="300">
    <div><small>${TN[j.tier]}</small><h3>${esc(j.name)}</h3><p>${esc(j.best)}</p>
    <p class="av-meta">${esc(j.pax)} seats · ${j.range.toLocaleString()} nm · ${opsOf(j).length} operators</p></div></button>`).join("");
}
function openJet(id){
  const j = F.find(x => x.id === id); if (!j) return;
  const o = opsOf(j), d = $("#jetDlg");
  d.innerHTML = `<form method="dialog"><button class="x" aria-label="Close">×</button></form>
  <img src="${j.img}" alt="${esc(j.maker+" "+j.name)}">
  <div class="dbody"><small class="av-sub" style="margin:0;color:var(--brass-deep);letter-spacing:.16em;text-transform:uppercase;font-weight:700;font-size:.72rem">${TN[j.tier]}</small>
  <h2 id="jdName">${esc(j.maker)} ${esc(j.name)}</h2>
  <p style="color:var(--muted);margin:0">${esc(j.best)}. ${esc(j.note)}</p>
  <dl class="av-specs"><div><dt>Seats</dt><dd>${esc(j.pax)}</dd></div><div><dt>Range</dt><dd>${j.range.toLocaleString()} nm</dd></div><div><dt>Cruise</dt><dd>${j.kt} kt</dd></div></dl>
  <h3>Operators with this aircraft</h3>
  ${o.length ? `<ul class="av-ops">${o.map(x=>`<li><a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${esc(x.n)}</a><span>${esc(x.k)} · ${esc(x.b)}${x.note?" · "+esc(x.note):""}</span></li>`).join("")}</ul>` : `<p class="av-note">No operator verified yet. Harrison can source one.</p>`}
  <p class="av-note">From public fleet listings, December 2026. Not live availability. Harrison confirms the aircraft and operator before you book.</p>
  <div class="av-cta"><a class="button primary" href="inquire.html">Request this aircraft</a></div>
  <p class="av-credit">${j.photo?esc(j.photo)+". ":""}Photo: ${esc(j.by)}, <a href="${esc(j.src)}" target="_blank" rel="noopener noreferrer">${esc(j.lic)} via Wikimedia Commons</a></p></div>`;
  d.showModal();
}
$("#fleetTier").addEventListener("click", e => { const b=e.target.closest("[data-t]"); if(b){st.tier=b.dataset.t;renderFleet();} });
$("#fleetOp").addEventListener("change", e => { st.op=e.target.value; renderFleet(); });
$("#fleetGrid").addEventListener("click", e => { const c=e.target.closest("[data-id]"); if(c) openJet(c.dataset.id); });
$("#jetDlg").addEventListener("click", e => { if(e.target.id==="jetDlg") e.target.close(); });

/* ---------- Tabs ---------- */
let alertsLoaded = false;
function tab(name){
  for (const t of ["fleet","alerts"]) {
    $("#tab-"+t).setAttribute("aria-selected", t===name);
    $("#panel-"+t).hidden = t!==name;
  }
  history.replaceState(null, "", name==="alerts" ? "#alerts" : location.pathname);
  if (name==="alerts" && !alertsLoaded) { alertsLoaded = true; loadAlerts(); }
}
document.querySelector(".av-tabs").addEventListener("click", e => { const b=e.target.closest("[role=tab]"); if(b) tab(b.id.replace("tab-","")); });
$("#cornerMore").addEventListener("click", () => { tab("alerts"); $("#panel-alerts").scrollIntoView({behavior:"smooth"}); });

/* ---------- Live data ---------- */
const REG = [["all","Worldwide"],["na","North America"],["eu","Europe"],["me","Middle East"],["as","Asia"],["oc","Oceania"],["sa","South America"],["af","Africa"]];
let AP = [];
const api = k => fetch("/api/aviation?kind="+k).then(r => { if(!r.ok) throw 0; return r.json(); });
const ago = ts => { const m=Math.max(1,Math.round((Date.now()-ts)/60000)); return m<60?m+" min ago":m<1440?Math.round(m/60)+" hr ago":Math.round(m/1440)+" d ago"; };
function renderAirports(){
  $("#regionChips").innerHTML = REG.map(([k,n]) => `<button data-r="${k}" aria-pressed="${st.region===k}">${n}</button>`).join("");
  const l = AP.filter(a => st.region==="all"||a.region===st.region);
  const bad = l.filter(a=>a.status==="alert").length, w = l.filter(a=>a.status==="watch").length;
  $("#alertSummary").textContent = !l.length ? "Conditions are unavailable right now." : bad+w===0 ? `All ${l.length} major airports are operating normally.` : `${bad} airport${bad===1?"":"s"} with disruptions and ${w} to watch, out of ${l.length}.`;
  const rank = {alert:0,watch:1,unknown:2,normal:3};
  $("#airportGrid").innerHTML = l.slice().sort((a,b)=>rank[a.status]-rank[b.status]||a.iata.localeCompare(b.iata)).map(a => `<div class="av-ap ${a.status}"><i></i><div><b>${esc(a.iata)} · ${esc(a.city)}</b><span>${esc(a.note)}</span></div></div>`).join("");
}
$("#regionChips").addEventListener("click", e => { const b=e.target.closest("[data-r]"); if(b){st.region=b.dataset.r;renderAirports();} });
const newsLi = n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a><small>${esc(n.outlet)}${n.ts?" · "+ago(n.ts):""}</small></li>`;
function loadAlerts(){
  api("airports").then(d => { AP = d.items; renderAirports(); }).catch(() => { $("#alertSummary").textContent = "Airport conditions are unavailable right now."; });
  api("news").then(d => { $("#newsList").innerHTML = d.items.length ? d.items.slice(0,8).map(newsLi).join("") : "<li>No headlines right now.</li>"; }).catch(() => { $("#newsList").innerHTML = "<li>Headlines are unavailable right now.</li>"; });
  api("faa").then(d => { $("#faaList").innerHTML = d.items.length ? d.items.map(i => `<li><b>${esc(i.airport)}</b> · ${esc(i.kind)}<small>${esc(i.reason||[i.avg&&"Average "+i.avg,i.max&&"Max "+i.max].filter(Boolean).join(", "))}</small></li>`).join("") : "<li>No active FAA delay programs.</li>"; }).catch(() => { $("#faaList").innerHTML = "<li>FAA status is unavailable right now.</li>"; });
}
/* corner widget */
function corner(){
  api("news").then(d => {
    if (!d.items.length) return;
    $("#cornerList").innerHTML = d.items.slice(0,3).map(n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a></li>`).join("");
    $("#avCorner").hidden = false;
  }).catch(() => {});
}
const c = $("#avCorner");
if (sessionStorage.getItem("avMin")==="1") c.classList.add("min");
$("#avCornerToggle").addEventListener("click", () => { const m=c.classList.toggle("min"); $("#avCornerToggle").setAttribute("aria-expanded", !m); sessionStorage.setItem("avMin", m?"1":"0"); });

renderFleet(); corner();
if (location.hash==="#alerts") tab("alerts");
})();
