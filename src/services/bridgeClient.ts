import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { AiProvider, BridgeJobEvent, BridgeStatus } from '../types/grading';

const LOCAL_BRIDGE_BASE = 'http://127.0.0.1:47832';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function getBridgeStatus(): Promise<BridgeStatus> {
  if (isTauriRuntime()) {
    return invoke<BridgeStatus>('get_bridge_status');
  }
  try {
    const res = await fetch(`${LOCAL_BRIDGE_BASE}/api/health`);
    if (res.ok) {
      return (await res.json()) as BridgeStatus;
    }
  } catch {
    // Bridge not running in pure browser dev mode
  }
  return {
    running: false,
    port: 47832,
    extensionConnected: false,
    extensionLastSeenMs: null,
    extensionVersion: null,
  };
}

export interface CreateAndOpenJobParams {
  provider: AiProvider;
  prompt: string;
  imageBase64: string;
  imageMimeType: string;
  imageName: string;
  autoSubmit: boolean;
}

export interface OpenJobResult {
  jobId: string;
  url: string;
  port: number;
}

const PROVIDER_BASE_URLS: Record<AiProvider, string> = {
  chatgpt: 'https://chatgpt.com/',
  claude: 'https://claude.ai/new',
  gemini: 'https://gemini.google.com/app',
};

export async function createAndOpenJob(params: CreateAndOpenJobParams): Promise<OpenJobResult> {
  if (isTauriRuntime()) {
    return invoke<OpenJobResult>('create_and_open_job', { request: params });
  }
  // Browser preview fallback: try local bridge if running, otherwise open provider tab directly
  try {
    const res = await fetch(`${LOCAL_BRIDGE_BASE}/api/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const job = (await res.json()) as { jobId: string };
      const url = `${PROVIDER_BASE_URLS[params.provider]}?essay_grader_job=${job.jobId}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      return { jobId: job.jobId, url, port: 47832 };
    }
  } catch {
    // Ignore and fall back to opening plain URL
  }
  const fallbackUrl = PROVIDER_BASE_URLS[params.provider];
  window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
  return { jobId: `manual-${Date.now()}`, url: fallbackUrl, port: 47832 };
}

export async function getJobState(jobId: string): Promise<{
  status: string;
  statusMessage?: string | null;
  rawResponse?: string | null;
} | null> {
  if (isTauriRuntime()) {
    return invoke('get_job_state', { jobId });
  }
  try {
    const res = await fetch(`${LOCAL_BRIDGE_BASE}/api/jobs/${encodeURIComponent(jobId)}`);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function onBridgeJobEvent(
  handler: (event: BridgeJobEvent) => void
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<BridgeJobEvent>('bridge-job-event', (e) => handler(e.payload));
  }
  return () => {};
}

export async function getExtensionFolderPath(): Promise<string | null> {
  if (isTauriRuntime()) {
    return invoke<string | null>('get_extension_folder_path');
  }
  return null;
}

export async function openExtensionFolder(): Promise<string> {
  if (isTauriRuntime()) {
    return invoke<string>('open_extension_folder');
  }
  throw new Error('請在桌面應用程式中點擊開啟，或直接前往專案的 browser-extension 資料夾。');
}

export async function saveExportedFile(
  defaultFilename: string,
  extension: 'png' | 'pdf',
  base64Data: string
): Promise<string | null> {
  if (isTauriRuntime()) {
    return invoke<string | null>('save_base64_file', {
      defaultFilename,
      extension,
      base64Data,
    });
  }
  const mime = extension === 'png' ? 'image/png' : 'application/pdf';
  const link = document.createElement('a');
  link.href = `data:${mime};base64,${base64Data}`;
  link.download = defaultFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return defaultFilename;
}
