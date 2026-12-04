import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { name: string; size?: number };

const paths: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V21H3z M9 21v-6h6v6',
  chat: 'M21 12a8 8 0 0 1-8 8H8l-4 3v-6.5A8 8 0 0 1 12 4h1a8 8 0 0 1 8 8z',
  image: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6',
  iconSquare: 'M4 4h16v16H4z M9 9h6v6H9z',
  gamepass: 'M4 7h16v10H4z M8 7V5h8v2 M12 11v3 M10.5 12.5h3',
  cube: 'M12 3 21 7.5v9L12 21 3 16.5v-9z M3 7.5 12 12l9-4.5 M12 12v9',
  weapon: 'M3 14h9l3-3h6 M12 14v4 M9 14v2 M18 8h3 M18 8l-2 3',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',
  ui: 'M3 4h18v16H3z M3 8h18 M7 12h5v5H7z M15 12h3',
  code: 'M8 6l-5 6 5 6 M16 6l5 6-5 6 M13 4l-2 16',
  animation: 'M4 4h16v16H4z M8 4v16 M4 8h16 M13 13l4 2.5-4 2.5z',
  texture: 'M4 4h16v16H4z M8 4v16 M16 4v16 M4 8h16 M4 16h16',
  character: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6 M6 21v-3a6 6 0 0 1 12 0v3 M4 9h2 M18 9h2',
  pet: 'M7 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4 M17 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4 M12 21c-4 0-6-2.5-6-5.5S8 11 12 11s6 1.5 6 4.5S16 21 12 21z',
  library: 'M4 4h6v16H4z M12 4h4v16h-4z M18 6l3 14',
  template: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  plug: 'M9 3v6 M15 3v6 M6 9h12v3a6 6 0 0 1-12 0z M12 18v3',
  projects: 'M3 7h6l2 3h10v10H3z M3 7V5h5l2 2',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-4l-.4 2.1a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L6 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.1h4l.4-2.1a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.06-.33.1-.66.1-1z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M16.5 16.5 21 21',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12 M18 6L6 18',
  send: 'M4 12l16-8-6 16-2.5-6.5z',
  attach: 'M20 12l-8 8a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7',
  stop: 'M7 7h10v10H7z',
  refresh: 'M20 11a8 8 0 1 0-2.3 6 M20 5v6h-6',
  copy: 'M9 9h11v11H9z M4 15V4h11',
  download: 'M12 4v11 M8 11l4 4 4-4 M4 19h16',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  edit: 'M4 20h4L20 8l-4-4L4 16z M14 6l4 4',
  star: 'M12 4l2.4 5.1 5.6.8-4 4 1 5.6-5-2.8-5 2.8 1-5.6-4-4 5.6-.8z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14 M16 5v14',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5 M3 17l9 5 9-5',
  check: 'M5 13l4 4L19 7',
  alert: 'M12 4l9 16H3z M12 10v4 M12 17h.01',
  user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8 M4 21a8 8 0 0 1 16 0',
  logout: 'M15 4h4v16h-4 M11 8l-4 4 4 4 M7 12h9',
  sparkles: 'M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z M18 15l1 2.2 2.2 1-2.2 1L18 21l-1-1.8-2.2-1 2.2-1z',
  video: 'M3 6h12v12H3z M15 10l6-4v12l-6-4',
  folder: 'M3 7h6l2 3h10v10H3z',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  panel: 'M3 4h18v16H3z M15 4v16',
  save: 'M4 4h12l4 4v12H4z M8 4v6h8V4 M8 20v-6h8v6',
  upload: 'M12 20V9 M8 13l4-4 4 4 M4 5h16',
  lock: 'M6 11h12v9H6z M9 11V8a3 3 0 0 1 6 0v3',
  external: 'M14 4h6v6 M20 4l-9 9 M19 14v6H4V5h6',
  dots: 'M6 12h.01 M12 12h.01 M18 12h.01',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  zoomIn: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M16.5 16.5 21 21 M8 11h6 M11 8v6',
  zoomOut: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M16.5 16.5 21 21 M8 11h6',
  rotate: 'M4 12a8 8 0 1 1 8 8 M4 12V7 M4 12h5',
  chevronDown: 'M6 9l6 6 6-6',
  chevronRight: 'M9 6l6 6-6 6',
  chevronLeft: 'M15 6l-6 6 6 6',
  arrowUpRight: 'M7 17L17 7 M9 7h8v8',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  wand: 'M5 19L17 7 M15 5l2 2 M19 9l2 2 M9 3l1 3 M3 9l3 1',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l4 2',
  bell: 'M18 16V11a6 6 0 1 0-12 0v5l-2 3h16z M10 21h4',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6 M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
};

export function Icon({ name, size = 18, ...rest }: IconProps) {
  const d = paths[name] || paths.dots;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {d.split(' M').map((segment, index) => (
        <path key={index} d={index === 0 ? segment : `M${segment}`} />
      ))}
    </svg>
  );
}

export function Logo({ size = 34, withWordmark = false }: { size?: number; withWordmark?: boolean }) {
  return (
    <span className="brand-row" style={{ gap: 10 }}>
      <span className="brand-mark" style={{ width: size, height: size }}>
        <svg viewBox="0 0 48 48" width={size * 0.62} height={size * 0.62} aria-hidden="true">
          <defs>
            <linearGradient id="rf-logo-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="55%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          <path
            d="M24 3 42 13v22L24 45 6 35V13z"
            fill="url(#rf-logo-grad)"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1.4"
          />
          <path d="M24 14.5 32.5 19v10L24 33.5 15.5 29V19z" fill="rgba(4,7,16,0.72)" />
          <path d="M24 19.5l4 2.3v4.6l-4 2.3-4-2.3v-4.6z" fill="#bfdbfe" />
        </svg>
      </span>
      {withWordmark && (
        <span className="brand-text">
          <strong>RoForge</strong>
          <span>AI Roblox Studio</span>
        </span>
      )}
    </span>
  );
}
