export type Theme = 'dark' | 'light';

export interface Preferences {
  theme: Theme;
  sidebarCollapsed: boolean;
  propertiesOpen: boolean;
  reduceMotion: boolean;
  notificationsSeenAt?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatarColor: string;
  plan: string;
  preferences: Preferences;
}

export interface ProviderStatus {
  chat: { configured: boolean; model: string; endpoint: string; visionModel: string };
  image: { configured: boolean; provider: string; model: string; endpoint: string; exactPresetSizes?: boolean };
  requiredEnvironment: string[];
  optionalEnvironment: string[];
}

export interface ProjectStats {
  conversations: number;
  assets: number;
  models: number;
  scripts: number;
  ui: number;
  animations: number;
  images: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  coverAssetId: string | null;
  createdAt: string;
  updatedAt: string;
  stats?: ProjectStats;
}

export interface Conversation {
  id: string;
  projectId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  preview?: string;
  lastAt?: string;
}

export type AssetKind = 'image' | 'model' | 'ui' | 'script' | 'animation' | 'texture' | 'file';

export interface ModelPart {
  name: string;
  shape: 'box' | 'cylinder' | 'sphere' | 'wedge';
  size: [number, number, number];
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
  material: string;
}

export interface ModelSpec {
  name: string;
  description?: string;
  primaryColor?: string;
  parts: ModelPart[];
}

export interface UINode {
  name: string;
  type: string;
  props: Record<string, unknown>;
  children: UINode[];
}

export interface Keyframe {
  time: number;
  label: string;
  pose: Record<string, [number, number, number]>;
}

export interface AnimationSpec {
  name: string;
  rig: 'R6' | 'R15';
  loop: boolean;
  priority: string;
  duration: number;
  keyframes: Keyframe[];
}

export interface Asset {
  id: string;
  kind: AssetKind;
  tool: string;
  title: string;
  prompt: string;
  provider: string;
  projectId: string | null;
  folderId: string | null;
  favorite: boolean;
  fileId: string;
  mime: string;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
  spec?: ModelSpec;
  tree?: UINode;
}

export interface Attachment {
  fileId: string;
  name: string;
  mime: string;
  kind: 'image' | 'video' | 'audio' | 'file';
  size: number;
  frames?: { fileId: string; mime: string; time: number }[];
}

export interface ToolEvent {
  name: string;
  status: 'running' | 'ok' | 'error' | 'blocked';
  summary?: string;
  args?: Record<string, unknown>;
  at?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments: Attachment[];
  assetIds: string[];
  assets?: Asset[];
  toolEvents: ToolEvent[];
  skills: string[];
  provider?: string;
  error?: { code: string; message: string } | null;
  createdAt: string;
}

export interface StudioStatus {
  connected: boolean;
  verified: boolean;
  studioName: string;
  projectName: string;
  placeId: string;
  platform: string;
  mcp: string;
  tools: { name: string; description: string }[];
  connectedAt: string | null;
  lastMessageAt: string | null;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  group: string;
  description: string;
  tags: string[];
  tool: string;
  preview?: { color?: string; shapes?: number[][] } | null;
}

export interface Skill {
  id: string;
  name: string;
  group: string;
  brief: string;
  instructions?: string;
  keywords: string[];
  builtin?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  projectId: string | null;
  createdAt: string;
  count?: number;
}

export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  assetId?: string;
  createdAt: string;
  unread: boolean;
}

export interface ImagePreset {
  id: string;
  label: string;
  width: number;
  height: number;
  ratio: string;
  aspect: string;
  composition: string;
  guidance: string;
}

export interface ChatStreamEvent {
  type: 'delta' | 'tool' | 'asset' | 'notice' | 'error' | 'done' | 'saved';
  text?: string;
  message?: string;
  code?: string;
  name?: string;
  status?: ToolEvent['status'];
  summary?: string;
  args?: Record<string, unknown>;
  asset?: Asset;
  content?: string;
  toolEvents?: ToolEvent[];
  assetIds?: string[];
  skills?: string[];
  partial?: boolean;
}
