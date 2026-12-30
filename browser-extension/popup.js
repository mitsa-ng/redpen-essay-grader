const stateEl = document.getElementById('bridge-state');
const recheckBtn = document.getElementById('recheck-btn');

function check() {
  if (stateEl) {
    stateEl.textContent = '檢查中...';
    stateEl.className = '';
  }
  chrome.runtime.sendMessage({ type: 'PING_DESKTOP' }, (resp) => {
    if (!stateEl) return;
    if (resp && resp.ok) {
      stateEl.textContent = '已連線 (47832)';
      stateEl.className = 'ok';
    } else {
      stateEl.textContent = '未偵測到桌面軟體';
      stateEl.className = 'off';
    }
  });
}

if (recheckBtn) {
  recheckBtn.addEventListener('click', check);
}
check();
