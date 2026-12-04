import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp, get, post, patch, del, withProject } from '../state/AppContext';
import { Button, Card, Chip, EmptyState, ErrorNote, Field, KindBadge, Modal, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import { Markdown } from '../components/Markdown';
import {
  attachmentFor,
  downloadAsset,
  fileUrl,
  streamChat,
  uploadFile,
  type UploadedFile,
} from '../lib/api';
import { copyToClipboard, extractVideoFrames, humanSize, timeAgo } from '../lib/media';
import type { Attachment, ChatMessage, ChatStreamEvent, Conversation, ToolEvent } from '../lib/types';

interface PendingUpload {
  key: string;
  name: string;
  kind: Attachment['kind'];
  size: number;
  progress: number;
  previewUrl?: string;
  frames?: { time: number; url: string }[];
  attachment?: Attachment;
  error?: string;
}

interface StreamState {
  content: string;
  toolEvents: ToolEvent[];
  assets: { id: string; title: string; kind: string; fileId: string }[];
  error: string | null;
}

const emptyStream = (): StreamState => ({ content: '', toolEvents: [], assets: [], error: null });

export default function ChatPage() {
  const { activeProject, activeProjectId, toast, bumpAssets, setPanel, refreshProjects } = useApp();
  const [params, setParams] = useSearchParams();
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(params.get('c'));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState(params.get('prompt') || '');
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [stream, setStream] = useState<StreamState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showList, setShowList] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const autoSent = useRef(false);

  const streaming = stream !== null;

  const loadConversations = useCallback(async () => {
    try {
      const data = await get<{ conversations: Conversation[] }>(withProject('/conversations', activeProjectId));
      setConversations(data.conversations);
      return data.conversations;
    } catch {
      setConversations([]);
      return [];
    }
  }, [activeProjectId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let alive = true;
    setLoadingMessages(true);
    get<{ messages: ChatMessage[] }>(`/conversations/${activeId}`)
      .then((data) => {
        if (alive) setMessages(data.messages);
      })
      .catch((err) => {
        if (alive) setError(err?.message || 'This conversation could not be loaded.');
      })
      .finally(() => {
        if (alive) setLoadingMessages(false);
      });
    return () => {
      alive = false;
    };
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, stream?.content, stream?.toolEvents.length]);

  useEffect(() => {
    const prompt = params.get('prompt');
    if (prompt && !autoSent.current && conversations !== null) {
      autoSent.current = true;
      setInput('');
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('prompt');
        return next;
      }, { replace: true });
      void sendMessage(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, params]);

  useEffect(() => {
    setPanel({
      title: 'Conversation',
      content: (
        <div className="stack" style={{ gap: 12 }}>
          <p className="small muted">
            RoForge AI keeps the current project, its assets and this thread in context. Attach screenshots, video or
            scripts and it will use them.
          </p>
          <div className="stack" style={{ gap: 6 }}>
            <strong className="small">Active project</strong>
            <span className="small muted">{activeProject?.name || 'No project'}</span>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <strong className="small">Conversation</strong>
            <span className="small muted">
              {conversations?.find((c) => c.id === activeId)?.title || 'New conversation'}
            </span>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <strong className="small">Attachments supported</strong>
            <span className="small muted">Images, video frames, audio, Luau scripts, JSON and model files.</span>
          </div>
        </div>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, activeProject?.name, conversations?.length]);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 6);
    for (const file of list) {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`;
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      const kind: Attachment['kind'] = isVideo ? 'video' : isImage ? 'image' : file.type.startsWith('audio/') ? 'audio' : 'file';
      const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
      setUploads((prev) => [...prev, { key, name: file.name, kind, size: file.size, progress: 0, previewUrl }]);

      try {
        const update = (progress: number) =>
          setUploads((prev) => prev.map((u) => (u.key === key ? { ...u, progress } : u)));

        if (isVideo) {
          update(12);
          const extracted = await extractVideoFrames(file, 6);
          const frames: { fileId: string; mime: string; time: number }[] = [];
          const previews: { time: number; url: string }[] = [];
          for (let i = 0; i < extracted.frames.length; i += 1) {
            const frame = extracted.frames[i];
            const uploaded = await uploadFile(
              new File([frame.blob], `frame-${i + 1}.jpg`, { type: 'image/jpeg' }),
              `frame-${i + 1}.jpg`,
              'image/jpeg',
            );
            frames.push({ fileId: uploaded.fileId, mime: uploaded.mime, time: frame.time });
            previews.push({ time: frame.time, url: fileUrl(uploaded.fileId) });
            update(12 + Math.round(((i + 1) / Math.max(1, extracted.frames.length)) * 60));
          }
          const videoUpload = await uploadFile(file, file.name, file.type || 'video/mp4', update);
          setUploads((prev) =>
            prev.map((u) =>
              u.key === key
                ? {
                    ...u,
                    progress: 100,
                    frames: previews,
                    previewUrl: previews[0]?.url,
                    attachment: attachmentFor(videoUpload, 'video', frames),
                    error: extracted.error,
                  }
                : u,
            ),
          );
        } else {
          const uploaded: UploadedFile = await uploadFile(file, file.name, file.type || 'application/octet-stream', update);
          setUploads((prev) =>
            prev.map((u) =>
              u.key === key ? { ...u, progress: 100, attachment: attachmentFor(uploaded, kind) } : u,
            ),
          );
        }
      } catch (err) {
        setUploads((prev) =>
          prev.map((u) => (u.key === key ? { ...u, error: (err as Error).message, progress: 0 } : u)),
        );
      }
    }
  };

  const removeUpload = (key: string) => {
    setUploads((prev) => prev.filter((u) => u.key !== key));
  };

  const ensureConversation = async (seed: string): Promise<Conversation> => {
    if (activeId) {
      const existing = conversations?.find((c) => c.id === activeId);
      if (existing) return existing;
      return { id: activeId } as Conversation;
    }
    const data = await post<{ conversation: Conversation }>('/conversations', {
      projectId: activeProjectId,
      title: seed.slice(0, 70) || 'New conversation',
    });
    setActiveId(data.conversation.id);
    setParams({ c: data.conversation.id }, { replace: true });
    setConversations((prev) => [data.conversation, ...(prev || [])]);
    return data.conversation;
  };

  const handleEvent = (event: ChatStreamEvent) => {
    if (event.type === 'delta' && event.text) {
      setStream((prev) => (prev ? { ...prev, content: prev.content + event.text } : prev));
    } else if (event.type === 'tool' && event.name) {
      setStream((prev) =>
        prev
          ? {
              ...prev,
              toolEvents: [
                ...prev.toolEvents,
                { name: event.name!, status: event.status || 'ok', summary: event.summary, args: event.args },
              ],
            }
          : prev,
      );
    } else if (event.type === 'asset' && event.asset) {
      setStream((prev) =>
        prev
          ? {
              ...prev,
              assets: [
                ...prev.assets,
                { id: event.asset!.id, title: event.asset!.title, kind: event.asset!.kind, fileId: event.asset!.fileId },
              ],
            }
          : prev,
      );
      bumpAssets();
    } else if (event.type === 'error') {
      setStream((prev) => (prev ? { ...prev, error: event.message || 'The assistant failed.' } : prev));
    } else if (event.type === 'saved' && event.message) {
      const saved = event.message as unknown as ChatMessage;
      setMessages((prev) => [...prev, saved]);
      setStream(null);
    }
  };

  const sendMessage = async (raw?: string) => {
    if (streaming) return;
    const content = (raw ?? input).trim();
    const ready = uploads.filter((u) => u.attachment).map((u) => u.attachment!);
    if (!content && ready.length === 0) return;
    if (uploads.some((u) => !u.attachment && !u.error)) {
      setError('Attachments are still uploading — wait for them to finish.');
      return;
    }

    setError(null);
    setInput('');
    setUploads([]);
    setStream(emptyStream());

    let conversationId: string | null = activeId;
    try {
      const conversation = await ensureConversation(content || ready[0]?.name || 'Attachment');
      conversationId = conversation.id;
    } catch (err) {
      setStream(null);
      setError((err as Error).message || 'Could not start the conversation.');
      return;
    }

    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content,
      attachments: ready,
      assetIds: [],
      toolEvents: [],
      skills: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    const controller = new AbortController();
    abortRef.current = controller;
    await streamChat(
      conversationId,
      { content, attachments: ready },
      {
        onEvent: handleEvent,
        onError: (err) => {
          setStream(null);
          setError(err.message || 'The assistant request failed.');
        },
        onClose: () => {
          setStream((prev) => {
            if (prev && (prev.content || prev.toolEvents.length || prev.assets.length)) {
              const fallback: ChatMessage = {
                id: `local-a-${Date.now()}`,
                role: 'assistant',
                content: prev.content,
                attachments: [],
                assetIds: prev.assets.map((a) => a.id),
                assets: prev.assets as never,
                toolEvents: prev.toolEvents,
                skills: [],
                createdAt: new Date().toISOString(),
              };
              setMessages((msgs) => [...msgs, fallback]);
            }
            return null;
          });
        },
      },
      controller.signal,
    );
    abortRef.current = null;
    void loadConversations();
    refreshProjects();
  };

  const regenerate = async () => {
    if (!activeId || streaming) return;
    setError(null);
    setStream(emptyStream());
    const controller = new AbortController();
    abortRef.current = controller;
    setMessages((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i >= 0; i -= 1) {
        if (copy[i].role === 'assistant') {
          copy.splice(i, 1);
          break;
        }
      }
      return copy;
    });
    await streamChat(
      activeId,
      {},
      {
        onEvent: handleEvent,
        onError: (err) => {
          setStream(null);
          setError(err.message || 'Regeneration failed.');
        },
        onClose: () => setStream((prev) => (prev && prev.content ? null : prev)),
      },
      controller.signal,
      true,
    );
    abortRef.current = null;
  };

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStream(null);
  };

  const newConversation = () => {
    setActiveId(null);
    setMessages([]);
    setStream(null);
    setParams({}, { replace: true });
    setShowList(false);
    textareaRef.current?.focus();
  };

  const renameConversation = async () => {
    if (!renaming) return;
    try {
      const data = await patch<{ conversation: Conversation }>(`/conversations/${renaming.id}`, {
        title: renameValue.trim() || 'Untitled conversation',
      });
      setConversations((prev) => (prev || []).map((c) => (c.id === data.conversation.id ? { ...c, ...data.conversation } : c)));
      setRenaming(null);
    } catch (err) {
      toast((err as Error).message || 'Rename failed.', 'error');
    }
  };

  const deleteConversation = async (conversation: Conversation) => {
    try {
      await del(`/conversations/${conversation.id}`);
      setConversations((prev) => (prev || []).filter((c) => c.id !== conversation.id));
      if (activeId === conversation.id) newConversation();
      toast('Conversation deleted.', 'ok');
    } catch (err) {
      toast((err as Error).message || 'Delete failed.', 'error');
    }
  };

  const visibleMessages = useMemo(() => messages.filter((m) => m.role !== 'system'), [messages]);

  return (
    <div className="chat-page">
      <aside className={`chat-list ${showList ? 'open' : ''}`}>
        <div className="row between" style={{ gap: 8 }}>
          <strong>Conversations</strong>
          <Button size="sm" icon="plus" onClick={newConversation}>
            New
          </Button>
        </div>
        <p className="tiny muted">{activeProject?.name || 'All projects'}</p>
        <div className="chat-list-scroll">
          {conversations === null ? (
            <Spinner label="Loading…" />
          ) : conversations.length === 0 ? (
            <p className="small muted">No conversations yet in this project.</p>
          ) : (
            conversations.map((conversation) => (
              <div key={conversation.id} className={`chat-list-item ${conversation.id === activeId ? 'active' : ''}`}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(conversation.id);
                    setParams({ c: conversation.id }, { replace: true });
                    setShowList(false);
                  }}
                >
                  <span className="truncate" style={{ fontWeight: 600 }}>
                    {conversation.title}
                  </span>
                  <span className="tiny muted truncate">{conversation.preview || 'No messages yet'}</span>
                  <span className="tiny muted">{timeAgo(conversation.lastAt || conversation.updatedAt)}</span>
                </button>
                <div className="chat-list-actions">
                  <button
                    type="button"
                    title="Rename"
                    onClick={() => {
                      setRenaming(conversation);
                      setRenameValue(conversation.title);
                    }}
                  >
                    <Icon name="edit" size={13} />
                  </button>
                  <button type="button" title="Delete" onClick={() => deleteConversation(conversation)}>
                    <Icon name="trash" size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="chat-main">
        <div className="chat-header">
          <div className="row" style={{ gap: 8, minWidth: 0 }}>
            <Button size="sm" variant="ghost" icon="menu" className="chat-list-toggle" onClick={() => setShowList((v) => !v)}>
              <span className="sr-only">Conversations</span>
            </Button>
            <div style={{ minWidth: 0 }}>
              <strong className="truncate">
                {conversations?.find((c) => c.id === activeId)?.title || 'New conversation'}
              </strong>
              <div className="tiny muted">RoForge AI · project context aware</div>
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <Button size="sm" variant="ghost" icon="refresh" onClick={regenerate} disabled={!activeId || streaming}>
              Regenerate
            </Button>
            <Button size="sm" variant="ghost" icon="plus" onClick={newConversation}>
              New
            </Button>
          </div>
        </div>

        <div className="chat-scroll">
          {loadingMessages ? (
            <Spinner label="Loading conversation…" />
          ) : visibleMessages.length === 0 && !stream ? (
            <div className="chat-empty">
              <EmptyState
                icon="sparkles"
                title="Tell RoForge what to build"
                body="Ask for a full game system, a weapon model, a shop UI, a thumbnail, or paste a script and ask for a fix. Attach screenshots or video and the AI will read them."
              />
              <div className="grid cols-2" style={{ width: '100%', maxWidth: 620 }}>
                {[
                  'Build a pet simulator core loop with rebirths and a shop',
                  'Create a futuristic rifle model and export it for Studio',
                  'Design a professional inventory UI with a Luau builder',
                  'Why does my DataStore script lose player data on rejoin?',
                ].map((example) => (
                  <button key={example} type="button" className="chip" onClick={() => void sendMessage(example)}>
                    <Icon name="sparkles" size={12} /> {example}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            visibleMessages.map((message) => (
              <article key={message.id} className={`msg ${message.role}`}>
                <header className="msg-head">
                  <span className="msg-role">{message.role === 'user' ? 'You' : 'RoForge AI'}</span>
                  <span className="tiny muted">{timeAgo(message.createdAt)}</span>
                </header>

                {message.attachments?.length > 0 && (
                  <div className="msg-attachments">
                    {message.attachments.map((attachment) => (
                      <a
                        key={attachment.fileId}
                        className="msg-attachment"
                        href={fileUrl(attachment.fileId)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {attachment.kind === 'image' || attachment.kind === 'video' ? (
                          <img src={fileUrl(attachment.frames?.[0]?.fileId || attachment.fileId)} alt={attachment.name} />
                        ) : (
                          <span className="msg-attachment-file">
                            <Icon name="attach" size={16} />
                          </span>
                        )}
                        <span className="truncate tiny">{attachment.name}</span>
                      </a>
                    ))}
                  </div>
                )}

                {message.content && (message.role === 'assistant' ? <Markdown text={message.content} /> : <p className="msg-text">{message.content}</p>)}

                {message.toolEvents?.length > 0 && (
                  <div className="tool-events">
                    {message.toolEvents.map((event, index) => (
                      <span key={`${event.name}-${index}`} className={`tool-event ${event.status}`}>
                        <Icon name={event.status === 'error' ? 'alert' : event.status === 'blocked' ? 'lock' : 'check'} size={12} />
                        {event.name}
                        {event.summary ? <span className="muted"> — {event.summary}</span> : null}
                      </span>
                    ))}
                  </div>
                )}

                {message.assets && message.assets.length > 0 && (
                  <div className="msg-assets">
                    {message.assets.map((asset) => (
                      <div key={asset.id} className="msg-asset">
                        {asset.kind === 'image' || asset.kind === 'texture' ? (
                          <img src={fileUrl(asset.fileId)} alt={asset.title} loading="lazy" />
                        ) : (
                          <span className="msg-asset-icon">
                            <Icon name={asset.kind === 'model' ? 'cube' : asset.kind === 'ui' ? 'ui' : asset.kind === 'animation' ? 'animation' : 'code'} size={18} />
                          </span>
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong className="truncate small">{asset.title}</strong>
                          <KindBadge kind={asset.kind} />
                        </div>
                        <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset.id, asset.title)}>
                          <span className="sr-only">Download</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {message.error && <ErrorNote>{message.error.message}</ErrorNote>}

                {message.role === 'assistant' && message.content && (
                  <div className="msg-actions">
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(message.content).then(() => toast('Response copied.', 'ok'), () => toast('Copy failed.', 'error'))
                      }
                    >
                      <Icon name="copy" size={13} /> Copy
                    </button>
                  </div>
                )}
              </article>
            ))
          )}

          {stream && (
            <article className="msg assistant">
              <header className="msg-head">
                <span className="msg-role">RoForge AI</span>
                <span className="tiny muted">{stream.content ? 'writing…' : 'thinking…'}</span>
              </header>
              {stream.toolEvents.length > 0 && (
                <div className="tool-events">
                  {stream.toolEvents.map((event, index) => (
                    <span key={`${event.name}-${index}`} className={`tool-event ${event.status}`}>
                      <Icon name={event.status === 'error' ? 'alert' : 'check'} size={12} /> {event.name}
                      {event.summary ? <span className="muted"> — {event.summary}</span> : null}
                    </span>
                  ))}
                </div>
              )}
              {stream.content ? <Markdown text={stream.content} /> : <div className="typing"><span /><span /><span /></div>}
              {stream.assets.length > 0 && (
                <div className="msg-assets">
                  {stream.assets.map((asset) => (
                    <div key={asset.id} className="msg-asset">
                      {asset.kind === 'image' || asset.kind === 'texture' ? (
                        <img src={fileUrl(asset.fileId)} alt={asset.title} />
                      ) : (
                        <span className="msg-asset-icon">
                          <Icon name={asset.kind === 'model' ? 'cube' : 'ui'} size={18} />
                        </span>
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong className="truncate small">{asset.title}</strong>
                        <KindBadge kind={asset.kind} />
                      </div>
                      <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset.id, asset.title)}>
                        <span className="sr-only">Download</span>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {stream.error && <ErrorNote>{stream.error}</ErrorNote>}
            </article>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="composer">
          {error && <ErrorNote>{error}</ErrorNote>}
          {uploads.length > 0 && (
            <div className="upload-strip">
              {uploads.map((upload) => (
                <div key={upload.key} className={`upload-chip ${upload.error ? 'has-error' : ''}`}>
                  {upload.previewUrl ? <img src={upload.previewUrl} alt={upload.name} /> : <Icon name="attach" size={16} />}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className="truncate tiny">{upload.name}</span>
                    <span className="tiny muted">
                      {upload.error ? upload.error : upload.attachment ? `${humanSize(upload.size)} · ready` : `Uploading ${upload.progress}%`}
                    </span>
                    {!upload.attachment && !upload.error && (
                      <span className="upload-bar">
                        <span style={{ width: `${upload.progress}%` }} />
                      </span>
                    )}
                  </div>
                  <button type="button" onClick={() => removeUpload(upload.key)} title="Remove">
                    <Icon name="close" size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="composer-box">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Describe what you want to build, or paste a script and ask what's wrong…"
              rows={3}
              aria-label="Message RoForge AI"
            />
            <div className="composer-actions">
              <input
                ref={fileRef}
                type="file"
                multiple
                hidden
                accept="image/*,video/*,audio/*,.lua,.luau,.txt,.md,.json,.rbxmx,.obj,.glb,.gltf"
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <Button size="sm" variant="ghost" icon="attach" onClick={() => fileRef.current?.click()} disabled={streaming}>
                Attach
              </Button>
              <span className="tiny muted">Enter to send · Shift+Enter for a new line</span>
              <div className="row" style={{ gap: 6, marginLeft: 'auto' }}>
                {streaming ? (
                  <Button size="sm" variant="danger" icon="stop" onClick={stop}>
                    Stop
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    icon="send"
                    onClick={() => void sendMessage()}
                    disabled={!input.trim() && uploads.every((u) => !u.attachment)}
                  >
                    Send
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Modal open={Boolean(renaming)} title="Rename conversation" onClose={() => setRenaming(null)}>
        <div className="stack">
          <Field label="Title">
            <input className="input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
          </Field>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={renameConversation}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
