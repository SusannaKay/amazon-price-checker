// Bridges Amazon <-> CamelCamelCamel.
// To get the price history it opens the Camel product page in a background tab
// (a real navigation, so Cloudflare treats it like a normal visit), waits for camel.js
// to read the prices, then closes the tab and sends the data to the Amazon tab.

const CACHE_HOURS = 12;
const VERIFY_NOTICE_MS = 10000;

// Pending Camel tabs live in storage.session: the service worker may be shut down
// while you're solving the Cloudflare check, and it must remember them when it wakes up.
// Shape: { "<camelTabId>": { url, amazonTabs: [id, ...] } }
async function getJobs() {
  return (await chrome.storage.session.get("jobs")).jobs || {};
}
async function saveJobs(jobs) {
  await chrome.storage.session.set({ jobs });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "history") {
    requestHistory(msg.url, sender.tab.id).then(sendResponse);
    return true;
  }
  if (msg?.type === "camel-data" || msg?.type === "camel-empty") {
    receiveFromCamel(sender.tab.id, msg);
  }
  if (msg?.type === "show-camel") {
    showCamelTab(msg.url);
  }
});

async function requestHistory(url, amazonTabId) {
  const key = "camel:" + url;
  const cached = (await chrome.storage.local.get(key))[key];
  if (cached && Date.now() - cached.at < CACHE_HOURS * 3600 * 1000) {
    return { status: "ready", data: cached.data };
  }

  const jobs = await getJobs();
  // Is a Camel tab already open for this product?
  for (const job of Object.values(jobs)) {
    if (job.url === url) {
      if (!job.amazonTabs.includes(amazonTabId)) job.amazonTabs.push(amazonTabId);
      await saveJobs(jobs);
      return { status: "waiting" };
    }
  }

  const tab = await chrome.tabs.create({ url, active: false });
  jobs[tab.id] = { url, amazonTabs: [amazonTabId] };
  await saveJobs(jobs);

  // If nothing has arrived after a while, Camel is probably asking for verification.
  setTimeout(async () => {
    const now = await getJobs();
    if (now[tab.id]) notify(now[tab.id], { type: "history-verify", url });
  }, VERIFY_NOTICE_MS);

  return { status: "waiting" };
}

async function receiveFromCamel(camelTabId, msg) {
  const jobs = await getJobs();
  const job = jobs[camelTabId];
  if (!job) return; // a Camel page you opened yourself: leave it alone
  delete jobs[camelTabId];
  await saveJobs(jobs);

  if (msg.type === "camel-data") {
    await chrome.storage.local.set({ ["camel:" + job.url]: { at: Date.now(), data: msg.data } });
    notify(job, { type: "history-ready", url: job.url, data: msg.data });
  } else {
    notify(job, { type: "history-empty", url: job.url, reason: msg.reason });
  }
  chrome.tabs.remove(camelTabId).catch(() => {});
}

async function showCamelTab(url) {
  const jobs = await getJobs();
  for (const [tabId, job] of Object.entries(jobs)) {
    if (job.url !== url) continue;
    const tab = await chrome.tabs.update(Number(tabId), { active: true }).catch(() => null);
    if (tab) chrome.windows.update(tab.windowId, { focused: true });
  }
}

function notify(job, message) {
  for (const id of job.amazonTabs) chrome.tabs.sendMessage(id, message).catch(() => {});
}

// If you close the Camel tab yourself, stop waiting for it.
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const jobs = await getJobs();
  if (!jobs[tabId]) return;
  delete jobs[tabId];
  await saveJobs(jobs);
});
