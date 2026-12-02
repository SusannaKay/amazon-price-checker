// Runs on CamelCamelCamel product pages: reads lowest, highest and average price
// and sends them to the background. On the Cloudflare check page it does nothing:
// once the check is passed the page reloads and this script runs again.

(function () {
  const isChallenge =
    /ci siamo quasi|just a moment|un momento|einen moment|un instant/i.test(document.title) ||
    document.querySelector("#challenge-form, #challenge-stage, [id^='cf-chl'], script[src*='challenge-platform']");
  if (isChallenge) return;

  // Labels in all the Camel site languages.
  const LABELS = {
    max: /highest|più alto|piu alto|massimo|höchst|plus élevé|más alto/i,
    min: /lowest|più basso|piu basso|minimo|niedrigst|plus bas|más bajo/i,
    avg: /average|media|durchschnitt|moyen|promedio/i,
  };

  // Turns "1.299,99 €", "€1,299.99", "EUR 19,90" etc. into a number.
  function parseNumber(text) {
    if (!text) return null;
    const m = text.replace(/\s/g, "").match(/\d[\d.,]*/);
    if (!m) return null;
    let s = m[0].replace(/[.,]$/, "");
    const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
    if (last !== -1 && s.length - last - 1 === 2) {
      s = s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1);
    } else {
      s = s.replace(/[.,]/g, "");
    }
    const n = parseFloat(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  // A real price has a currency symbol next to it.
  const PRICE = /(?:[€£$]\s*\d[\d.,]*|\d[\d.,]*\s*(?:€|£|\$|EUR))/;

  function read() {
    const data = {};
    // 1) Tables: the first row found for each label is the "Amazon" one.
    for (const tr of document.querySelectorAll("tr")) {
      const cells = [...tr.querySelectorAll("td, th")].map((c) => c.textContent.trim());
      if (cells.length < 2 || cells[0].length > 40) continue;
      for (const [key, re] of Object.entries(LABELS)) {
        if (data[key] != null || !re.test(cells[0])) continue;
        for (const c of cells.slice(1)) {
          const p = c.match(PRICE);
          const v = p && parseNumber(p[0]);
          if (v) { data[key] = v; break; }
        }
      }
    }
    // 2) Fallback for layouts without tables: short label + price in the parent block.
    if (!(data.min && data.max)) {
      for (const el of document.querySelectorAll("body *")) {
        if (el.children.length > 0) continue;
        const t = el.textContent.trim();
        if (!t || t.length > 40) continue;
        for (const [key, re] of Object.entries(LABELS)) {
          if (data[key] != null || !re.test(t)) continue;
          let box = el.parentElement;
          for (let i = 0; i < 3 && box; i++, box = box.parentElement) {
            const p = box.textContent.match(PRICE);
            const v = p && parseNumber(p[0]);
            if (v) { data[key] = v; break; }
          }
        }
      }
    }
    return data.min && data.max ? data : null;
  }

  // The page may fill in the data a moment later: retry for a few seconds.
  let attempts = 0;
  const loop = setInterval(() => {
    const data = read();
    if (data) {
      clearInterval(loop);
      chrome.runtime.sendMessage({ type: "camel-data", data });
    } else if (++attempts >= 6) {
      clearInterval(loop);
      const notFound = /not found|non trovato|nicht gefunden|introuvable|no encontrado|isn't tracked|non è monitorato/i.test(
        document.body.textContent.slice(0, 5000)
      );
      chrome.runtime.sendMessage({ type: "camel-empty", reason: notFound ? "not-found" : "unreadable" });
    }
  }, 1000);
})();
