const BRIDGE_BASE = 'http://127.0.0.1:47832';
const EXT_VERSION = chrome.runtime.getManifest().version || '0.1.0';

async function pingDesktop() {
  try {
    const res = await fetch(`${BRIDGE_BASE}/api/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: EXT_VERSION, browser: 'chromium' }),
    });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    return { ok: true, status: data };
  } catch {
    return { ok: false };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('redpen-heartbeat', { periodInMinutes: 0.5 });
  void pingDesktop();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create('redpen-heartbeat', { periodInMinutes: 0.5 });
  void pingDesktop();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'redpen-heartbeat') {
    void pingDesktop();
  }
});

// Ping immediately whenever the MV3 service worker wakes up
void pingDesktop();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === 'PING_DESKTOP') {
        const result = await pingDesktop();
        sendResponse(result);
        return;
      }

      if (message.type === 'FETCH_JOB') {
        const res = await fetch(`${BRIDGE_BASE}/api/jobs/${encodeURIComponent(message.jobId)}`);
        if (!res.ok) {
          sendResponse({ ok: false, error: `找不到批改任務 (${res.status})` });
          return;
        }
        const job = await res.json();
        sendResponse({ ok: true, job });
        return;
      }

      if (message.type === 'UPDATE_STATUS') {
        const res = await fetch(
          `${BRIDGE_BASE}/api/jobs/${encodeURIComponent(message.jobId)}/status`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: message.status,
              message: message.message || null,
            }),
          }
        );
        sendResponse({ ok: res.ok });
        return;
      }

      if (message.type === 'SUBMIT_RESULT') {
        const res = await fetch(
          `${BRIDGE_BASE}/api/jobs/${encodeURIComponent(message.jobId)}/result`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rawResponse: message.rawResponse,
              sourceUrl: message.sourceUrl || null,
            }),
          }
        );
        if (!res.ok) {
          sendResponse({ ok: false, error: `回傳桌面軟體失敗 (${res.status})` });
          return;
        }
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ ok: false, error: '未知指令' });
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : '無法連線至紅筆作文批改站桌面軟體',
      });
    }
  })();

  // Keep message channel open for async response
  return true;
});
