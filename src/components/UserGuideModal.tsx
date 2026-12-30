import React, { useEffect, useState } from 'react';

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
  onOpenExtensionGuide: () => void;
}

type GuideTab = 'quickstart' | 'canvas' | 'faq';

const WorkflowOverviewDiagram: React.FC = () => (
  <figure className="rounded-md border border-line bg-inset p-3">
    <svg
      viewBox="0 0 600 132"
      role="img"
      aria-label="四步批改流程圖：評分標準、作文圖片、瀏覽器 AI 網頁自動貼圖與回傳、畫布座標視覺化"
      className="h-auto w-full"
    >
      <rect x="0" y="0" width="600" height="132" rx="6" fill="#FAF8F4" />

      {/* Step 1 */}
      <rect x="12" y="18" width="124" height="84" rx="6" fill="#FFFFFF" stroke="#DFDAD0" />
      <rect x="20" y="26" width="18" height="18" rx="3" fill="#B83227" />
      <text x="29" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">1</text>
      <text x="44" y="39" fill="#1E1D1A" fontSize="11" fontWeight="700">評分標準</text>
      <rect x="20" y="52" width="108" height="10" rx="2" fill="#F4F1EA" />
      <rect x="20" y="67" width="84" height="10" rx="2" fill="#F4F1EA" />
      <text x="20" y="92" fill="#57534A" fontSize="9">自由輸入向度與配分</text>

      {/* Arrow 1 -> 2 */}
      <path d="M138 60 L156 60" stroke="#B83227" strokeWidth="1.8" />
      <polygon points="156,56 163,60 156,64" fill="#B83227" />

      {/* Step 2 */}
      <rect x="164" y="18" width="124" height="84" rx="6" fill="#FFFFFF" stroke="#DFDAD0" />
      <rect x="172" y="26" width="18" height="18" rx="3" fill="#B83227" />
      <text x="181" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">2</text>
      <text x="196" y="39" fill="#1E1D1A" fontSize="11" fontWeight="700">作文圖片</text>
      <rect x="176" y="50" width="98" height="30" rx="3" fill="#FAF8F4" stroke="#DFDAD0" strokeDasharray="3 2" />
      <line x1="184" y1="60" x2="262" y2="60" stroke="#57534A" strokeWidth="1.2" opacity="0.5" />
      <line x1="184" y1="69" x2="246" y2="69" stroke="#57534A" strokeWidth="1.2" opacity="0.5" />
      <text x="172" y="92" fill="#57534A" fontSize="9">拖曳或 Cmd/Ctrl+V</text>

      {/* Arrow 2 -> 3 */}
      <path d="M290 60 L308 60" stroke="#B83227" strokeWidth="1.8" />
      <polygon points="308,56 315,60 308,64" fill="#B83227" />

      {/* Step 3 */}
      <rect x="316" y="18" width="124" height="84" rx="6" fill="#FFFFFF" stroke="#B83227" strokeWidth="1.5" />
      <rect x="324" y="26" width="18" height="18" rx="3" fill="#B83227" />
      <text x="333" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">3</text>
      <text x="348" y="39" fill="#1E1D1A" fontSize="11" fontWeight="700">網頁 AI 批改</text>
      <rect x="324" y="51" width="33" height="16" rx="3" fill="#FDF2F0" stroke="#DFDAD0" />
      <text x="340" y="62" textAnchor="middle" fill="#1E1D1A" fontSize="8.5" fontWeight="600">Gemini</text>
      <rect x="361" y="51" width="35" height="16" rx="3" fill="#FAF8F4" stroke="#DFDAD0" />
      <text x="378" y="62" textAnchor="middle" fill="#1E1D1A" fontSize="8.5" fontWeight="600">GPT</text>
      <rect x="400" y="51" width="33" height="16" rx="3" fill="#FAF8F4" stroke="#DFDAD0" />
      <text x="416" y="62" textAnchor="middle" fill="#1E1D1A" fontSize="8.5" fontWeight="600">Claude</text>
      <text x="324" y="81" fill="#1C7447" fontSize="9" fontWeight="600">自動貼圖並回傳座標</text>
      <text x="324" y="94" fill="#57534A" fontSize="8.5">使用原本已登入瀏覽器</text>

      {/* Arrow 3 -> 4 */}
      <path d="M442 60 L460 60" stroke="#B83227" strokeWidth="1.8" />
      <polygon points="460,56 467,60 460,64" fill="#B83227" />

      {/* Step 4 */}
      <rect x="468" y="18" width="120" height="84" rx="6" fill="#FFFFFF" stroke="#DFDAD0" />
      <rect x="476" y="26" width="18" height="18" rx="3" fill="#B83227" />
      <text x="485" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">4</text>
      <text x="500" y="39" fill="#1E1D1A" fontSize="11" fontWeight="700">視覺化批改</text>
      <rect x="476" y="50" width="60" height="30" rx="2" fill="#FAF8F4" stroke="#DFDAD0" />
      <rect x="481" y="55" width="24" height="8" fill="rgba(201,51,38,0.18)" stroke="#C93326" strokeWidth="1" />
      <rect x="498" y="68" width="32" height="8" fill="rgba(184,93,0,0.18)" stroke="#B85D00" strokeWidth="1" />
      <rect x="540" y="50" width="40" height="30" rx="2" fill="#FDF2F0" stroke="#DFDAD0" />
      <text x="560" y="68" textAnchor="middle" fill="#B83227" fontSize="10" fontWeight="700">18/20</text>
      <text x="476" y="92" fill="#57534A" fontSize="9">微調標記 + 匯出 PNG</text>

      {/* Bottom caption */}
      <text x="300" y="121" textAnchor="middle" fill="#57534A" fontSize="9.5">
        本機橋接 (127.0.0.1:47832) 僅在電腦內部傳遞圖片與批改標記，不經第三方伺服器
      </text>
    </svg>
  </figure>
);

const ExtensionInstallDiagram: React.FC = () => (
  <figure className="rounded-md border border-line bg-inset p-3">
    <svg
      viewBox="0 0 600 156"
      role="img"
      aria-label="在瀏覽器擴充功能頁面開啟開發人員模式並載入未封裝項目的操作示意圖"
      className="h-auto w-full"
    >
      {/* Browser chrome frame */}
      <rect x="8" y="8" width="584" height="140" rx="8" fill="#FFFFFF" stroke="#DFDAD0" />
      <rect x="8" y="8" width="584" height="30" rx="8" fill="#F4F1EA" />
      <circle cx="24" cy="23" r="4.5" fill="#DFDAD0" />
      <circle cx="38" cy="23" r="4.5" fill="#DFDAD0" />
      <circle cx="52" cy="23" r="4.5" fill="#DFDAD0" />

      {/* URL bar */}
      <rect x="72" y="14" width="230" height="18" rx="4" fill="#FFFFFF" stroke="#DFDAD0" />
      <text x="82" y="26" fill="#1E1D1A" fontSize="10" fontWeight="600">chrome://extensions</text>

      {/* Step A callout: Developer mode toggle */}
      <rect x="448" y="48" width="128" height="24" rx="5" fill="#FDF2F0" stroke="#B83227" strokeWidth="1.4" />
      <text x="458" y="63" fill="#1E1D1A" fontSize="10" fontWeight="600">開發人員模式</text>
      <rect x="536" y="54" width="28" height="12" rx="6" fill="#B83227" />
      <circle cx="557" cy="60" r="4.5" fill="#FFFFFF" />
      <rect x="448" y="78" width="128" height="18" rx="3" fill="#B83227" />
      <text x="512" y="90" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">1. 先打開右上角開關</text>

      {/* Step B callout: Load unpacked */}
      <rect x="24" y="48" width="132" height="26" rx="5" fill="#FDF2F0" stroke="#B83227" strokeWidth="1.4" />
      <text x="90" y="65" textAnchor="middle" fill="#B83227" fontSize="10.5" fontWeight="700">載入未封裝項目</text>
      <rect x="24" y="80" width="132" height="18" rx="3" fill="#1E1D1A" />
      <text x="90" y="92" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="600">2. 點擊此按鈕選資料夾</text>

      {/* Arrow to folder card */}
      <path d="M162 61 L202 61" stroke="#B83227" strokeWidth="1.6" />
      <polygon points="202,57 209,61 202,65" fill="#B83227" />

      {/* Step C callout: Folder */}
      <rect x="212" y="46" width="218" height="86" rx="6" fill="#FAF8F4" stroke="#DFDAD0" />
      <text x="224" y="64" fill="#57534A" fontSize="9.5" fontWeight="600">3. 選擇以下資料夾（已自動同步）：</text>
      <rect x="224" y="72" width="194" height="28" rx="4" fill="#FFFFFF" stroke="#B83227" strokeDasharray="3 2" />
      <text x="234" y="89" fill="#1E1D1A" fontSize="10" fontWeight="700">文件 / 紅筆作文批改站-擴充功能</text>
      <text x="224" y="118" fill="#1C7447" fontSize="9.5" fontWeight="600">載入後右上角燈號會自動變綠「已連線」</text>
    </svg>
  </figure>
);

const CanvasInteractionDiagram: React.FC = () => (
  <figure className="rounded-md border border-line bg-inset p-3">
    <svg
      viewBox="0 0 600 180"
      role="img"
      aria-label="畫布標記框操作示意圖：四色標記分類、按住拖曳移動、拉動右下角方塊調整大小、右側評分卡聯動"
      className="h-auto w-full"
    >
      <rect x="0" y="0" width="600" height="180" rx="6" fill="#F4F1EA" />

      {/* Essay sheet */}
      <rect x="16" y="14" width="352" height="152" rx="4" fill="#FFFFFF" stroke="#DFDAD0" />
      <line x1="30" y1="38" x2="350" y2="38" stroke="#DFDAD0" strokeWidth="1" />
      <line x1="30" y1="68" x2="350" y2="68" stroke="#DFDAD0" strokeWidth="1" />
      <line x1="30" y1="98" x2="350" y2="98" stroke="#DFDAD0" strokeWidth="1" />
      <line x1="30" y1="128" x2="350" y2="128" stroke="#DFDAD0" strokeWidth="1" />

      <text x="34" y="34" fill="#57534A" fontSize="11">Yesterday I recieved a letter from my friend.</text>
      <text x="34" y="64" fill="#57534A" fontSize="11">We go to the mountain and enjoyed the view.</text>
      <text x="34" y="94" fill="#57534A" fontSize="11">I want to open the light before sleeping.</text>
      <text x="34" y="124" fill="#57534A" fontSize="11">The sunrise painted the sky with golden hues.</text>

      {/* Box 1: Spelling (selected with resize handle) */}
      <rect x="103" y="21" width="54" height="18" fill="rgba(201,51,38,0.16)" stroke="#C93326" strokeWidth="2" />
      <rect x="102" y="8" width="16" height="13" rx="2" fill="#C93326" />
      <text x="110" y="18" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">1</text>
      {/* Resize handle */}
      <rect x="152" y="34" width="8" height="8" rx="1" fill="#C93326" stroke="#FFFFFF" strokeWidth="1.2" />

      {/* Callout for drag/resize */}
      <line x1="160" y1="38" x2="214" y2="48" stroke="#C93326" strokeWidth="1.2" strokeDasharray="2 2" />
      <rect x="214" y="40" width="144" height="20" rx="4" fill="#C93326" />
      <text x="286" y="53" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="600">拖曳框體移動 / 拉右下角縮放</text>

      {/* Box 2: Grammar */}
      <rect x="52" y="51" width="22" height="18" fill="rgba(184,93,0,0.16)" stroke="#B85D00" strokeWidth="1.8" />
      <rect x="51" y="39" width="16" height="12" rx="2" fill="#B85D00" />
      <text x="59" y="48" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">2</text>

      {/* Box 3: Semantic */}
      <rect x="92" y="81" width="82" height="18" fill="rgba(27,94,158,0.16)" stroke="#1B5E9E" strokeWidth="1.8" />
      <rect x="91" y="69" width="16" height="12" rx="2" fill="#1B5E9E" />
      <text x="99" y="78" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">3</text>

      {/* Box 4: Praise */}
      <rect x="94" y="111" width="168" height="18" fill="rgba(28,116,71,0.16)" stroke="#1C7447" strokeWidth="1.8" />
      <rect x="93" y="99" width="16" height="12" rx="2" fill="#1C7447" />
      <text x="101" y="108" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">4</text>

      {/* Legend strip */}
      <rect x="28" y="142" width="10" height="10" rx="2" fill="#C93326" />
      <text x="42" y="151" fill="#1E1D1A" fontSize="9.5">拼字</text>
      <rect x="82" y="142" width="10" height="10" rx="2" fill="#B85D00" />
      <text x="96" y="151" fill="#1E1D1A" fontSize="9.5">文法</text>
      <rect x="136" y="142" width="10" height="10" rx="2" fill="#1B5E9E" />
      <text x="150" y="151" fill="#1E1D1A" fontSize="9.5">語意用字</text>
      <rect x="210" y="142" width="10" height="10" rx="2" fill="#1C7447" />
      <text x="224" y="151" fill="#1E1D1A" fontSize="9.5">佳句亮點</text>

      {/* Sync arrow to right sidebar */}
      <path d="M372 90 L394 90" stroke="#B83227" strokeWidth="1.6" />
      <polygon points="394,86 401,90 394,94" fill="#B83227" />

      {/* Right sidebar preview */}
      <rect x="404" y="14" width="180" height="152" rx="6" fill="#FFFFFF" stroke="#DFDAD0" />
      <text x="416" y="34" fill="#1E1D1A" fontSize="11" fontWeight="700">評分總表</text>
      <text x="572" y="34" textAnchor="end" fill="#B83227" fontSize="12" fontWeight="700">17.5 / 20</text>
      <line x1="416" y1="42" x2="572" y2="42" stroke="#DFDAD0" />

      <rect x="416" y="50" width="156" height="38" rx="4" fill="#FDF2F0" stroke="#B83227" />
      <text x="424" y="65" fill="#C93326" fontSize="9.5" fontWeight="700">#1 拼字：recieved -&gt; received</text>
      <text x="424" y="79" fill="#57534A" fontSize="9">點擊與左圖標記框雙向聚焦</text>

      <rect x="416" y="96" width="156" height="28" rx="4" fill="#FAF8F4" stroke="#DFDAD0" />
      <text x="424" y="114" fill="#B85D00" fontSize="9.5" fontWeight="600">#2 文法：go -&gt; went</text>

      <rect x="416" y="132" width="156" height="24" rx="4" fill="#B83227" />
      <text x="494" y="148" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">匯出高解析 PNG / PDF</text>
    </svg>
  </figure>
);

const FloatingBridgePillDiagram: React.FC = () => (
  <figure className="rounded-md border border-line bg-inset p-3">
    <svg
      viewBox="0 0 600 116"
      role="img"
      aria-label="AI 網頁右下角橋接狀態列示意圖：顯示狀態、立即擷取回覆回傳按鈕與重貼圖片按鈕"
      className="h-auto w-full"
    >
      <rect x="0" y="0" width="600" height="116" rx="6" fill="#FAF8F4" />

      {/* Mock floating card */}
      <rect x="16" y="14" width="268" height="88" rx="8" fill="#FFFFFF" stroke="#DFDAD0" />
      <rect x="16" y="14" width="268" height="4" rx="2" fill="#B83227" />
      <text x="28" y="36" fill="#1E1D1A" fontSize="11" fontWeight="700">紅筆作文批改橋接</text>
      <text x="28" y="54" fill="#57534A" fontSize="9.5">已送出批改，正在等待 AI 回覆並自動回傳...</text>
      <rect x="28" y="66" width="152" height="24" rx="5" fill="#B83227" />
      <text x="104" y="82" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">立即擷取回覆回傳</text>
      <rect x="188" y="66" width="84" height="24" rx="5" fill="#FAF8F4" stroke="#DFDAD0" />
      <text x="230" y="82" textAnchor="middle" fill="#1E1D1A" fontSize="10" fontWeight="600">重貼圖片</text>

      {/* Explanations */}
      <line x1="286" y1="36" x2="314" y2="36" stroke="#57534A" strokeWidth="1.2" />
      <text x="320" y="39" fill="#1E1D1A" fontSize="10" fontWeight="600">出現在 ChatGPT / Claude / Gemini 右下角</text>

      <line x1="286" y1="68" x2="314" y2="68" stroke="#B83227" strokeWidth="1.2" />
      <text x="320" y="66" fill="#B83227" fontSize="10" fontWeight="700">「立即擷取回覆回傳」</text>
      <text x="320" y="80" fill="#57534A" fontSize="9.5">若 AI 已輸出完畢但未自動送回，點此一鍵回傳</text>

      <text x="320" y="98" fill="#57534A" fontSize="9.5">「重貼圖片」：剛登入完網站時可補貼一次圖片</text>
    </svg>
  </figure>
);

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  open,
  onClose,
  onOpenExtensionGuide,
}) => {
  const [tab, setTab] = useState<GuideTab>('quickstart');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-lg border border-line bg-sheet shadow-sm">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id="user-guide-title" className="text-base font-semibold text-ink">
              紅筆作文批改站 使用教學
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              免 API 費、直接使用您已登入的 ChatGPT / Claude / Gemini 網頁版批改作文圖片並視覺化呈現。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉使用教學"
            className="rounded px-2 py-1 text-sm text-muted hover:bg-inset hover:text-ink"
          >
            ×
          </button>
        </div>

        {/* Tabs */}
        <div role="tablist" className="flex gap-1 border-b border-line bg-inset px-5 pt-2">
          {(
            [
              { id: 'quickstart', label: '四步批改流程' },
              { id: 'canvas', label: '座標微調與匯出' },
              { id: 'faq', label: '常見問題排解' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`rounded-t-md border-x border-t px-3.5 py-2 text-xs font-medium ${
                  active
                    ? 'border-line bg-sheet text-redpen'
                    : 'border-transparent bg-transparent text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-ink">
          {tab === 'quickstart' && (
            <>
              <WorkflowOverviewDiagram />

              <div className="space-y-2.5 rounded-md border border-line bg-inset p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink">首次使用前置步驟（只需做一次，約 30 秒）</p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenExtensionGuide();
                    }}
                    className="shrink-0 rounded border border-line bg-sheet px-2.5 py-1 text-xs font-medium text-redpen hover:bg-redpen-soft"
                  >
                    前往擴充功能設定
                  </button>
                </div>
                <ExtensionInstallDiagram />
              </div>

              <ol className="space-y-2.5">
                <li className="rounded-md border border-line p-3">
                  <p className="font-semibold text-ink">步驟 1：設定評分標準與配分</p>
                  <p className="mt-1 text-muted">
                    在左側輸入標準名稱、作文語言、各向度名稱與配分（例如：內容 5 分、組織 5 分、文法句構 5 分、字彙拼字 5 分），系統會自動計算總分。按「儲存」或「另存」可把常用的段考、學測、IELTS 評分表留在本地重複切換。
                  </p>
                </li>
                <li className="rounded-md border border-line p-3">
                  <p className="font-semibold text-ink">步驟 2：載入學生作文圖片</p>
                  <p className="mt-1 text-muted">
                    支援直接拖曳照片進左側區塊、點擊「選擇圖片檔案」，或在視窗內直接按 <code className="rounded bg-inset px-1 py-0.5">Cmd+V / Ctrl+V</code> 貼上截圖。可一次載入多張作文圖片依序批改。
                  </p>
                </li>
                <li className="rounded-md border border-line p-3">
                  <p className="font-semibold text-ink">步驟 3：開啟 Gemini / ChatGPT / Claude 自動批改</p>
                  <p className="mt-1 text-muted">
                    點擊任一 AI 按鈕，系統會開啟您原本的瀏覽器分頁，擴充功能會自動貼上圖片與帶入評分標準的 Prompt 並送出（圖片座標定位建議優先使用 Gemini）。等 AI 輸出完成，擴充功能會自動將標記與座標傳回桌面軟體。
                  </p>
                </li>
                <li className="rounded-md border border-line p-3">
                  <p className="font-semibold text-ink">步驟 4：檢視視覺化標記、微調與匯出</p>
                  <p className="mt-1 text-muted">
                    結果回傳後，原圖會即時疊加四色標記框（拼字紅、文法橘、語意用字藍、佳句亮點綠），右側同步顯示各項配分得分、總評與編號批改建議。
                  </p>
                </li>
              </ol>
            </>
          )}

          {tab === 'canvas' && (
            <div className="space-y-3">
              <CanvasInteractionDiagram />

              <div className="rounded-md border border-line p-3">
                <p className="font-semibold text-ink">拖曳與縮放微調標記框</p>
                <p className="mt-1 text-muted">
                  手寫作文有時會出現 1 至 2 行的座標微偏。點選圖片上任意標記框（或點右側清單項目），即可直接按住框體拖曳移動位置，或拖曳框體右下角的色塊調整大小；點擊圖片空白處可取消選取。
                </p>
              </div>
              <div className="rounded-md border border-line p-3">
                <p className="font-semibold text-ink">手動框選新增標記與修改評語</p>
                <p className="mt-1 text-muted">
                  點擊畫布工具列的「+ 手動框選標記」，即可在圖片上直接拉出新標記框。右側每張標記卡片皆可點「編輯」修改錯誤類型、原文、建議改法與說明；各項配分也可直接輸入數字微調，總分會即時重算。
                </p>
              </div>
              <div className="rounded-md border border-line p-3">
                <p className="font-semibold text-ink">匯出高解析 PNG 與 PDF 批改報告</p>
                <p className="mt-1 text-muted">
                  點擊右側「匯出標註 PNG」會將原圖、標記框、編號與右側評分總表合成為一張高解析圖檔，方便直接傳給學生或家長；點擊「列印 / PDF」可開啟系統列印視窗直接另存 PDF 或紙本列印。
                </p>
              </div>
            </div>
          )}

          {tab === 'faq' && (
            <div className="space-y-3">
              <FloatingBridgePillDiagram />

              <div className="rounded-md border border-line p-3">
                <p className="font-semibold text-ink">右上角一直顯示「尚未偵測到連線」怎麼辦？</p>
                <p className="mt-1 text-muted">
                  請確認已在瀏覽器的 <code className="rounded bg-inset px-1 py-0.5">chrome://extensions</code>（或 <code className="rounded bg-inset px-1 py-0.5">edge://extensions</code>）載入「紅筆作文批改站-擴充功能」且保持啟用。載入後點一下擴充功能圖示的「重新檢查連線」，或直接打開任一 AI 網頁即可立刻連上。
                </p>
              </div>
              <div className="rounded-md border border-line p-3">
                <p className="font-semibold text-ink">如果 AI 網頁改版導致自動貼圖或自動回傳沒反應？</p>
                <p className="mt-1 text-muted">
                  網頁右下角的橋接狀態列提供「重貼圖片」與「立即擷取回覆回傳」兩顆手動按鈕；若仍無法自動抓取，也可直接複製 AI 回覆全文，回到桌面軟體左側步驟 3 點「手動貼回 JSON」貼上即可照常視覺化。
                </p>
              </div>
              <div className="rounded-md border border-line p-3">
                <p className="font-semibold text-ink">為什麼需要裝瀏覽器擴充，而不是把網頁包進軟體裡？</p>
                <p className="mt-1 text-muted">
                  把瀏覽器包進軟體（例如 Electron）會額外佔用 500 MB 到 1 GB 以上記憶體，且 Google 登入常被風控擋住。透過輕量擴充功能橋接您原本的瀏覽器，軟體本體僅約 10 MB、省記憶體，且能直接沿用您已登入的帳號。
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-redpen px-4 py-1.5 text-xs font-semibold text-white hover:bg-redpen-hover"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
};
