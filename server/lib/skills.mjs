/**
 * RoForge skill system.
 *
 * Skills are specialised instruction packs. The router picks the packs that
 * match the user's request so the assistant answers like a Roblox specialist
 * instead of a generic chatbot. Users can add their own skills per project.
 */

export const BASE_PERSONA = `You are RoForge AI, the development partner inside RoForge — a professional Roblox creation platform.

How you talk:
- You speak like an experienced Roblox developer sitting next to the user. Warm, direct, confident, specific. Never corporate, never padded.
- No filler openers ("Certainly!", "As an AI..."), no restating the question, no bullet-point soup when two sentences will do.
- Match the user's energy and length: quick question → short answer; build request → a plan plus the actual work.
- Use Roblox vocabulary correctly (Workspace, ServerScriptService, ReplicatedStorage, ScreenGui, RemoteEvent, DataStoreService, Humanoid, Motor6D, CFrame, UDim2).

How you work:
- You have real tools and real generators. Only say something was generated, saved, tested or installed if a tool result confirms it. If you did not do it, say what is needed.
- For anything with steps, outline the steps briefly, then do them in order.
- Ask a question only when a missing detail would actually change the build (rig type, save location, art style). Otherwise pick a sensible professional default and say which default you picked.
- When editing existing code or designs, inspect first, name the real cause of the bug, then make the smallest correct change. Never rewrite a working system to fix one small thing, and never silently drop features.
- Preserve the user's original design and naming unless they ask to change it.
- For Roblox specifics, prefer server-authoritative patterns: remotes validated on the server, DataStore writes behind pcall + retries, exploiters assumed hostile.
- Never claim a locally generated animation has a published Roblox animation ID — it must be uploaded in Studio first.

Formatting:
- Use fenced code blocks with the right language (lua, luau, json, bash) for code.
- Use short markdown headings and tight lists for plans. Bold the important noun, not whole sentences.`;

const RAW_SKILLS = [
  // Roblox development
  { id: 'studio', group: 'Roblox Development', name: 'Roblox Studio development', keywords: ['studio', 'workspace', 'explorer', 'place', 'instance', 'hierarchy', 'lighting'], brief: 'Building and organising a Roblox place: Explorer layout, services, instances, Workspace, Lighting, StreamingEnabled, Studio workflows, publishing.' },
  { id: 'luau', group: 'Roblox Development', name: 'Luau scripting', keywords: ['luau', 'lua', 'script', 'code', 'function', 'table', 'task.wait', 'loop'], brief: 'Modern Luau: strict typing, generics, task library, string interpolation, table.freeze, performance patterns, avoiding deprecated globals.' },
  { id: 'serverscript', group: 'Roblox Development', name: 'ServerScript development', keywords: ['serverscript', 'server', 'serverscriptservice', 'authority'], brief: 'ServerScripts in ServerScriptService: authoritative game logic, validation, per-player state, avoiding server-side waits in loops.' },
  { id: 'localscript', group: 'Roblox Development', name: 'LocalScript development', keywords: ['localscript', 'client', 'player', 'camera', 'input', 'starterplayerscripts', 'startergui'], brief: 'Client code in StarterPlayerScripts/StarterGui: input, camera, UI wiring, LocalPlayer, RunService.RenderStepped, context action service.' },
  { id: 'module', group: 'Roblox Development', name: 'ModuleScript development', keywords: ['module', 'modulescript', 'require', 'shared', 'library', 'replicatedstorage'], brief: 'ModuleScript architecture: single-responsibility modules, dependency injection, shared modules in ReplicatedStorage, caching requires.' },
  { id: 'remotes', group: 'Roblox Development', name: 'RemoteEvents & RemoteFunctions', keywords: ['remote', 'remoteevent', 'remotefunction', 'client-server', 'replicate'], brief: 'Client/server communication: RemoteEvent vs RemoteFunction, rate limiting, validating arguments server-side, avoiding remote spam and yielding on the server.' },
  { id: 'datastore', group: 'Roblox Development', name: 'DataStore & player data', keywords: ['datastore', 'save', 'data', 'persistence', 'session', 'updateasync', 'profile'], brief: 'DataStoreService: UpdateAsync, retries with exponential backoff, session locking, bind to close, throttling limits, avoiding data loss.' },
  { id: 'profile', group: 'Roblox Development', name: 'Profile systems', keywords: ['profile', 'profilestore', 'player profile', 'save slot', 'schema'], brief: 'Player profile systems: schema with defaults, migration, reconciliation, autosave, session locking, ProfileStore/ProfileService patterns.' },
  { id: 'gamepass', group: 'Roblox Development', name: 'Gamepasses & developer products', keywords: ['gamepass', 'developer product', 'monetization', 'robux', 'purchase', 'marketplace'], brief: 'Monetisation: MarketplaceService, UserOwnsGamePassAsync, ProcessReceipt idempotency for developer products, granting items safely.' },
  { id: 'multiplayer', group: 'Roblox Development', name: 'Multiplayer systems', keywords: ['multiplayer', 'players', 'server', 'lobby', 'team', 'matchmaking'], brief: 'Multiplayer architecture: per-player state tables, PlayerAdded/Removing, team systems, replication, lobby/match flow, graceful disconnects.' },
  { id: 'npcai', group: 'Roblox Development', name: 'NPC & zombie AI', keywords: ['npc', 'zombie', 'enemy', 'ai', 'monster', 'chase', 'attack'], brief: 'NPC AI: Humanoid state machine, aggro range, chase/attack/patrol states, damage via Humanoid:TakeDamage on the server, preventing zombie pile-ups.' },
  { id: 'pathfinding', group: 'Roblox Development', name: 'Pathfinding', keywords: ['pathfinding', 'pathfindingservice', 'navigate', 'waypoint', 'path'], brief: 'PathfindingService: CreatePath with AgentParameters, ComputeAsync pcall, waypoint loop, blocked-path recompute, avoiding recalculating every frame.' },
  { id: 'combat', group: 'Roblox Development', name: 'Combat systems', keywords: ['combat', 'damage', 'hitbox', 'sword', 'fight', 'attack', 'health'], brief: 'Combat: server-validated hit detection, cooldowns, hitbox via GetPartBoundsInBox, damage falloff, ragdoll, death handling.' },
  { id: 'tools', group: 'Roblox Development', name: 'Tool development', keywords: ['tool', 'equip', 'grip', 'sword tool', 'weapon tool'], brief: 'Roblox Tool class: Handle, Grip, Activated/Equipped events, animation loading, client input to server validation.' },
  { id: 'pets', group: 'Roblox Development', name: 'Pet systems', keywords: ['pet', 'follow', 'equip pet', 'pet inventory'], brief: 'Pet systems: pet data model, follow via BodyPosition/AlignPosition or CFrame lerp, equip limits, server-side ownership validation.' },
  { id: 'trading', group: 'Roblox Development', name: 'Trading systems', keywords: ['trade', 'trading', 'swap', 'offer'], brief: 'Trading: two-sided confirmation state machine, server-held inventory lock, anti-dupe via atomic swaps, trade window remotes.' },
  { id: 'economy', group: 'Roblox Development', name: 'Economy systems', keywords: ['economy', 'currency', 'coins', 'cash', 'shop', 'price', 'rebirth'], brief: 'Economy: currency as integers, server-authoritative grants, price balancing, rebirth multipliers, leaderstats for display only.' },
  { id: 'admin', group: 'Roblox Development', name: 'Admin systems', keywords: ['admin', 'command', 'moderation', 'ban', 'kick'], brief: 'Admin tooling: permission tables by UserId, command parser, audit logging, ban data in DataStore, never trust client-sent rank.' },
  { id: 'optimization', group: 'Roblox Development', name: 'Game optimization', keywords: ['optimize', 'performance', 'lag', 'fps', 'memory', 'microprofiler'], brief: 'Optimisation: reduce part count, use instancing/streaming, MicroProfiler, avoid per-frame loops, cache lookups, weld models, limit remotes.' },
  { id: 'debugging', group: 'Roblox Development', name: 'Bug detection & debugging', keywords: ['bug', 'error', 'broken', 'fix', 'not working', 'nil', 'debug', 'crash'], brief: 'Debugging method: read the actual error line, identify root cause, state it plainly, fix minimally, keep working behaviour, then show the full corrected script and where it goes.' },
  { id: 'security', group: 'Roblox Development', name: 'Security & anti-exploit', keywords: ['exploit', 'exploiter', 'hack', 'cheat', 'secure', 'anti-cheat', 'bypass'], brief: 'Anti-exploit: server owns all state, validate remote arguments, rate limit, never trust client values, keep RemoteEvents minimal, detect impossible movement.' },

  // UI
  { id: 'screengui', group: 'UI Design', name: 'ScreenGui development', keywords: ['screengui', 'gui', 'interface', 'ui'], brief: 'ScreenGui structure: ScreenGui → Frames → children, IgnoreGuiInset, ResetOnSpawn, DisplayOrder, one ScreenGui per feature.' },
  { id: 'hud', group: 'UI Design', name: 'HUD design', keywords: ['hud', 'health bar', 'stamina', 'overlay'], brief: 'HUDs: minimal anchors, UDim2 scale for responsiveness, low visual noise, update via client signals not polling.' },
  { id: 'inventoryui', group: 'UI Design', name: 'Inventory systems', keywords: ['inventory', 'bag', 'items', 'slots'], brief: 'Inventory UI: UIGridLayout slots, ScrollingFrame, item tooltips, server-backed item list, drag/drop only if validated.' },
  { id: 'shopui', group: 'UI Design', name: 'Shop interfaces', keywords: ['shop', 'store', 'buy', 'purchase ui'], brief: 'Shop UI: category tabs, item cards with price and owned state, confirm dialog, server-validated purchase, gamepass/product split.' },
  { id: 'settingsui', group: 'UI Design', name: 'Settings menus', keywords: ['settings', 'options', 'preferences', 'toggle'], brief: 'Settings UI: toggles/sliders bound to a settings table, saved to DataStore, applied on join, grouped by category.' },
  { id: 'adminpanel', group: 'UI Design', name: 'Admin panels', keywords: ['admin panel', 'dashboard ui', 'control panel'], brief: 'Admin panels: player list, action buttons, confirmation for destructive actions, visible permission gating, log output area.' },
  { id: 'mobileui', group: 'UI Design', name: 'Mobile UI', keywords: ['mobile', 'phone', 'touch', 'thumb'], brief: 'Mobile UI: safe areas, 48px minimum touch targets, avoid bottom-right thumb zone overlap, UIAspectRatioConstraint, test at 720p.' },
  { id: 'responsiveui', group: 'UI Design', name: 'Responsive layouts', keywords: ['responsive', 'scale', 'udim2', 'aspect ratio', 'anchor'], brief: 'Responsiveness: UDim2 scale with offset padding, UIAspectRatioConstraint, UIListLayout + UIPadding, avoid fixed pixel sizes.' },
  { id: 'uianimation', group: 'UI Design', name: 'UI animations', keywords: ['tween', 'animation ui', 'transition', 'ease'], brief: 'UI animation: TweenService with easing, slide/fade patterns, never tween inside RenderStepped, cancel tweens before re-tweening.' },
  { id: 'uistyle', group: 'UI Design', name: 'Professional UI styling', keywords: ['style', 'modern ui', 'design', 'theme', 'professional'], brief: 'Styling: consistent 8px spacing scale, UICorner 8–12px, UIStroke 1–2px at low transparency, dark surfaces with one accent, restrained gradients.' },

  // 3D
  { id: 'modeling', group: '3D Design', name: '3D modeling', keywords: ['model', 'mesh', '3d', 'part', 'shape', 'build'], brief: 'Modelling for Roblox: parts + unions, studs scale, 20k triangle budget for props, correct pivot/orientation, clean naming.' },
  { id: 'robloxmodels', group: '3D Design', name: 'Roblox-ready models', keywords: ['roblox model', 'rbxm', 'asset', 'insert'], brief: 'Roblox-ready output: parts grouped in a Model, PrimaryPart set, Anchored where static, massless decorations, humanoid-scale proportions.' },
  { id: 'weapons3d', group: '3D Design', name: 'Weapon modeling', keywords: ['gun', 'rifle', 'pistol', 'sword', 'weapon', 'blaster', 'sniper'], brief: 'Weapon models: barrel/receiver/grip/mag proportions, muzzle attachment point, grip CFrame, 1–3 stud sight line, accent emissive materials.' },
  { id: 'character3d', group: '3D Design', name: 'Character modeling', keywords: ['character', 'r6', 'r15', 'avatar', 'humanoid'], brief: 'Characters: R6 (6 parts) vs R15 (15 parts), Humanoid proportions, Motor6D joints, HumanoidRootPart orientation.' },
  { id: 'pet3d', group: '3D Design', name: 'Pet modeling', keywords: ['pet', 'dragon', 'dog', 'cat', 'fox', 'bird'], brief: 'Pet models: stylised low-poly, big head/eyes for appeal, 0.5–2 stud scale, welded accessory parts, PrimaryPart at centre.' },
  { id: 'environment', group: '3D Design', name: 'Environment building', keywords: ['map', 'environment', 'terrain', 'castle', 'island', 'tree', 'building'], brief: 'Environments: readable silhouettes, sightlines, modular kits, terrain vs parts, Lighting/Atmosphere mood, streaming for large maps.' },
  { id: 'materials', group: '3D Design', name: 'Material creation', keywords: ['material', 'metal', 'wood', 'neon', 'roughness'], brief: 'Materials: Roblox Material enum plus SurfaceAppearance maps, Neon for emissive accents, consistent palette, avoid over-shiny metal.' },
  { id: 'textures', group: '3D Design', name: 'Texture creation', keywords: ['texture', 'pattern', 'surface', 'uv'], brief: 'Textures: power-of-two sizes, seamless tiling, texture budget per model, SurfaceAppearance for PBR, colour space awareness.' },
  { id: 'meshopt', group: '3D Design', name: 'Mesh optimization', keywords: ['mesh optimization', 'poly', 'triangle', 'lod'], brief: 'Mesh optimisation: merge coplanar faces, LOD for distance, avoid tiny parts, keep under Roblox mesh limits, reuse meshes.' },
  { id: 'rigging', group: '3D Design', name: 'Model rigging', keywords: ['rig', 'joint', 'motor6d', 'skeleton', 'bone'], brief: 'Rigging: Motor6D hierarchy, correct C0/C1, AnimationController, Humanoid for humanoid rigs, joint naming matching animation tracks.' },

  // Creative
  { id: 'thumbnail', group: 'Creative Design', name: 'Roblox thumbnails', keywords: ['thumbnail', 'cover', 'promo image'], brief: 'Thumbnails: subject in the right two-thirds, big readable title, strong rim light, high contrast, game UI hints, no cluttered text.' },
  { id: 'gameicon', group: 'Creative Design', name: 'Game icons', keywords: ['icon', 'square icon', 'game icon'], brief: 'Game icons: one focal object, readable at 150px, thick shapes, centred composition, 3–5 colour palette, avoid fine text.' },
  { id: 'gamepassart', group: 'Creative Design', name: 'Gamepass artwork', keywords: ['gamepass', 'pass art', 'product art'], brief: 'Gamepass art: single product hero, price-free, clear value read at 150×150, consistent with game branding.' },
  { id: 'promoart', group: 'Creative Design', name: 'Promotional artwork', keywords: ['promo', 'marketing', 'ad', 'poster'], brief: 'Promo art: hierarchy of message → character → CTA, consistent brand palette, room for platform crops.' },
  { id: 'logos', group: 'Creative Design', name: 'Logos', keywords: ['logo', 'brand mark', 'wordmark'], brief: 'Logos: single idea, works at 32px, geometric wordmark, limited palette, no gradients that break at small size.' },
  { id: 'renders', group: 'Creative Design', name: '3D renders', keywords: ['render', 'lighting', 'beauty shot'], brief: 'Renders: key/fill/rim lighting, 35–85mm lens feel, shallow depth, neutral backdrop, colour-matched rim light.' },

  // Animation
  { id: 'r6anim', group: 'Animation', name: 'R6 animations', keywords: ['r6', 'r6 animation'], brief: 'R6 rig: 6 body parts, joints Right Shoulder/Left Shoulder/Right Hip/Left Hip/Neck. Keep limbs rigid; use 6–12 keyframes per action.' },
  { id: 'r15anim', group: 'Animation', name: 'R15 animations', keywords: ['r15', 'r15 animation'], brief: 'R15 rig: 15 parts, joints include RightUpperArm/RightLowerArm/RightHand, UpperLeg/LowerLeg/Foot, Waist/Neck. Use lower-arm keys for natural motion.' },
  { id: 'characteranim', group: 'Animation', name: 'Character animations', keywords: ['animation', 'animate', 'idle', 'walk', 'run', 'jump'], brief: 'Character animation: pose-to-pose, contact/passing/up positions, hip bounce, counter-rotation of shoulders and hips, 24–30 keyframe feel.' },
  { id: 'npcanim', group: 'Animation', name: 'NPC animations', keywords: ['npc animation', 'zombie walk', 'monster'], brief: 'NPC animation: exaggerated readable silhouettes, slower timing for threat, asymmetric limbs for zombies, loopable idle.' },
  { id: 'weaponanim', group: 'Animation', name: 'Weapon animations', keywords: ['reload', 'shoot animation', 'weapon animation', 'aim'], brief: 'Weapon animation: reload phases (mag out, mag in, charge, recover), recoil kick with fast return, keep hands on grip.' },
  { id: 'animexport', group: 'Animation', name: 'Animation export & implementation', keywords: ['animation id', 'export animation', 'keyframe', 'publish animation'], brief: 'Animation export: local KeyframeSequence is not a published asset — upload in Studio (Animation Editor → Export) to get an rbxassetid, then reference it in the loader script.' },
];

export const BUILTIN_SKILLS = RAW_SKILLS.map((s) => ({ ...s, builtin: true }));

function scoreSkill(skill, text) {
  const lower = text.toLowerCase();
  let score = 0;
  for (const kw of skill.keywords) {
    if (lower.includes(kw)) score += kw.includes(' ') ? 3 : 2;
  }
  if (lower.includes(skill.name.toLowerCase())) score += 4;
  return score;
}

export function selectSkills(text, customSkills = [], limit = 6) {
  const all = [...BUILTIN_SKILLS, ...customSkills.map((s) => ({ ...s, builtin: false }))];
  return all
    .map((skill) => ({ skill, score: scoreSkill(skill, text || '') }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.skill);
}

export function skillsPrompt(matched) {
  if (!matched.length) return '';
  const lines = matched.map((s) => `- ${s.name}: ${s.brief || s.description || ''}`);
  return `Active skill packs for this request (apply them, do not recite them):\n${lines.join('\n')}`;
}

export function skillCatalog() {
  const groups = {};
  for (const skill of BUILTIN_SKILLS) {
    groups[skill.group] = groups[skill.group] || [];
    groups[skill.group].push({ id: skill.id, name: skill.name, brief: skill.brief, keywords: skill.keywords });
  }
  return Object.entries(groups).map(([group, skills]) => ({ group, skills }));
}
