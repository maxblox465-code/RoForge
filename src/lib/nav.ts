export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: string;
  group: string;
  tool: string;
  blurb: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', path: '/', icon: 'home', group: 'Workspace', tool: 'home', blurb: 'Dashboard, recent work and quick starts' },
  { id: 'chat', label: 'AI Chat', path: '/chat', icon: 'chat', group: 'Workspace', tool: 'chat', blurb: 'Talk to RoForge AI with images, video and files' },
  { id: 'thumbnail', label: 'Thumbnail Generator', path: '/thumbnail', icon: 'image', group: 'Create', tool: 'thumbnail', blurb: '1920×1080 Roblox game thumbnails' },
  { id: 'icon', label: 'Game Icon Generator', path: '/icon', icon: 'iconSquare', group: 'Create', tool: 'icon', blurb: '512×512 square game icons' },
  { id: 'gamepass', label: 'Gamepass Generator', path: '/gamepass', icon: 'gamepass', group: 'Create', tool: 'gamepass', blurb: '150×150 readable gamepass art' },
  { id: 'model', label: '3D Model Generator', path: '/model', icon: 'cube', group: 'Create', tool: 'model', blurb: 'Roblox-ready models with live 3D preview' },
  { id: 'weapon', label: 'Weapon Generator', path: '/weapon', icon: 'weapon', group: 'Create', tool: 'weapon', blurb: 'Weapons with materials and exports' },
  { id: 'map', label: 'Map & Environment', path: '/map', icon: 'map', group: 'Create', tool: 'map', blurb: 'Maps, terrain and environment kits' },
  { id: 'ui', label: 'UI Designer', path: '/ui', icon: 'ui', group: 'Create', tool: 'ui', blurb: 'Generate ScreenGuis with Luau export' },
  { id: 'script', label: 'Script Studio', path: '/script', icon: 'code', group: 'Create', tool: 'script', blurb: 'Luau editor, AI fixes and exports' },
  { id: 'animation', label: 'Animation Studio', path: '/animation', icon: 'animation', group: 'Create', tool: 'animation', blurb: 'R6/R15 keyframes and timeline' },
  { id: 'texture', label: 'Texture Generator', path: '/texture', icon: 'texture', group: 'Create', tool: 'texture', blurb: 'Seamless PBR-ready textures' },
  { id: 'character', label: 'Character Generator', path: '/character', icon: 'character', group: 'Create', tool: 'character', blurb: 'R6/R15 characters, NPCs and bosses' },
  { id: 'pet', label: 'Pet Generator', path: '/pet', icon: 'pet', group: 'Create', tool: 'pet', blurb: 'Pets, companions and accessories' },
  { id: 'assets', label: 'Asset Library', path: '/assets', icon: 'library', group: 'Library', tool: 'assets', blurb: 'Everything you have generated' },
  { id: 'templates', label: 'Templates', path: '/templates', icon: 'template', group: 'Library', tool: 'templates', blurb: 'Start from a ready-made build' },
  { id: 'studio', label: 'Roblox Studio', path: '/studio', icon: 'plug', group: 'Studio', tool: 'studio', blurb: 'Connect RoForge to Studio over MCP' },
  { id: 'projects', label: 'Projects', path: '/projects', icon: 'projects', group: 'Library', tool: 'projects', blurb: 'Separate contexts per Roblox game' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings', group: 'Account', tool: 'settings', blurb: 'Profile, appearance and providers' },
];

export const NAV_GROUPS = ['Workspace', 'Create', 'Library', 'Studio', 'Account'];

export function navForPath(pathname: string): NavItem {
  const exact = NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) return exact;
  const nested = NAV_ITEMS.filter((item) => item.path !== '/' && pathname.startsWith(item.path)).sort(
    (a, b) => b.path.length - a.path.length,
  )[0];
  return nested ?? NAV_ITEMS[0];
}

export const IMAGE_TOOL_PRESETS: Record<string, { preset: string; label: string; examples: string[] }> = {
  thumbnail: {
    preset: 'thumbnail',
    label: 'Roblox Game Thumbnail',
    examples: [
      'Simulator thumbnail with a glowing pet dragon and floating coins',
      'Fighting game thumbnail, two R15 characters clashing with lightning',
      'Pet simulator thumbnail with five cute pets and a rainbow sky',
      'Survival game thumbnail, night forest with a campfire and zombies',
      'Update event thumbnail with a huge "NEW UPDATE" banner',
    ],
  },
  icon: {
    preset: 'icon',
    label: 'Roblox Game Icon',
    examples: [
      'Bold pet simulator icon with one dragon head and a coin',
      'Fighting game icon with a glowing sword and shield',
      'Tycoon icon with a factory and money bag',
      'Horror icon with a glowing red eye in the dark',
    ],
  },
  gamepass: {
    preset: 'gamepass',
    label: 'Roblox Gamepass Icon',
    examples: [
      'VIP gamepass icon, gold crown on deep blue background',
      '2x Coins gamepass icon, stacked coins with a plus sign',
      'Speed Boost gamepass icon, running shoe with motion streaks',
      'Mega Pack gamepass icon, treasure chest bursting with gems',
    ],
  },
  texture: {
    preset: 'custom',
    label: 'Roblox Texture',
    examples: [
      'Seamless sci-fi metal panel texture with blue emissive strips',
      'Seamless stylized grass texture for Roblox terrain',
      'Weathered red brick wall texture, seamless',
      'Neon circuit texture, seamless tile, cyan glow',
    ],
  },
};
