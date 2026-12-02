// Runs on Amazon pages: reads the ASIN and price, asks the background for the
// price history and shows the verdict.

const CAMEL_HOST = {
  "www.amazon.it": "it.camelcamelcamel.com",
  "www.amazon.de": "de.camelcamelcamel.com",
  "www.amazon.fr": "fr.camelcamelcamel.com",
  "www.amazon.es": "es.camelcamelcamel.com",
  "www.amazon.co.uk": "uk.camelcamelcamel.com",
  "www.amazon.com": "camelcamelcamel.com",
  "www.amazon.ca": "ca.camelcamelcamel.com",
};

// ---------- reading the Amazon page ----------

function readAsin() {
  const m = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i);
  if (m) return m[1].toUpperCase();
  const input = document.querySelector("input#ASIN, input[name='ASIN']");
  return input?.value?.toUpperCase() || null;
}

function readPrice() {
  const selectors = [
    "#corePrice_feature_div .a-price .a-offscreen",
    "#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen",
    "#corePriceDisplay_desktop_feature_div .a-price .a-offscreen",
    ".priceToPay .a-offscreen",
    "#apex_desktop .a-price .a-offscreen",
    "#price_inside_buybox",
    "#priceblock_ourprice",
    "#priceblock_dealprice",
    "#tp_price_block_total_price_ww .a-offscreen",
  ];
  for (const s of selectors) {
    const el = document.querySelector(s);
    const v = el && parseNumber(el.textContent);
    if (v) return v;
  }
  return null;
}

// Turns "1.299,99 €", "€1,299.99", "EUR 19,90" etc. into a number.
function parseNumber(text) {
  if (!text) return null;
  const m = text.replace(/\s/g, "").match(/\d[\d.,]*/);
  if (!m) return null;
  let s = m[0].replace(/[.,]$/, "");
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (last !== -1 && s.length - last - 1 === 2) {
    // the last separator is the decimal one
    s = s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1);
  } else {
    s = s.replace(/[.,]/g, "");
  }
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// ---------- verdict ----------

function judge(price, { min, max, avg }) {
  const pos = max > min ? Math.min(1, Math.max(0, (price - min) / (max - min))) : 0.5;
  if (price <= min * 1.02) return { text: "All-time low 🎉", cls: "apc-green", pos };
  if (avg) {
    const diff = (price - avg) / avg;
    if (diff <= -0.05) return { text: "Below average", cls: "apc-green", pos };
    if (diff < 0.05) return { text: "About average", cls: "apc-yellow", pos };
    if (pos >= 0.85) return { text: "Near the highest", cls: "apc-red", pos };
    return { text: "Above average", cls: "apc-red", pos };
  }
  if (pos <= 0.33) return { text: "Low price", cls: "apc-green", pos };
  if (pos <= 0.66) return { text: "Average price", cls: "apc-yellow", pos };
  return { text: "High price", cls: "apc-red", pos };
}

// ---------- UI ----------

const money = (n) =>
  n.toLocaleString(document.documentElement.lang || undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function show({ title, cls, body }) {
  let box = document.getElementById("apc-box");
  if (!box) {
    box = document.createElement("div");
    box.id = "apc-box";
    document.body.appendChild(box);
  }
  box.innerHTML = `
    <div class="apc-head ${cls}">
      <span>${title}</span>
      <button class="apc-close" title="Close">×</button>
    </div>
    <div class="apc-body">${body}</div>`;
  box.querySelector(".apc-close").onclick = () => box.remove();
}

// ---------- main flow ----------

let lastCheck = "";
let currentUrl = null;
let currentPrice = null;

const camelLink = (url) => `<a href="${url}" target="_blank" rel="noopener">Open on CamelCamelCamel</a>`;

function showVerdict(data) {
  const v = judge(currentPrice, data);
  show({
    title: v.text,
    cls: v.cls,
    body: `
      <div class="apc-row"><span>Now</span><b>${money(currentPrice)}</b></div>
      <div class="apc-bar"><div class="apc-dot" style="left:${(v.pos * 100).toFixed(1)}%"></div></div>
      <div class="apc-row"><span>Low ${money(data.min)}</span>${data.avg ? `<span>Avg ${money(data.avg)}</span>` : ""}<span>High ${money(data.max)}</span></div>
      <div class="apc-note">Sold by Amazon prices · ${camelLink(currentUrl)}</div>`,
  });
}

async function check() {
  const asin = readAsin();
  const price = readPrice();
  if (!asin) return;
  const signature = asin + "|" + price;
  if (signature === lastCheck) return;
  lastCheck = signature;

  currentUrl = `https://${CAMEL_HOST[location.hostname]}/product/${asin}`;
  currentPrice = price;

  if (!price) {
    show({ title: "Price not found", cls: "apc-grey", body: `I can't read the price on this page.<div class="apc-note">${camelLink(currentUrl)}</div>` });
    return;
  }

  show({ title: "Checking price history…", cls: "apc-grey", body: `Current price: <b>${money(price)}</b>` });

  const res = await chrome.runtime.sendMessage({ type: "history", url: currentUrl });
  if (res?.status === "ready") showVerdict(res.data);
  // otherwise wait for the background's message (see below)
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.url !== currentUrl) return;

  if (msg.type === "history-ready") {
    showVerdict(msg.data);
  }

  if (msg.type === "history-verify") {
    show({
      title: "Camel needs a quick check",
      cls: "apc-grey",
      body: `I opened CamelCamelCamel in a tab behind this one. Pass the check there: the tab closes by itself and the result shows up here.
        <div class="apc-note"><a href="#" id="apc-go">Take me to the Camel tab</a></div>`,
    });
    document.getElementById("apc-go").onclick = (e) => {
      e.preventDefault();
      chrome.runtime.sendMessage({ type: "show-camel", url: currentUrl });
    };
  }

  if (msg.type === "history-empty") {
    const texts = {
      "not-found": "CamelCamelCamel has no price history for this product yet.",
      "unreadable": "I opened CamelCamelCamel but couldn't find the lowest and highest prices. The site may have changed.",
    };
    show({ title: "No price history", cls: "apc-grey", body: `${texts[msg.reason] || texts.unreadable}<div class="apc-note">${camelLink(currentUrl)}</div>` });
  }
});

check();
// Amazon changes price/ASIN without reloading (e.g. picking a colour or size).
setInterval(check, 2000);
