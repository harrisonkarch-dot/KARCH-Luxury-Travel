// Small "Travel news" corner card shown on every page.
// Pulls the top headlines from /api/aviation?kind=news and stays quiet if the feed is unavailable.
(() => {
  if (document.getElementById("tnCard")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet"; link.href = "travel-news.css";
  document.head.appendChild(link);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  fetch("/api/aviation?kind=news").then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const items = (d.items || []).slice(0, 3);
    if (!items.length) return;
    const el = document.createElement("aside");
    el.className = "tn-card"; el.id = "tnCard"; el.setAttribute("aria-label", "Top travel news");
    const saved = sessionStorage.getItem("tnMin");
    const min = saved === null ? window.innerWidth < 700 : saved === "1";
    if (min) el.classList.add("min");
    el.innerHTML = `<button class="tn-card-head" aria-expanded="${!min}"><span class="tn-dot"></span>Travel news<span class="tn-card-x" aria-hidden="true"></span></button>
      <div class="tn-card-body"><ul>${items.map(n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a></li>`).join("")}</ul>
      <a class="tn-link" href="aviation.html#alerts">All travel alerts</a></div>`;
    el.querySelector(".tn-card-head").addEventListener("click", e => {
      const m = el.classList.toggle("min");
      e.currentTarget.setAttribute("aria-expanded", !m);
      sessionStorage.setItem("tnMin", m ? "1" : "0");
    });
    document.body.appendChild(el);
  }).catch(() => {});
})();
