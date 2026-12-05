import type { ChatStreamEvent, Attachment, Asset } from './types';

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, status = 500, code = 'api_error') {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  let code = 'api_error';
  try {
    const data = await res.json();
    if (data?.error) message = String(data.error);
    if (data?.code) code = String(data.code);
  } catch {
    /* not json */
  }
  return new ApiError(message, res.status, code);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: {
      ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
    ...init,
  });
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const get = <T>(path: string) => api<T>(path);
export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
export const patch = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) });
export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' });

export interface ImageJob {
  id: string;
  status: 'pending' | 'done' | 'error';
  assets: Asset[];
  error: string | null;
  code: string | null;
}

/**
 * Image renders take longer than a single proxy request stays open, so the server
 * accepts the job immediately and we poll until the artwork is stored.
 */
export async function generateImageAssets(payload: Record<string, unknown>): Promise<Asset[]> {
  const started = await post<{ job: { id: string } }>('/generate/image', payload);
  const jobId = started.job.id;
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const { job } = await get<{ job: ImageJob }>(`/generate/image/jobs/${jobId}`);
    if (job.status === 'done') return job.assets;
    if (job.status === 'error') {
      throw new ApiError(job.error || 'Image generation failed.', 502, job.code || 'image_failed');
    }
  }
  throw new ApiError(
    'The render is still running. Check the Asset Library in a moment.',
    504,
    'image_timeout',
  );
}

export interface UploadedFile {
  fileId: string;
  name: string;
  mime: string;
  size: number;
}

export async function uploadFile(
  file: File | Blob,
  name: string = file instanceof File ? file.name : 'upload.bin',
  mime: string = (file instanceof File && file.type) || 'application/octet-stream',
  onProgress?: (percent: number) => void,
): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads');
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('x-file-name', encodeURIComponent(name));
    xhr.setRequestHeader('x-file-mime', mime);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve(data.upload as UploadedFile);
        } catch {
          reject(new ApiError('The upload response could not be read.', 500, 'upload_parse'));
        }
      } else {
        let message = 'Upload failed.';
        try {
          message = JSON.parse(xhr.responseText).error || message;
        } catch {
          /* ignore */
        }
        reject(new ApiError(message, xhr.status, 'upload_failed'));
      }
    };
    xhr.onerror = () => reject(new ApiError('The upload was interrupted. Check your connection and retry.', 0, 'upload_network'));
    xhr.send(file);
  });
}

export function fileUrl(fileId: string): string {
  return `/api/files/${fileId}`;
}

export async function downloadAsset(
  assetId: string,
  format: string = 'original',
  fallbackName: string = 'roforge-export',
): Promise<void> {
  const query = format && format !== 'original' ? `?format=${encodeURIComponent(format)}` : '';
  const res = await fetch(`/api/assets/${assetId}/export${query}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await parseError(res);
    throw err;
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const name = match ? decodeURIComponent(match[1]) : fallbackName;
  triggerDownload(blob, name);
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export interface StreamHandlers {
  onEvent: (event: ChatStreamEvent) => void;
  onError: (error: Error) => void;
  onClose: () => void;
}

/** Streams one assistant turn over Server-Sent Events. */
export async function streamChat(
  conversationId: string,
  body: Record<string, unknown>,
  handlers: StreamHandlers,
  signal: AbortSignal,
  regenerate = false,
): Promise<void> {
  const path = regenerate
    ? `/api/chat/${conversationId}/regenerate`
    : `/api/chat/${conversationId}`;
  try {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) {
      const err = await parseError(res);
      handlers.onError(err);
      return;
    }
    if (!res.body) {
      handlers.onError(new ApiError('The response stream could not be opened.', 500, 'stream_unavailable'));
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';
      for (const chunk of chunks) {
        const line = chunk.split('\n').find((l) => l.startsWith('data:'));
        if (!line) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          handlers.onEvent(JSON.parse(payload) as ChatStreamEvent);
        } catch {
          /* skip malformed frame */
        }
      }
    }
    handlers.onClose();
  } catch (err) {
    const error = err as Error;
    if (error.name === 'AbortError') {
      handlers.onClose();
      return;
    }
    handlers.onError(error);
  }
}

export function attachmentFor(upload: UploadedFile, kind: Attachment['kind'], frames?: Attachment['frames']): Attachment {
  return {
    fileId: upload.fileId,
    name: upload.name,
    mime: upload.mime,
    size: upload.size,
    kind,
    frames,
  };
}
