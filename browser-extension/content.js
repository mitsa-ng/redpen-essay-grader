(() => {
  const STORAGE_KEY = 'redpen_active_job_id';

  const ADAPTERS = {
    chatgpt: {
      name: 'chatgpt',
      match: () => location.hostname.includes('chatgpt.com'),
      composerSelectors: [
        '#prompt-textarea',
        'div.ProseMirror[contenteditable="true"]',
        'textarea[data-id="root"]',
      ],
      fileInputSelectors: [
        'form input[type="file"][accept*="image"]',
        'form input[type="file"]',
        'input[type="file"][accept*="image"]',
        'input[type="file"]',
      ],
      sendButtonSelectors: [
        'button[data-testid="send-button"]',
        'button[aria-label*="Send"]',
        'button[aria-label*="傳送"]',
      ],
      stopButtonSelectors: [
        'button[data-testid="stop-button"]',
        'button[aria-label*="Stop"]',
        'button[aria-label*="停止"]',
      ],
      assistantMessageSelectors: [
        '[data-message-author-role="assistant"]',
        'article[data-testid^="conversation-turn-"] .markdown',
      ],
      attachmentPreviewSelectors: [
        'form img[src^="blob:"]',
        'form img[src^="data:"]',
        'form [style*="blob:"]',
        'form [data-testid*="attachment"]',
        'form button[aria-label*="Remove"]',
        'form button[aria-label*="移除"]',
      ],
    },
    claude: {
      name: 'claude',
      match: () => location.hostname.includes('claude.ai'),
      composerSelectors: [
        'div.ProseMirror[contenteditable="true"]',
        '[contenteditable="true"][role="textbox"]',
      ],
      fileInputSelectors: ['input[type="file"]'],
      sendButtonSelectors: [
        'button[aria-label*="Send"]',
        'button[aria-label*="傳送"]',
        'button[type="submit"]',
      ],
      stopButtonSelectors: [
        'button[aria-label*="Stop"]',
        'button[aria-label*="停止"]',
      ],
      assistantMessageSelectors: [
        '[data-is-streaming]',
        '.font-claude-message',
        '.font-claude-response',
        'pre code',
      ],
      attachmentPreviewSelectors: [
        'img[src^="blob:"]',
        'img[src^="data:"]',
        '[data-testid*="file-thumbnail"]',
        'button[aria-label*="Remove"]',
      ],
    },
    gemini: {
      name: 'gemini',
      match: () => location.hostname.includes('gemini.google.com'),
      composerSelectors: [
        'rich-textarea .ql-editor[contenteditable="true"]',
        'rich-textarea [contenteditable="true"]',
        'div[role="textbox"][contenteditable="true"]',
      ],
      fileInputSelectors: ['input[type="file"]'],
      sendButtonSelectors: [
        'button.send-button',
        'button[aria-label*="Send"]',
        'button[aria-label*="傳送"]',
        'button[aria-label*="提交"]',
      ],
      stopButtonSelectors: [
        'button[aria-label*="Stop"]',
        'button[aria-label*="停止"]',
      ],
      assistantMessageSelectors: [
        'model-response',
        '.model-response-text',
        'message-content',
      ],
      attachmentPreviewSelectors: [
        'img[src^="blob:"]',
        'img[src^="data:"]',
        'uploader-file-preview',
        '.file-preview',
      ],
    },
  };

  function getAdapter() {
    if (ADAPTERS.chatgpt.match()) return ADAPTERS.chatgpt;
    if (ADAPTERS.claude.match()) return ADAPTERS.claude;
    if (ADAPTERS.gemini.match()) return ADAPTERS.gemini;
    return null;
  }

  function queryFirst(selectors, root = document) {
    for (const sel of selectors) {
      const el = root.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function waitForElement(selectors, timeoutMs = 15000) {
    return new Promise((resolve) => {
      const existing = queryFirst(selectors);
      if (existing) {
        resolve(existing);
        return;
      }
      const start = Date.now();
      const timer = setInterval(() => {
        const found = queryFirst(selectors);
        if (found) {
          clearInterval(timer);
          resolve(found);
        } else if (Date.now() - start >= timeoutMs) {
          clearInterval(timer);
          resolve(null);
        }
      }, 300);
    });
  }

  function base64ToBlob(base64, mimeType) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'image/png' });
  }

  function base64ToFile(base64, mimeType, filename) {
    const blob = base64ToBlob(base64, mimeType);
    return new File([blob], filename || 'essay.png', { type: mimeType || 'image/png' });
  }

  function countAttachmentPreviews(adapter) {
    let count = 0;
    for (const sel of adapter.attachmentPreviewSelectors) {
      count += document.querySelectorAll(sel).length;
    }
    return count;
  }

  async function waitForAttachmentIncrease(adapter, beforeCount, waitMs = 750) {
    const start = Date.now();
    while (Date.now() - start < waitMs) {
      if (countAttachmentPreviews(adapter) > beforeCount) return true;
      await sleep(120);
    }
    return countAttachmentPreviews(adapter) > beforeCount;
  }

  function tryPasteImage(composer, file) {
    try {
      composer.focus();
      const dt = new DataTransfer();
      dt.items.add(file);
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      });
      composer.dispatchEvent(pasteEvent);
      return true;
    } catch {
      return false;
    }
  }

  function tryFileInputImage(adapter, composer, file) {
    const form = composer.closest('form');
    const candidates = [];
    if (form) {
      candidates.push(...Array.from(form.querySelectorAll('input[type="file"]')));
    }
    for (const sel of adapter.fileInputSelectors) {
      const found = document.querySelectorAll(sel);
      for (const el of Array.from(found)) {
        if (!candidates.includes(el)) candidates.push(el);
      }
    }

    const filesSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files')?.set;

    for (const input of candidates) {
      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        if (filesSetter) {
          filesSetter.call(input, dt.files);
        } else {
          input.files = dt.files;
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      } catch {
        // Try next file input
      }
    }
    return false;
  }

  function tryDropImage(composer, file) {
    try {
      const target = composer.closest('form') || composer;
      const dt = new DataTransfer();
      dt.items.add(file);
      for (const type of ['dragenter', 'dragover', 'drop']) {
        const ev = new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
        });
        target.dispatchEvent(ev);
      }
      return true;
    } catch {
      return false;
    }
  }

  async function writeImageToClipboard(job) {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
      const blob = base64ToBlob(job.imageBase64, job.imageMimeType || 'image/png');
      const pngBlob = blob.type === 'image/png' ? blob : await convertBlobToPng(blob);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      return true;
    } catch {
      return false;
    }
  }

  function convertBlobToPng(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((out) => {
          URL.revokeObjectURL(url);
          if (out) resolve(out);
          else reject(new Error('toBlob failed'));
        }, 'image/png');
      };
      img.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };
      img.src = url;
    });
  }

  async function attachImageVerified(adapter, composer, job) {
    const file = base64ToFile(job.imageBase64, job.imageMimeType, job.imageName);
    const before = countAttachmentPreviews(adapter);

    // Strategy 1: Synthetic ClipboardEvent paste onto composer (most reliable on ChatGPT & Gemini)
    tryPasteImage(composer, file);
    if (await waitForAttachmentIncrease(adapter, before, 800)) {
      return true;
    }

    // Strategy 2: Form-scoped <input type="file"> using native prototype setter
    tryFileInputImage(adapter, composer, file);
    if (await waitForAttachmentIncrease(adapter, before, 800)) {
      return true;
    }

    // Strategy 3: Drag & drop event onto composer form
    tryDropImage(composer, file);
    if (await waitForAttachmentIncrease(adapter, before, 800)) {
      return true;
    }

    return false;
  }

  function fillPrompt(composer, promptText) {
    composer.focus();
    if (composer.tagName === 'TEXTAREA' || composer.tagName === 'INPUT') {
      const proto = Object.getPrototypeOf(composer);
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) {
        setter.call(composer, promptText);
      } else {
        composer.value = promptText;
      }
      composer.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(composer);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const inserted = document.execCommand('insertText', false, promptText);
    if (!inserted || !(composer.textContent || '').includes('box_2d')) {
      composer.textContent = promptText;
      composer.dispatchEvent(
        new InputEvent('input', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertText',
          data: promptText,
        })
      );
    }
  }

  function getLatestAssistantText(adapter) {
    for (const sel of adapter.assistantMessageSelectors) {
      const nodes = Array.from(document.querySelectorAll(sel));
      if (nodes.length > 0) {
        const last = nodes[nodes.length - 1];
        const text = (last.innerText || last.textContent || '').trim();
        if (text) return { count: nodes.length, text };
      }
    }
    const codeBlocks = Array.from(document.querySelectorAll('pre code, pre'));
    for (let i = codeBlocks.length - 1; i >= 0; i--) {
      const text = (codeBlocks[i].innerText || codeBlocks[i].textContent || '').trim();
      if (text.includes('annotations') || text.includes('box_2d')) {
        return { count: codeBlocks.length, text };
      }
    }
    return { count: 0, text: '' };
  }

  function looksLikeGradingJson(text) {
    if (!text) return false;
    const hasKey =
      text.includes('"annotations"') ||
      text.includes('"rubricScores"') ||
      text.includes('"boxes_2d"') ||
      text.includes('"box_2d"');
    const hasBraces = text.includes('{') && text.includes('}');
    return hasKey && hasBraces;
  }

  function sendRuntimeMessage(payload) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(payload, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
          return;
        }
        resolve(resp || { ok: false });
      });
    });
  }

  function createStatusPanel(onManualCapture, onRetryPaste) {
    const existing = document.getElementById('redpen-bridge-panel');
    if (existing) existing.remove();

    const panel = document.createElement('div');
    panel.id = 'redpen-bridge-panel';
    panel.style.cssText = [
      'position:fixed',
      'right:18px',
      'bottom:18px',
      'z-index:2147483647',
      'width:310px',
      'background:#FFFFFF',
      'color:#1E1D1A',
      'border:1px solid #DFDAD0',
      'border-top:3px solid #B83227',
      'border-radius:8px',
      'box-shadow:0 4px 16px rgba(30,29,26,0.12)',
      'font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Microsoft JhengHei",sans-serif',
      'font-size:12px',
      'padding:12px',
    ].join(';');

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;';
    const title = document.createElement('strong');
    title.textContent = '紅筆作文批改橋接';
    title.style.fontSize = '13px';

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', '關閉狀態列');
    closeBtn.style.cssText =
      'border:none;background:transparent;color:#57534A;font-size:16px;cursor:pointer;padding:0 4px;';
    closeBtn.onclick = () => panel.remove();

    header.append(title, closeBtn);

    const statusText = document.createElement('div');
    statusText.style.cssText = 'color:#57534A;line-height:1.5;margin-bottom:10px;';
    statusText.textContent = '正在連線至桌面軟體...';

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:6px;';

    const captureBtn = document.createElement('button');
    captureBtn.textContent = '立即擷取回覆回傳';
    captureBtn.style.cssText =
      'flex:1;background:#B83227;color:#FFFFFF;border:none;border-radius:6px;padding:6px 8px;font-size:12px;font-weight:600;cursor:pointer;';
    captureBtn.onclick = onManualCapture;

    const retryBtn = document.createElement('button');
    retryBtn.textContent = '重貼圖片';
    retryBtn.style.cssText =
      'background:#FAF8F4;color:#1E1D1A;border:1px solid #DFDAD0;border-radius:6px;padding:6px 8px;font-size:12px;cursor:pointer;';
    retryBtn.onclick = onRetryPaste;

    actions.append(captureBtn, retryBtn);
    panel.append(header, statusText, actions);
    document.body.appendChild(panel);

    return {
      setStatus(msg) {
        statusText.textContent = msg;
      },
    };
  }

  async function waitForEnabledSendButton(adapter, timeoutMs = 4500) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const btn = queryFirst(adapter.sendButtonSelectors);
      if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
        return btn;
      }
      await sleep(250);
    }
    return null;
  }

  async function runBridgeJob(jobId) {
    const adapter = getAdapter();
    if (!adapter) return;

    let currentJob = null;
    let submittedResult = false;
    let observerTimer = null;

    const submitText = async (rawText) => {
      if (submittedResult) return;
      const resp = await sendRuntimeMessage({
        type: 'SUBMIT_RESULT',
        jobId,
        rawResponse: rawText,
        sourceUrl: location.href,
      });
      if (resp.ok) {
        submittedResult = true;
        sessionStorage.removeItem(STORAGE_KEY);
        if (observerTimer) clearInterval(observerTimer);
        panel.setStatus('已自動回傳批改結果！請切回「紅筆作文批改站」檢視視覺化標記。');
      } else {
        panel.setStatus(`回傳失敗：${resp.error || '請確認桌面軟體已開啟'}`);
      }
    };

    const panel = createStatusPanel(
      async () => {
        const latest = getLatestAssistantText(adapter);
        if (!latest.text) {
          panel.setStatus('頁面上尚未找到 AI 回覆內容，請等回覆完成後再按。');
          return;
        }
        panel.setStatus('正在回傳最新回覆至桌面軟體...');
        await submitText(latest.text);
      },
      async () => {
        if (!currentJob) return;
        const composer = await waitForElement(adapter.composerSelectors, 5000);
        if (!composer) {
          panel.setStatus('找不到輸入框，請確認已登入此網站。');
          return;
        }
        panel.setStatus('正在重新貼上圖片與評分標準...');
        const attached = await attachImageVerified(adapter, composer, currentJob);
        fillPrompt(composer, currentJob.prompt);
        if (attached) {
          panel.setStatus('已重新貼上圖片與評分標準，請按送出。');
        } else {
          const copied = await writeImageToClipboard(currentJob);
          panel.setStatus(
            copied
              ? '圖片已複製到剪貼簿！請點一下輸入框按 Cmd/Ctrl+V 貼上圖片再送出。'
              : 'Prompt 已填入，請手動把作文圖片拖進輸入框再送出。'
          );
        }
      }
    );

    const fetched = await sendRuntimeMessage({ type: 'FETCH_JOB', jobId });
    if (!fetched.ok || !fetched.job) {
      panel.setStatus(fetched.error || '無法取得批改任務，請確認桌面軟體正在執行。');
      return;
    }
    currentJob = fetched.job;

    await sendRuntimeMessage({
      type: 'UPDATE_STATUS',
      jobId,
      status: 'pasting',
      message: '已開啟網頁，正在貼上作文圖片與評分標準...',
    });
    panel.setStatus('正在尋找輸入框並貼上圖片與評分標準...');

    const composer = await waitForElement(adapter.composerSelectors, 15000);
    if (!composer) {
      panel.setStatus('找不到對話輸入框（可能尚未登入）。登入後請點擊下方「重貼圖片」。');
      await sendRuntimeMessage({
        type: 'UPDATE_STATUS',
        jobId,
        status: 'waiting_login',
        message: '等待使用者登入網頁 AI 帳號',
      });
      return;
    }

    const baselineCount = getLatestAssistantText(adapter).count;
    const attached = await attachImageVerified(adapter, composer, currentJob);
    fillPrompt(composer, currentJob.prompt);

    if (!attached) {
      panel.setStatus(
        'Prompt 已填入，但網站擋住了自動貼圖。請點「重貼圖片」複製圖片後按 Cmd/Ctrl+V，或直接拖入圖片再送出。'
      );
      await sendRuntimeMessage({
        type: 'UPDATE_STATUS',
        jobId,
        status: 'waiting_image',
        message: 'Prompt 已填入，請在網頁補貼圖片後送出（回覆完成仍會自動回傳）',
      });
    } else if (currentJob.autoSubmit) {
      panel.setStatus('圖片與評分標準已貼上，等待上傳完成後自動送出...');
      const sendBtn = await waitForEnabledSendButton(adapter, 4500);
      if (sendBtn) {
        sendBtn.click();
        panel.setStatus('已送出批改，正在等待 AI 回覆並自動回傳...');
        await sendRuntimeMessage({
          type: 'UPDATE_STATUS',
          jobId,
          status: 'submitted',
          message: '已送出圖片與評分標準，等待 AI 生成標記與座標...',
        });
      } else {
        panel.setStatus('圖片與 Prompt 已就緒，請手動按下送出鍵，完成後會自動回傳。');
      }
    } else {
      panel.setStatus('圖片與評分標準已貼上，請確認後手動按送出，回覆完成會自動回傳。');
    }

    // Watch for new assistant response stabilization
    let lastText = '';
    let stableTicks = 0;

    observerTimer = setInterval(() => {
      if (submittedResult) {
        clearInterval(observerTimer);
        return;
      }
      const isStreaming = Boolean(queryFirst(adapter.stopButtonSelectors));
      const latest = getLatestAssistantText(adapter);
      if (latest.count <= baselineCount && !looksLikeGradingJson(latest.text)) {
        return;
      }

      if (latest.text && latest.text === lastText && !isStreaming && looksLikeGradingJson(latest.text)) {
        stableTicks += 1;
        if (stableTicks >= 3) {
          void submitText(latest.text);
        }
      } else {
        lastText = latest.text;
        stableTicks = 0;
      }
    }, 800);
  }

  void sendRuntimeMessage({ type: 'PING_DESKTOP' });

  const params = new URLSearchParams(location.search);
  const urlJobId = params.get('essay_grader_job');
  if (urlJobId) {
    sessionStorage.setItem(STORAGE_KEY, urlJobId);
    void runBridgeJob(urlJobId);
  } else {
    const savedJobId = sessionStorage.getItem(STORAGE_KEY);
    if (savedJobId) {
      void runBridgeJob(savedJobId);
    }
  }
})();
