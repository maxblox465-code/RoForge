/**
 * Built-in RoForge template library. Every template carries a real payload that
 * the matching tool can load, customise with AI, and export.
 */

const part = (name, shape, size, position, color, material = 'SmoothPlastic', extra = {}) => ({
  name, shape, size, position, rotation: [0, 0, 0], color, material, ...extra,
});

export const MODEL_TEMPLATES = [
  {
    id: 'tpl_weapon_pistol',
    name: 'Modern pistol',
    category: 'weapons',
    tags: ['weapon', 'gun', 'pistol'],
    description: 'Compact sidearm with slide, grip and iron sights. Good base for a starter weapon.',
    payload: {
      name: 'ModernPistol',
      primaryColor: '#2f3b52',
      description: 'Compact semi-automatic pistol, Roblox scale.',
      parts: [
        part('Slide', 'box', [0.5, 0.45, 1.9], [0, 1.2, 0], '#39445c', 'Metal'),
        part('Barrel', 'cylinder', [0.26, 0.26, 0.7], [0, 1.18, 1.2], '#1f2937', 'Metal'),
        part('Frame', 'box', [0.46, 0.3, 1.5], [0, 0.95, -0.1], '#232b3d', 'Metal'),
        part('Grip', 'box', [0.42, 1.1, 0.55], [0, 0.4, -0.6], '#151b27', 'Plastic', { rotation: [-12, 0, 0] }),
        part('TriggerGuard', 'box', [0.18, 0.16, 0.5], [0, 0.66, 0.2], '#111827', 'Metal'),
        part('RearSight', 'box', [0.34, 0.12, 0.12], [0, 1.47, -0.75], '#0f172a', 'Metal'),
        part('FrontSight', 'box', [0.1, 0.12, 0.1], [0, 1.47, 0.85], '#0f172a', 'Metal'),
      ],
    },
  },
  {
    id: 'tpl_weapon_rifle',
    name: 'Assault rifle',
    category: 'weapons',
    tags: ['weapon', 'rifle', 'gun'],
    description: 'Full-length rifle with handguard, stock and magazine — ready for a combat system.',
    payload: {
      name: 'AssaultRifle',
      primaryColor: '#334155',
      description: 'Modular assault rifle with optic rail.',
      parts: [
        part('Receiver', 'box', [0.55, 0.7, 2.2], [0, 1.25, 0], '#3f4a5f', 'Metal'),
        part('Handguard', 'box', [0.45, 0.5, 1.6], [0, 1.25, 1.9], '#2a3242', 'Metal'),
        part('Barrel', 'cylinder', [0.2, 0.2, 1.4], [0, 1.25, 3.1], '#1b2230', 'Metal'),
        part('Muzzle', 'cylinder', [0.32, 0.32, 0.35], [0, 1.25, 3.9], '#111827', 'Metal'),
        part('Stock', 'box', [0.42, 0.6, 1.2], [0, 1.2, -1.7], '#252d3d', 'Plastic'),
        part('Grip', 'box', [0.36, 0.95, 0.45], [0, 0.65, -0.55], '#151b27', 'Plastic', { rotation: [-15, 0, 0] }),
        part('Magazine', 'box', [0.34, 1.0, 0.6], [0, 0.62, 0.45], '#1f2937', 'Metal', { rotation: [8, 0, 0] }),
        part('Optic', 'box', [0.34, 0.34, 0.8], [0, 1.75, 0.3], '#0f172a', 'Metal'),
        part('OpticGlow', 'box', [0.2, 0.2, 0.06], [0, 1.75, 0.72], '#38bdf8', 'Neon'),
      ],
    },
  },
  {
    id: 'tpl_weapon_sniper',
    name: 'Sniper rifle',
    category: 'weapons',
    tags: ['weapon', 'sniper', 'gun'],
    description: 'Long-barrel precision rifle with a large scope and bipod.',
    payload: {
      name: 'SniperRifle',
      primaryColor: '#1f2937',
      parts: [
        part('Body', 'box', [0.5, 0.6, 2.6], [0, 1.3, 0], '#2b3445', 'Metal'),
        part('Barrel', 'cylinder', [0.18, 0.18, 3.4], [0, 1.35, 2.9], '#151b27', 'Metal'),
        part('Scope', 'cylinder', [0.42, 0.42, 1.5], [0, 1.85, 0.1], '#0f172a', 'Metal', { rotation: [0, 0, 90] }),
        part('ScopeLens', 'cylinder', [0.36, 0.36, 0.08], [0, 1.85, 0.88], '#60a5fa', 'Glass', { rotation: [0, 0, 90] }),
        part('Stock', 'box', [0.44, 0.75, 1.5], [0, 1.15, -2], '#1e2634', 'Wood'),
        part('CheekRest', 'box', [0.4, 0.22, 0.8], [0, 1.55, -1.8], '#1e2634', 'Wood'),
        part('Bipod', 'box', [0.12, 0.9, 0.12], [0, 0.75, 2.6], '#111827', 'Metal'),
        part('Grip', 'box', [0.32, 0.85, 0.4], [0, 0.7, -0.6], '#111827', 'Plastic', { rotation: [-14, 0, 0] }),
      ],
    },
  },
  {
    id: 'tpl_weapon_blaster',
    name: 'Sci-fi blaster',
    category: 'weapons',
    tags: ['weapon', 'sci-fi', 'blaster', 'futuristic'],
    description: 'Neon energy rifle with a glowing core — reads well in dark maps.',
    payload: {
      name: 'SciFiBlaster',
      primaryColor: '#0ea5e9',
      parts: [
        part('Hull', 'box', [0.6, 0.75, 2.4], [0, 1.3, 0], '#1e293b', 'Metal'),
        part('Core', 'cylinder', [0.34, 1.2, 0.34], [0, 1.3, 0.1], '#22d3ee', 'Neon'),
        part('Emitter', 'cylinder', [0.3, 0.3, 1.1], [0, 1.3, 1.7], '#38bdf8', 'Neon'),
        part('VentTop', 'box', [0.4, 0.16, 1.2], [0, 1.72, -0.2], '#334155', 'Metal'),
        part('VentBottom', 'box', [0.4, 0.16, 1.2], [0, 0.88, -0.2], '#334155', 'Metal'),
        part('Grip', 'box', [0.34, 0.9, 0.44], [0, 0.6, -0.7], '#0f172a', 'Plastic', { rotation: [-16, 0, 0] }),
        part('FinLeft', 'wedge', [0.1, 0.5, 0.9], [-0.4, 1.55, -0.8], '#1e293b', 'Metal'),
        part('FinRight', 'wedge', [0.1, 0.5, 0.9], [0.4, 1.55, -0.8], '#1e293b', 'Metal'),
      ],
    },
  },
  {
    id: 'tpl_weapon_sword',
    name: 'Medieval sword',
    category: 'weapons',
    tags: ['weapon', 'sword', 'melee'],
    description: 'Classic longsword with crossguard and wrapped grip.',
    payload: {
      name: 'MedievalSword',
      primaryColor: '#cbd5e1',
      parts: [
        part('Blade', 'box', [0.16, 3.6, 0.5], [0, 2.5, 0], '#d7dee9', 'Metal'),
        part('BladeTip', 'wedge', [0.16, 0.5, 0.5], [0, 4.45, 0], '#d7dee9', 'Metal'),
        part('Fuller', 'box', [0.06, 3.2, 0.12], [0, 2.5, 0], '#aab6c6', 'Metal'),
        part('Crossguard', 'box', [1.5, 0.18, 0.24], [0, 0.65, 0], '#8b6f3f', 'Metal'),
        part('Grip', 'cylinder', [0.24, 1.0, 0.24], [0, 0.1, 0], '#3b2a1c', 'Fabric'),
        part('Pommel', 'sphere', [0.34, 0.34, 0.34], [0, -0.5, 0], '#8b6f3f', 'Metal'),
      ],
    },
  },
  {
    id: 'tpl_pet_dog',
    name: 'Pet dog',
    category: 'pets',
    tags: ['pet', 'dog', 'animal'],
    description: 'Blocky low-poly dog with big eyes — reads clearly at pet scale.',
    payload: {
      name: 'PetDog',
      primaryColor: '#c2874a',
      parts: [
        part('Body', 'box', [0.9, 0.7, 1.3], [0, 0.7, 0], '#c2874a'),
        part('Head', 'box', [0.75, 0.7, 0.7], [0, 1.1, 0.75], '#cf9251'),
        part('Snout', 'box', [0.42, 0.32, 0.35], [0, 1.0, 1.2], '#e3b587'),
        part('Nose', 'sphere', [0.16, 0.16, 0.16], [0, 1.05, 1.4], '#1f2937'),
        part('EyeLeft', 'sphere', [0.14, 0.14, 0.14], [-0.2, 1.28, 1.05], '#0f172a'),
        part('EyeRight', 'sphere', [0.14, 0.14, 0.14], [0.2, 1.28, 1.05], '#0f172a'),
        part('EarLeft', 'wedge', [0.2, 0.42, 0.3], [-0.34, 1.42, 0.72], '#a86f3a'),
        part('EarRight', 'wedge', [0.2, 0.42, 0.3], [0.34, 1.42, 0.72], '#a86f3a'),
        part('LegFL', 'box', [0.22, 0.6, 0.22], [-0.32, 0.3, 0.5], '#b47b41'),
        part('LegFR', 'box', [0.22, 0.6, 0.22], [0.32, 0.3, 0.5], '#b47b41'),
        part('LegBL', 'box', [0.22, 0.6, 0.22], [-0.32, 0.3, -0.5], '#b47b41'),
        part('LegBR', 'box', [0.22, 0.6, 0.22], [0.32, 0.3, -0.5], '#b47b41'),
        part('Tail', 'box', [0.16, 0.16, 0.5], [0, 0.95, -0.75], '#c2874a', 'SmoothPlastic', { rotation: [25, 0, 0] }),
      ],
    },
  },
  {
    id: 'tpl_pet_dragon',
    name: 'Pet dragon',
    category: 'pets',
    tags: ['pet', 'dragon', 'fantasy'],
    description: 'Floating fantasy dragon with wings and a glowing chest.',
    payload: {
      name: 'PetDragon',
      primaryColor: '#7c3aed',
      parts: [
        part('Body', 'sphere', [1.1, 0.95, 1.5], [0, 1.1, 0], '#7c3aed'),
        part('Chest', 'sphere', [0.6, 0.6, 0.4], [0, 1.0, 0.65], '#c4b5fd', 'Neon'),
        part('Head', 'box', [0.7, 0.65, 0.8], [0, 1.55, 0.85], '#8b5cf6'),
        part('Snout', 'wedge', [0.45, 0.35, 0.55], [0, 1.45, 1.35], '#a78bfa'),
        part('HornLeft', 'cylinder', [0.1, 0.4, 0.1], [-0.24, 1.92, 0.8], '#fbbf24', 'Metal'),
        part('HornRight', 'cylinder', [0.1, 0.4, 0.1], [0.24, 1.92, 0.8], '#fbbf24', 'Metal'),
        part('EyeLeft', 'sphere', [0.14, 0.14, 0.14], [-0.2, 1.62, 1.2], '#fde047', 'Neon'),
        part('EyeRight', 'sphere', [0.14, 0.14, 0.14], [0.2, 1.62, 1.2], '#fde047', 'Neon'),
        part('WingLeft', 'wedge', [0.1, 1.0, 1.1], [-0.7, 1.35, -0.1], '#6d28d9'),
        part('WingRight', 'wedge', [0.1, 1.0, 1.1], [0.7, 1.35, -0.1], '#6d28d9'),
        part('Tail', 'cylinder', [0.16, 1.2, 0.16], [0, 1.0, -1.1], '#7c3aed', 'SmoothPlastic', { rotation: [90, 0, 0] }),
        part('TailTip', 'wedge', [0.4, 0.5, 0.3], [0, 1.0, -1.85], '#a78bfa'),
      ],
    },
  },
  {
    id: 'tpl_pet_fox',
    name: 'Pet fox',
    category: 'pets',
    tags: ['pet', 'fox', 'animal'],
    description: 'Sleek fox with a white-tipped tail.',
    payload: {
      name: 'PetFox',
      primaryColor: '#ea580c',
      parts: [
        part('Body', 'box', [0.8, 0.6, 1.2], [0, 0.65, 0], '#ea580c'),
        part('Head', 'box', [0.66, 0.6, 0.6], [0, 1.0, 0.7], '#f97316'),
        part('Snout', 'wedge', [0.34, 0.28, 0.4], [0, 0.95, 1.15], '#fed7aa'),
        part('Nose', 'sphere', [0.12, 0.12, 0.12], [0, 0.98, 1.34], '#111827'),
        part('EarLeft', 'wedge', [0.18, 0.5, 0.24], [-0.28, 1.3, 0.66], '#ea580c'),
        part('EarRight', 'wedge', [0.18, 0.5, 0.24], [0.28, 1.3, 0.66], '#ea580c'),
        part('EyeLeft', 'sphere', [0.12, 0.12, 0.12], [-0.17, 1.1, 0.98], '#111827'),
        part('EyeRight', 'sphere', [0.12, 0.12, 0.12], [0.17, 1.1, 0.98], '#111827'),
        part('LegFL', 'box', [0.2, 0.55, 0.2], [-0.28, 0.28, 0.45], '#c2410c'),
        part('LegFR', 'box', [0.2, 0.55, 0.2], [0.28, 0.28, 0.45], '#c2410c'),
        part('LegBL', 'box', [0.2, 0.55, 0.2], [-0.28, 0.28, -0.45], '#c2410c'),
        part('LegBR', 'box', [0.2, 0.55, 0.2], [0.28, 0.28, -0.45], '#c2410c'),
        part('Tail', 'box', [0.22, 0.22, 0.9], [0, 0.85, -0.9], '#ea580c', 'SmoothPlastic', { rotation: [18, 0, 0] }),
        part('TailTip', 'box', [0.24, 0.24, 0.3], [0, 0.72, -1.35], '#fff7ed'),
      ],
    },
  },
  {
    id: 'tpl_pet_bird',
    name: 'Pet bird',
    category: 'pets',
    tags: ['pet', 'bird', 'animal'],
    description: 'Round companion bird with wings and a beak.',
    payload: {
      name: 'PetBird',
      primaryColor: '#38bdf8',
      parts: [
        part('Body', 'sphere', [0.7, 0.75, 0.75], [0, 0.8, 0], '#38bdf8'),
        part('Head', 'sphere', [0.5, 0.5, 0.5], [0, 1.2, 0.22], '#0ea5e9'),
        part('Beak', 'wedge', [0.2, 0.18, 0.3], [0, 1.16, 0.52], '#f59e0b'),
        part('EyeLeft', 'sphere', [0.1, 0.1, 0.1], [-0.16, 1.3, 0.4], '#0f172a'),
        part('EyeRight', 'sphere', [0.1, 0.1, 0.1], [0.16, 1.3, 0.4], '#0f172a'),
        part('WingLeft', 'wedge', [0.1, 0.5, 0.6], [-0.36, 0.85, 0], '#0284c7'),
        part('WingRight', 'wedge', [0.1, 0.5, 0.6], [0.36, 0.85, 0], '#0284c7'),
        part('Tail', 'wedge', [0.24, 0.16, 0.5], [0, 0.78, -0.5], '#0ea5e9'),
        part('FootLeft', 'box', [0.1, 0.2, 0.1], [-0.14, 0.4, 0], '#f59e0b'),
        part('FootRight', 'box', [0.1, 0.2, 0.1], [0.14, 0.4, 0], '#f59e0b'),
      ],
    },
  },
  {
    id: 'tpl_env_castle',
    name: 'Medieval castle',
    category: 'environment',
    tags: ['environment', 'castle', 'map'],
    description: 'Modular castle block with towers, walls and a gate — a map starting point.',
    payload: {
      name: 'MedievalCastle',
      primaryColor: '#94a3b8',
      parts: [
        part('Keep', 'box', [18, 20, 18], [0, 10, 0], '#9aa5b4', 'Concrete'),
        part('TowerFL', 'cylinder', [7, 26, 7], [-11, 13, 11], '#a8b2c0', 'Concrete'),
        part('TowerFR', 'cylinder', [7, 26, 7], [11, 13, 11], '#a8b2c0', 'Concrete'),
        part('TowerBL', 'cylinder', [7, 26, 7], [-11, 13, -11], '#a8b2c0', 'Concrete'),
        part('TowerBR', 'cylinder', [7, 26, 7], [11, 13, -11], '#a8b2c0', 'Concrete'),
        part('WallFront', 'box', [26, 12, 2], [0, 6, 13], '#8b96a6', 'Brick'),
        part('WallBack', 'box', [26, 12, 2], [0, 6, -13], '#8b96a6', 'Brick'),
        part('WallLeft', 'box', [2, 12, 26], [-13, 6, 0], '#8b96a6', 'Brick'),
        part('WallRight', 'box', [2, 12, 26], [13, 6, 0], '#8b96a6', 'Brick'),
        part('Gate', 'box', [8, 9, 1], [0, 4.5, 13.6], '#3f2a1a', 'Wood'),
        part('GateArch', 'wedge', [8, 3, 1], [0, 10.5, 13.6], '#8b96a6', 'Brick'),
        part('Flag', 'box', [3, 2, 0.2], [0, 28, 0], '#3b82f6', 'Fabric'),
      ],
    },
  },
  {
    id: 'tpl_env_island',
    name: 'Simulator island',
    category: 'environment',
    tags: ['environment', 'map', 'island', 'simulator'],
    description: 'Floating island platform with rocks and trees — a simulator base map.',
    payload: {
      name: 'SimulatorIsland',
      primaryColor: '#22c55e',
      parts: [
        part('IslandTop', 'cylinder', [90, 4, 90], [0, 0, 0], '#4ade80', 'Grass'),
        part('IslandCore', 'cylinder', [78, 10, 78], [0, -7, 0], '#8b5e3c', 'Ground'),
        part('IslandTip', 'wedge', [40, 14, 40], [0, -19, 0], '#6b4b2f', 'Ground'),
        part('Rock1', 'sphere', [10, 7, 9], [-24, 2, 12], '#94a3b8', 'Slate'),
        part('Rock2', 'sphere', [7, 5, 6], [22, 1.5, -18], '#94a3b8', 'Slate'),
        part('Tree1Trunk', 'cylinder', [2.4, 12, 2.4], [18, 6, 18], '#7c4a21', 'Wood'),
        part('Tree1Leaves', 'sphere', [13, 11, 13], [18, 15, 18], '#15803d', 'Grass'),
        part('Tree2Trunk', 'cylinder', [2.2, 10, 2.2], [-18, 5, -16], '#7c4a21', 'Wood'),
        part('Tree2Leaves', 'sphere', [11, 9, 11], [-18, 13, -16], '#166534', 'Grass'),
        part('SpawnPad', 'cylinder', [14, 0.6, 14], [0, 2.3, 0], '#3b82f6', 'Neon'),
      ],
    },
  },
  {
    id: 'tpl_char_zombie',
    name: 'Zombie NPC',
    category: 'characters',
    tags: ['character', 'npc', 'zombie', 'enemy'],
    description: 'Blocky R6-style zombie built for an NPC AI system.',
    payload: {
      name: 'ZombieNPC',
      primaryColor: '#4ade80',
      parts: [
        part('Torso', 'box', [2, 2, 1], [0, 3, 0], '#4b5563'),
        part('Head', 'box', [1.4, 1.4, 1.4], [0, 4.7, 0], '#6b9e57'),
        part('Jaw', 'box', [0.9, 0.3, 0.7], [0, 4.2, 0.4], '#4d7a3f'),
        part('EyeLeft', 'sphere', [0.2, 0.2, 0.2], [-0.3, 4.85, 0.7], '#f87171', 'Neon'),
        part('EyeRight', 'sphere', [0.2, 0.2, 0.2], [0.3, 4.85, 0.7], '#f87171', 'Neon'),
        part('ArmLeft', 'box', [0.9, 2, 0.9], [-1.5, 3.4, 0.4], '#5f8a4c', 'SmoothPlastic', { rotation: [-70, 0, 0] }),
        part('ArmRight', 'box', [0.9, 2, 0.9], [1.5, 3.4, 0.4], '#5f8a4c', 'SmoothPlastic', { rotation: [-70, 0, 0] }),
        part('LegLeft', 'box', [0.9, 2, 0.9], [-0.5, 1, 0], '#374151'),
        part('LegRight', 'box', [0.9, 2, 0.9], [0.5, 1, 0], '#374151'),
      ],
    },
  },
  {
    id: 'tpl_char_r15',
    name: 'R15 character base',
    category: 'characters',
    tags: ['character', 'r15', 'avatar'],
    description: 'Standard R15 proportions, ready to attach to a Humanoid rig.',
    payload: {
      name: 'R15Base',
      primaryColor: '#3b82f6',
      parts: [
        part('UpperTorso', 'box', [2, 1.4, 1], [0, 4.3, 0], '#3b82f6'),
        part('LowerTorso', 'box', [1.9, 0.8, 1], [0, 3.2, 0], '#2563eb'),
        part('Head', 'box', [1.3, 1.3, 1.3], [0, 5.65, 0], '#f2c79a'),
        part('UpperArmLeft', 'box', [0.7, 1.2, 0.7], [-1.35, 4.3, 0], '#3b82f6'),
        part('LowerArmLeft', 'box', [0.65, 1.1, 0.65], [-1.35, 3.15, 0], '#f2c79a'),
        part('UpperArmRight', 'box', [0.7, 1.2, 0.7], [1.35, 4.3, 0], '#3b82f6'),
        part('LowerArmRight', 'box', [0.65, 1.1, 0.65], [1.35, 3.15, 0], '#f2c79a'),
        part('UpperLegLeft', 'box', [0.8, 1.4, 0.8], [-0.5, 2.1, 0], '#1e40af'),
        part('LowerLegLeft', 'box', [0.75, 1.3, 0.75], [-0.5, 0.75, 0], '#1e3a8a'),
        part('UpperLegRight', 'box', [0.8, 1.4, 0.8], [0.5, 2.1, 0], '#1e40af'),
        part('LowerLegRight', 'box', [0.75, 1.3, 0.75], [0.5, 0.75, 0], '#1e3a8a'),
      ],
    },
  },
  {
    id: 'tpl_other_vehicle',
    name: 'Hover vehicle',
    category: 'other',
    tags: ['vehicle', 'sci-fi', 'transport'],
    description: 'Two-seat hover craft with thrusters and a canopy.',
    payload: {
      name: 'HoverVehicle',
      primaryColor: '#0f172a',
      parts: [
        part('Chassis', 'box', [4, 1, 8], [0, 1.6, 0], '#1e293b', 'Metal'),
        part('Nose', 'wedge', [4, 1.2, 2.4], [0, 1.6, 5], '#334155', 'Metal'),
        part('Canopy', 'sphere', [2.6, 1.6, 3], [0, 2.4, 0.6], '#60a5fa', 'Glass'),
        part('ThrusterLeft', 'cylinder', [1.2, 1.2, 2.4], [-1.9, 1.2, -3], '#0f172a', 'Metal', { rotation: [90, 0, 0] }),
        part('ThrusterRight', 'cylinder', [1.2, 1.2, 2.4], [1.9, 1.2, -3], '#0f172a', 'Metal', { rotation: [90, 0, 0] }),
        part('GlowLeft', 'cylinder', [0.9, 0.9, 0.2], [-1.9, 1.2, -4.3], '#22d3ee', 'Neon', { rotation: [90, 0, 0] }),
        part('GlowRight', 'cylinder', [0.9, 0.9, 0.2], [1.9, 1.2, -4.3], '#22d3ee', 'Neon', { rotation: [90, 0, 0] }),
        part('WingLeft', 'box', [2.2, 0.3, 2], [-3, 1.6, -1], '#1e293b', 'Metal'),
        part('WingRight', 'box', [2.2, 0.3, 2], [3, 1.6, -1], '#1e293b', 'Metal'),
      ],
    },
  },
];

const ui = (name, type, props = {}, children = []) => ({ name, type, props, children });

export const UI_TEMPLATES = [
  {
    id: 'tpl_ui_shop',
    name: 'Simulator shop',
    category: 'ui',
    tags: ['shop', 'simulator', 'ui'],
    description: 'Category sidebar, item grid and purchase bar for a simulator economy.',
    payload: {
      name: 'SimulatorShop',
      children: [
        ui('Backdrop', 'Frame', { Size: '1,0,1,0', BackgroundColor3: '#050a18', BackgroundTransparency: 0.45, Visible: true }),
        ui('Window', 'Frame', {
          Size: '0.72,0,0.66,0', Position: '0.5,0,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundColor3: '#0b1428', BackgroundTransparency: 0.08, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 14 }),
          ui('Stroke', 'UIStroke', { Thickness: 1.5, Color: '#2b6cf6', Transparency: 0.5 }),
          ui('Gradient', 'UIGradient', { Rotation: 90 }),
          ui('Title', 'TextLabel', {
            Size: '1,0,0,0', Position: '0,0,0,0', Text: 'SIMULATOR SHOP', TextSize: 22,
            Font: 'GothamBold', TextColor3: '#e8f1ff', BackgroundTransparency: 1, TextXAlignment: 'Left',
          }),
          ui('Padding', 'UIPadding', { PaddingLeft: 20, PaddingTop: 16, PaddingRight: 20, PaddingBottom: 16 }),
          ui('ItemGrid', 'ScrollingFrame', {
            Size: '0.7,0,0.78,0', Position: '0.28,0,0.14,0', BackgroundTransparency: 1,
            ScrollBarThickness: 4, CanvasSize: '0,0,0,600',
          }, [
            ui('Grid', 'UIGridLayout', { CellSize: '0.32,0,0,150', CellPadding: '0,12,0,12' }),
          ]),
          ui('Sidebar', 'Frame', {
            Size: '0.24,0,0.78,0', Position: '0.02,0,0.14,0', BackgroundColor3: '#101c33',
            BackgroundTransparency: 0.2, BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 10 }),
            ui('List', 'UIListLayout', { Padding: '0,8', SortOrder: 'LayoutOrder' }),
            ui('TabPets', 'TextButton', {
              Size: '1,0,0,42', Text: 'Pets', TextSize: 16, Font: 'GothamMedium',
              BackgroundColor3: '#1b3b6f', TextColor3: '#dbeafe', BorderSizePixel: 0, LayoutOrder: 1,
            }),
            ui('TabUpgrades', 'TextButton', {
              Size: '1,0,0,42', Text: 'Upgrades', TextSize: 16, Font: 'GothamMedium',
              BackgroundColor3: '#132743', TextColor3: '#9db6d8', BorderSizePixel: 0, LayoutOrder: 2,
            }),
            ui('TabBoosts', 'TextButton', {
              Size: '1,0,0,42', Text: 'Boosts', TextSize: 16, Font: 'GothamMedium',
              BackgroundColor3: '#132743', TextColor3: '#9db6d8', BorderSizePixel: 0, LayoutOrder: 3,
            }),
          ]),
          ui('BuyBar', 'Frame', {
            Size: '0.98,0,0.1,0', Position: '0.01,0,0.88,0', BackgroundColor3: '#0f1e38',
            BackgroundTransparency: 0.1, BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 10 }),
            ui('Price', 'TextLabel', {
              Size: '0.5,0,1,0', Text: 'Cost: 1,250 coins', TextSize: 18, Font: 'GothamMedium',
              TextColor3: '#facc15', BackgroundTransparency: 1, TextXAlignment: 'Left',
            }),
            ui('BuyButton', 'TextButton', {
              Size: '0.3,0,0.7,0', Position: '0.68,0,0.15,0', Text: 'BUY', TextSize: 18,
              Font: 'GothamBold', BackgroundColor3: '#2b6cf6', TextColor3: '#ffffff', BorderSizePixel: 0,
            }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
          ]),
        ]),
      ],
    },
  },
  {
    id: 'tpl_ui_inventory',
    name: 'Inventory',
    category: 'ui',
    tags: ['inventory', 'ui'],
    description: 'Slot grid with item detail panel and rarity colouring.',
    payload: {
      name: 'InventoryGui',
      children: [
        ui('Window', 'Frame', {
          Size: '0.68,0,0.62,0', Position: '0.5,0,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundColor3: '#0a1224', BackgroundTransparency: 0.06, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 12 }),
          ui('Stroke', 'UIStroke', { Thickness: 1.5, Color: '#1f4fa8', Transparency: 0.4 }),
          ui('Header', 'TextLabel', {
            Size: '1,0,0.1,0', Text: 'INVENTORY', TextSize: 20, Font: 'GothamBold',
            TextColor3: '#e8f1ff', BackgroundTransparency: 1,
          }),
          ui('Grid', 'ScrollingFrame', {
            Size: '0.62,0,0.82,0', Position: '0.02,0,0.12,0', BackgroundTransparency: 1,
            ScrollBarThickness: 4, CanvasSize: '0,0,0,480',
          }, [ui('Layout', 'UIGridLayout', { CellSize: '0,84,0,84', CellPadding: '0,8,0,8' })]),
          ui('Detail', 'Frame', {
            Size: '0.32,0,0.82,0', Position: '0.66,0,0.12,0', BackgroundColor3: '#0f1c33',
            BackgroundTransparency: 0.15, BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 10 }),
            ui('ItemName', 'TextLabel', {
              Size: '0.9,0,0,0', Position: '0.05,0,0.05,0', Text: 'Select an item', TextSize: 18,
              Font: 'GothamBold', TextColor3: '#dbeafe', BackgroundTransparency: 1,
            }),
            ui('Rarity', 'TextLabel', {
              Size: '0.9,0,0,0', Position: '0.05,0,0.16,0', Text: 'Rarity: —', TextSize: 14,
              Font: 'Gotham', TextColor3: '#93c5fd', BackgroundTransparency: 1,
            }),
            ui('UseButton', 'TextButton', {
              Size: '0.9,0,0,0', Position: '0.05,0,0.86,0', Text: 'EQUIP', TextSize: 16,
              Font: 'GothamBold', BackgroundColor3: '#2b6cf6', TextColor3: '#ffffff', BorderSizePixel: 0,
            }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
          ]),
        ]),
      ],
    },
  },
  {
    id: 'tpl_ui_admin',
    name: 'Admin panel',
    category: 'ui',
    tags: ['admin', 'panel', 'ui'],
    description: 'Player list, command input and live output log for staff tooling.',
    payload: {
      name: 'AdminPanel',
      children: [
        ui('Panel', 'Frame', {
          Size: '0.7,0,0.72,0', Position: '0.5,0,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundColor3: '#080f1e', BackgroundTransparency: 0.05, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 12 }),
          ui('Stroke', 'UIStroke', { Thickness: 2, Color: '#ef4444', Transparency: 0.55 }),
          ui('Title', 'TextLabel', {
            Size: '0.6,0,0.08,0', Position: '0.02,0,0.01,0', Text: 'ADMIN CONSOLE', TextSize: 18,
            Font: 'GothamBold', TextColor3: '#fecaca', BackgroundTransparency: 1, TextXAlignment: 'Left',
          }),
          ui('PlayerList', 'ScrollingFrame', {
            Size: '0.32,0,0.74,0', Position: '0.02,0,0.12,0', BackgroundColor3: '#0d1830',
            BackgroundTransparency: 0.3, BorderSizePixel: 0, ScrollBarThickness: 4, CanvasSize: '0,0,0,400',
          }, [ui('List', 'UIListLayout', { Padding: '0,6' })]),
          ui('Output', 'ScrollingFrame', {
            Size: '0.62,0,0.58,0', Position: '0.36,0,0.12,0', BackgroundColor3: '#0d1830',
            BackgroundTransparency: 0.3, BorderSizePixel: 0, ScrollBarThickness: 4, CanvasSize: '0,0,0,300',
          }),
          ui('CommandBox', 'TextBox', {
            Size: '0.62,0,0.1,0', Position: '0.36,0,0.74,0', Text: '',
            PlaceholderText: 'Command (e.g. kick player reason)', TextSize: 15,
            BackgroundColor3: '#101f3a', TextColor3: '#e2e8f0', BorderSizePixel: 0,
          }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
          ui('RunButton', 'TextButton', {
            Size: '0.2,0,0.1,0', Position: '0.78,0,0.86,0', Text: 'RUN', TextSize: 16,
            Font: 'GothamBold', BackgroundColor3: '#dc2626', TextColor3: '#ffffff', BorderSizePixel: 0,
          }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
        ]),
      ],
    },
  },
  {
    id: 'tpl_ui_trade',
    name: 'Trading interface',
    category: 'ui',
    tags: ['trade', 'trading', 'ui'],
    description: 'Two-sided offer panels with confirm state for safe trading.',
    payload: {
      name: 'TradingGui',
      children: [
        ui('TradeWindow', 'Frame', {
          Size: '0.78,0,0.6,0', Position: '0.5,0,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundColor3: '#0a1326', BackgroundTransparency: 0.05, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 12 }),
          ui('YourOffer', 'Frame', {
            Size: '0.44,0,0.7,0', Position: '0.02,0,0.16,0', BackgroundColor3: '#0f1f38',
            BackgroundTransparency: 0.15, BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 10 }),
            ui('Label', 'TextLabel', {
              Size: '1,0,0,0', Text: 'YOUR OFFER', TextSize: 15, Font: 'GothamBold',
              TextColor3: '#bfdbfe', BackgroundTransparency: 1,
            }),
            ui('Grid', 'UIGridLayout', { CellSize: '0,72,0,72', CellPadding: '0,8,0,8' }),
          ]),
          ui('TheirOffer', 'Frame', {
            Size: '0.44,0,0.7,0', Position: '0.54,0,0.16,0', BackgroundColor3: '#0f1f38',
            BackgroundTransparency: 0.15, BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 10 }),
            ui('Label', 'TextLabel', {
              Size: '1,0,0,0', Text: 'THEIR OFFER', TextSize: 15, Font: 'GothamBold',
              TextColor3: '#bfdbfe', BackgroundTransparency: 1,
            }),
            ui('Grid', 'UIGridLayout', { CellSize: '0,72,0,72', CellPadding: '0,8,0,8' }),
          ]),
          ui('Title', 'TextLabel', {
            Size: '1,0,0.12,0', Text: 'TRADE', TextSize: 20, Font: 'GothamBold',
            TextColor3: '#e0eaff', BackgroundTransparency: 1,
          }),
          ui('Confirm', 'TextButton', {
            Size: '0.3,0,0.12,0', Position: '0.35,0,0.87,0', Text: 'CONFIRM TRADE', TextSize: 15,
            Font: 'GothamBold', BackgroundColor3: '#16a34a', TextColor3: '#ffffff', BorderSizePixel: 0,
          }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
        ]),
      ],
    },
  },
  {
    id: 'tpl_ui_rebirth',
    name: 'Rebirth menu',
    category: 'ui',
    tags: ['rebirth', 'simulator', 'ui'],
    description: 'Rebirth reward panel with progress bar and confirm button.',
    payload: {
      name: 'RebirthGui',
      children: [
        ui('Card', 'Frame', {
          Size: '0.46,0,0.52,0', Position: '0.5,0,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundColor3: '#0b1428', BackgroundTransparency: 0.04, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 14 }),
          ui('Stroke', 'UIStroke', { Thickness: 1.5, Color: '#8b5cf6', Transparency: 0.45 }),
          ui('Title', 'TextLabel', {
            Size: '1,0,0.16,0', Text: 'REBIRTH', TextSize: 24, Font: 'GothamBold',
            TextColor3: '#ddd6fe', BackgroundTransparency: 1,
          }),
          ui('Multiplier', 'TextLabel', {
            Size: '0.9,0,0,0', Position: '0.05,0,0.24,0', Text: 'Current multiplier: x1.0', TextSize: 15,
            Font: 'Gotham', TextColor3: '#c4b5fd', BackgroundTransparency: 1,
          }),
          ui('ProgressBg', 'Frame', {
            Size: '0.9,0,0.08,0', Position: '0.05,0,0.36,0', BackgroundColor3: '#1e293b', BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 6 }),
            ui('Fill', 'Frame', {
              Size: '0.6,0,1,0', BackgroundColor3: '#8b5cf6', BorderSizePixel: 0,
            }, [ui('Corner', 'UICorner', { CornerRadius: 6 })]),
          ]),
          ui('RebirthButton', 'TextButton', {
            Size: '0.6,0,0.14,0', Position: '0.2,0,0.74,0', Text: 'REBIRTH NOW', TextSize: 18,
            Font: 'GothamBold', BackgroundColor3: '#7c3aed', TextColor3: '#ffffff', BorderSizePixel: 0,
          }, [ui('Corner', 'UICorner', { CornerRadius: 10 })]),
        ]),
      ],
    },
  },
  {
    id: 'tpl_ui_settings',
    name: 'Settings menu',
    category: 'ui',
    tags: ['settings', 'ui', 'options'],
    description: 'Toggle and slider rows bound to a saved settings table.',
    payload: {
      name: 'SettingsGui',
      children: [
        ui('Panel', 'Frame', {
          Size: '0.5,0,0.58,0', Position: '0.5,0,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundColor3: '#0a1324', BackgroundTransparency: 0.05, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 12 }),
          ui('Title', 'TextLabel', {
            Size: '1,0,0.12,0', Text: 'SETTINGS', TextSize: 20, Font: 'GothamBold',
            TextColor3: '#e2e8f0', BackgroundTransparency: 1,
          }),
          ui('Rows', 'Frame', {
            Size: '0.92,0,0.76,0', Position: '0.04,0,0.16,0', BackgroundTransparency: 1,
          }, [
            ui('List', 'UIListLayout', { Padding: '0,10' }),
            ui('RowMusic', 'TextButton', {
              Size: '1,0,0,44', Text: 'Music: ON', TextSize: 16, Font: 'Gotham',
              BackgroundColor3: '#12213b', TextColor3: '#cbd5e1', BorderSizePixel: 0, TextXAlignment: 'Left',
            }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
            ui('RowEffects', 'TextButton', {
              Size: '1,0,0,44', Text: 'Effects: HIGH', TextSize: 16, Font: 'Gotham',
              BackgroundColor3: '#12213b', TextColor3: '#cbd5e1', BorderSizePixel: 0, TextXAlignment: 'Left',
            }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
            ui('RowShadows', 'TextButton', {
              Size: '1,0,0,44', Text: 'Shadows: ON', TextSize: 16, Font: 'Gotham',
              BackgroundColor3: '#12213b', TextColor3: '#cbd5e1', BorderSizePixel: 0, TextXAlignment: 'Left',
            }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
          ]),
        ]),
      ],
    },
  },
  {
    id: 'tpl_ui_hud',
    name: 'Game HUD',
    category: 'ui',
    tags: ['hud', 'ui', 'gameplay'],
    description: 'Health bar, currency counter and hotbar for active gameplay.',
    payload: {
      name: 'GameHud',
      children: [
        ui('TopLeft', 'Frame', {
          Size: '0.24,0,0.06,0', Position: '0.02,0.03,0,0', BackgroundColor3: '#0b1428',
          BackgroundTransparency: 0.25, BorderSizePixel: 0,
        }, [
          ui('Corner', 'UICorner', { CornerRadius: 8 }),
          ui('HealthBg', 'Frame', {
            Size: '0.94,0,0.5,0', Position: '0.03,0,0.25,0', BackgroundColor3: '#1f2937', BorderSizePixel: 0,
          }, [
            ui('Corner', 'UICorner', { CornerRadius: 4 }),
            ui('HealthFill', 'Frame', {
              Size: '1,0,1,0', BackgroundColor3: '#22c55e', BorderSizePixel: 0,
            }, [ui('Corner', 'UICorner', { CornerRadius: 4 })]),
          ]),
        ]),
        ui('Currency', 'TextLabel', {
          Size: '0.18,0,0.05,0', Position: '0.8,0.03,0,0', Text: '1,250 coins', TextSize: 18,
          Font: 'GothamBold', TextColor3: '#facc15', BackgroundTransparency: 1,
        }),
        ui('Hotbar', 'Frame', {
          Size: '0.5,0,0.1,0', Position: '0.5,0.88,0.5,0', AnchorPoint: '0.5,0.5',
          BackgroundTransparency: 1, BorderSizePixel: 0,
        }, [
          ui('Layout', 'UIListLayout', { Padding: '0,8', FillDirection: 'Horizontal', HorizontalAlignment: 'Center' }),
          ui('Slot1', 'TextButton', {
            Size: '0,64,0,64', Text: '1', TextSize: 14, BackgroundColor3: '#12213b',
            BackgroundTransparency: 0.2, TextColor3: '#cbd5e1', BorderSizePixel: 0, LayoutOrder: 1,
          }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
          ui('Slot2', 'TextButton', {
            Size: '0,64,0,64', Text: '2', TextSize: 14, BackgroundColor3: '#12213b',
            BackgroundTransparency: 0.2, TextColor3: '#cbd5e1', BorderSizePixel: 0, LayoutOrder: 2,
          }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
          ui('Slot3', 'TextButton', {
            Size: '0,64,0,64', Text: '3', TextSize: 14, BackgroundColor3: '#12213b',
            BackgroundTransparency: 0.2, TextColor3: '#cbd5e1', BorderSizePixel: 0, LayoutOrder: 3,
          }, [ui('Corner', 'UICorner', { CornerRadius: 8 })]),
        ]),
      ],
    },
  },
];

const r15 = (poses) => poses;

export const ANIMATION_TEMPLATES = [
  {
    id: 'tpl_anim_idle',
    name: 'Idle breathing',
    category: 'animation',
    tags: ['animation', 'idle', 'r15'],
    description: 'Subtle 2 second idle loop with breathing and arm sway.',
    payload: {
      name: 'R15_Idle', rig: 'R15', loop: true, priority: 'Idle', duration: 2,
      keyframes: [
        { time: 0, label: 'In', pose: r15({ Waist: [0, 0, 0], RightUpperArm: [0, 0, 4], LeftUpperArm: [0, 0, -4] }) },
        { time: 1, label: 'Up', pose: r15({ Waist: [-2, 0, 0], RightUpperArm: [4, 0, 7], LeftUpperArm: [-4, 0, -7], Neck: [2, 0, 0] }) },
        { time: 2, label: 'Out', pose: r15({ Waist: [0, 0, 0], RightUpperArm: [0, 0, 4], LeftUpperArm: [0, 0, -4] }) },
      ],
    },
  },
  {
    id: 'tpl_anim_walk',
    name: 'Walk cycle',
    category: 'animation',
    tags: ['animation', 'walk', 'r15'],
    description: 'Loopable walk with opposite arm and leg swing.',
    payload: {
      name: 'R15_Walk', rig: 'R15', loop: true, priority: 'Movement', duration: 1,
      keyframes: [
        { time: 0, label: 'Contact L', pose: r15({ RightUpperLeg: [-30, 0, 0], LeftUpperLeg: [30, 0, 0], RightLowerLeg: [10, 0, 0], LeftLowerLeg: [22, 0, 0], RightUpperArm: [30, 0, 4], LeftUpperArm: [-30, 0, -4] }) },
        { time: 0.25, label: 'Pass', pose: r15({ RightUpperLeg: [0, 0, 0], LeftUpperLeg: [0, 0, 0], RightUpperArm: [0, 0, 4], LeftUpperArm: [0, 0, -4] }) },
        { time: 0.5, label: 'Contact R', pose: r15({ RightUpperLeg: [30, 0, 0], LeftUpperLeg: [-30, 0, 0], RightLowerLeg: [22, 0, 0], LeftLowerLeg: [10, 0, 0], RightUpperArm: [-30, 0, 4], LeftUpperArm: [30, 0, -4] }) },
        { time: 0.75, label: 'Pass', pose: r15({ RightUpperLeg: [0, 0, 0], LeftUpperLeg: [0, 0, 0], RightUpperArm: [0, 0, 4], LeftUpperArm: [0, 0, -4] }) },
        { time: 1, label: 'Contact L', pose: r15({ RightUpperLeg: [-30, 0, 0], LeftUpperLeg: [30, 0, 0], RightUpperArm: [30, 0, 4], LeftUpperArm: [-30, 0, -4] }) },
      ],
    },
  },
  {
    id: 'tpl_anim_run',
    name: 'Run cycle',
    category: 'animation',
    tags: ['animation', 'run', 'r15'],
    description: 'Faster, larger stride with forward lean.',
    payload: {
      name: 'R15_Run', rig: 'R15', loop: true, priority: 'Movement', duration: 0.7,
      keyframes: [
        { time: 0, label: 'Contact L', pose: r15({ Waist: [-8, 0, 0], RightUpperLeg: [-55, 0, 0], LeftUpperLeg: [45, 0, 0], RightLowerLeg: [25, 0, 0], LeftLowerLeg: [70, 0, 0], RightUpperArm: [60, 0, 6], LeftUpperArm: [-60, 0, -6], RightLowerArm: [70, 0, 0], LeftLowerArm: [70, 0, 0] }) },
        { time: 0.35, label: 'Contact R', pose: r15({ Waist: [-8, 0, 0], RightUpperLeg: [45, 0, 0], LeftUpperLeg: [-55, 0, 0], RightLowerLeg: [70, 0, 0], LeftLowerLeg: [25, 0, 0], RightUpperArm: [-60, 0, 6], LeftUpperArm: [60, 0, -6], RightLowerArm: [70, 0, 0], LeftLowerArm: [70, 0, 0] }) },
        { time: 0.7, label: 'Contact L', pose: r15({ Waist: [-8, 0, 0], RightUpperLeg: [-55, 0, 0], LeftUpperLeg: [45, 0, 0], RightLowerLeg: [25, 0, 0], LeftLowerLeg: [70, 0, 0], RightUpperArm: [60, 0, 6], LeftUpperArm: [-60, 0, -6], RightLowerArm: [70, 0, 0], LeftLowerArm: [70, 0, 0] }) },
      ],
    },
  },
  {
    id: 'tpl_anim_attack',
    name: 'Zombie attack',
    category: 'animation',
    tags: ['animation', 'attack', 'zombie', 'npc'],
    description: 'Two-armed lunge that reads clearly on a zombie NPC.',
    payload: {
      name: 'Zombie_Attack', rig: 'R15', loop: false, priority: 'Action', duration: 1.1,
      keyframes: [
        { time: 0, label: 'Wind up', pose: r15({ Waist: [6, 0, 0], RightUpperArm: [-40, 0, 10], LeftUpperArm: [-40, 0, -10], Neck: [-6, 0, 0] }) },
        { time: 0.3, label: 'Lunge', pose: r15({ Waist: [-18, 0, 0], RightUpperArm: [-95, 0, 6], LeftUpperArm: [-95, 0, -6], RightLowerArm: [-20, 0, 0], LeftLowerArm: [-20, 0, 0], Neck: [10, 0, 0], RightUpperLeg: [-20, 0, 0] }) },
        { time: 0.6, label: 'Strike', pose: r15({ Waist: [-8, 0, 0], RightUpperArm: [-130, 0, 4], LeftUpperArm: [-130, 0, -4], RightLowerArm: [-40, 0, 0], LeftLowerArm: [-40, 0, 0], Neck: [4, 0, 0] }) },
        { time: 1.1, label: 'Recover', pose: r15({ Waist: [0, 0, 0], RightUpperArm: [-40, 0, 10], LeftUpperArm: [-40, 0, -10], Neck: [0, 0, 0] }) },
      ],
    },
  },
  {
    id: 'tpl_anim_reload',
    name: 'Weapon reload',
    category: 'animation',
    tags: ['animation', 'reload', 'weapon'],
    description: 'Magazine out, magazine in, charge handle — 1.6s action.',
    payload: {
      name: 'Weapon_Reload', rig: 'R15', loop: false, priority: 'Action', duration: 1.6,
      keyframes: [
        { time: 0, label: 'Ready', pose: r15({ RightUpperArm: [-70, 0, 8], LeftUpperArm: [-60, 0, -20], RightLowerArm: [-30, 0, 0], LeftLowerArm: [-45, 0, 0] }) },
        { time: 0.4, label: 'Mag out', pose: r15({ RightUpperArm: [-60, 0, 8], LeftUpperArm: [-30, 0, -30], RightLowerArm: [-40, 0, 0], LeftLowerArm: [-70, 0, 0], Neck: [8, 0, 0] }) },
        { time: 0.9, label: 'Mag in', pose: r15({ RightUpperArm: [-65, 0, 8], LeftUpperArm: [-80, 0, -10], RightLowerArm: [-35, 0, 0], LeftLowerArm: [-30, 0, 0], Neck: [10, 0, 0] }) },
        { time: 1.3, label: 'Charge', pose: r15({ RightUpperArm: [-90, 0, 8], LeftUpperArm: [-55, 0, -22], RightLowerArm: [-55, 0, 0], LeftLowerArm: [-50, 0, 0] }) },
        { time: 1.6, label: 'Ready', pose: r15({ RightUpperArm: [-70, 0, 8], LeftUpperArm: [-60, 0, -20], RightLowerArm: [-30, 0, 0], LeftLowerArm: [-45, 0, 0] }) },
      ],
    },
  },
  {
    id: 'tpl_anim_dance',
    name: 'Pet dance',
    category: 'animation',
    tags: ['animation', 'dance', 'pet'],
    description: 'Bouncy 2 second dance loop with hip sway.',
    payload: {
      name: 'Pet_Dance', rig: 'R15', loop: true, priority: 'Action', duration: 2,
      keyframes: [
        { time: 0, label: 'Left', pose: r15({ Waist: [0, 0, -10], RightUpperArm: [-20, 0, 45], LeftUpperArm: [0, 0, -20], RightUpperLeg: [-10, 0, 0] }) },
        { time: 0.5, label: 'Up', pose: r15({ Waist: [-6, 0, 0], RightUpperArm: [-30, 0, 80], LeftUpperArm: [-30, 0, -80] }) },
        { time: 1, label: 'Right', pose: r15({ Waist: [0, 0, 10], RightUpperArm: [0, 0, 20], LeftUpperArm: [-20, 0, -45], LeftUpperLeg: [-10, 0, 0] }) },
        { time: 1.5, label: 'Up', pose: r15({ Waist: [-6, 0, 0], RightUpperArm: [-30, 0, 80], LeftUpperArm: [-30, 0, -80] }) },
        { time: 2, label: 'Left', pose: r15({ Waist: [0, 0, -10], RightUpperArm: [-20, 0, 45], LeftUpperArm: [0, 0, -20], RightUpperLeg: [-10, 0, 0] }) },
      ],
    },
  },
  {
    id: 'tpl_anim_sit',
    name: 'Sit down',
    category: 'animation',
    tags: ['animation', 'sit', 'r6'],
    description: 'R6 sit pose — good for benches, vehicles and chairs.',
    payload: {
      name: 'R6_Sit', rig: 'R6', loop: false, priority: 'Action', duration: 0.8,
      keyframes: [
        { time: 0, label: 'Stand', pose: { 'Right Hip': [0, 0, 0], 'Left Hip': [0, 0, 0], 'Right Shoulder': [0, 0, 0], 'Left Shoulder': [0, 0, 0] } },
        { time: 0.8, label: 'Sit', pose: { 'Right Hip': [-90, 0, 0], 'Left Hip': [-90, 0, 0], 'Right Shoulder': [-15, 0, 8], 'Left Shoulder': [-15, 0, -8], Neck: [6, 0, 0] } },
      ],
    },
  },
];

export const THUMBNAIL_TEMPLATES = [
  { id: 'tpl_thumb_sim', name: 'Simulator thumbnail', category: 'thumbnail', tags: ['simulator', 'thumbnail'], description: 'Bright pet-collector thumbnail with a big title and reward glow.', payload: { prompt: 'Roblox simulator game thumbnail, cheerful character collecting glowing pets on a floating island, coins bursting, bright rim light, bold readable title area on the left, 16:9, high contrast, polished game promo art', style: 'vibrant-3d', preset: 'thumbnail' } },
  { id: 'tpl_thumb_fight', name: 'Fighting game thumbnail', category: 'thumbnail', tags: ['fighting', 'thumbnail'], description: 'Two fighters mid-clash with impact effects.', payload: { prompt: 'Roblox fighting game thumbnail, two blocky fighters clashing mid-air, energy impact sparks, dramatic dark blue background, cinematic lighting, space for title text, 16:9', style: 'cinematic', preset: 'thumbnail' } },
  { id: 'tpl_thumb_pet', name: 'Pet simulator thumbnail', category: 'thumbnail', tags: ['pets', 'thumbnail'], description: 'Cute pets with rarity sparkle and a clean title zone.', payload: { prompt: 'Roblox pet simulator thumbnail, cute blocky pets with rarity sparkles, rainbow glow, pastel sky background, big character on the right, clean title space on the left, 16:9', style: 'stylized', preset: 'thumbnail' } },
  { id: 'tpl_thumb_survival', name: 'Survival game thumbnail', category: 'thumbnail', tags: ['survival', 'thumbnail'], description: 'Moody survival scene with a hero and a threat.', payload: { prompt: 'Roblox survival game thumbnail, lone blocky survivor with a torch facing a dark forest monster, fog, orange torch glow against cold blue night, cinematic composition, 16:9', style: 'cinematic', preset: 'thumbnail' } },
  { id: 'tpl_thumb_event', name: 'Event thumbnail', category: 'thumbnail', tags: ['event', 'thumbnail'], description: 'Seasonal event art with confetti and a bold banner.', payload: { prompt: 'Roblox seasonal event thumbnail, celebration scene with confetti, festive decorations, characters cheering, glowing banner space, vivid blue and gold palette, 16:9', style: 'vibrant-3d', preset: 'thumbnail' } },
  { id: 'tpl_icon_game', name: 'Game icon', category: 'thumbnail', tags: ['icon', 'thumbnail'], description: 'Square icon with one hero object readable at 150px.', payload: { prompt: 'Roblox game icon, single hero object centred, bold thick shapes, dark navy background with blue rim light, extremely readable at small size, no text, 1:1', style: 'iconic', preset: 'icon' } },
];

export const GAME_TEMPLATES = [
  { id: 'tpl_game_sim', name: 'Simulator', category: 'game', tags: ['simulator', 'game'], description: 'Collect → sell → upgrade → rebirth loop with pets and zones.', payload: { prompt: 'Build me a complete Roblox simulator game: collectible spawners, sell zone, upgrades, rebirth multiplier, pets, leaderstats and DataStore saving.', systems: ['leaderstats', 'DataStore', 'sell zone', 'rebirth', 'pets', 'upgrades'] } },
  { id: 'tpl_game_tycoon', name: 'Tycoon', category: 'game', tags: ['tycoon', 'game'], description: 'Dropper → conveyor → cash → unlock buttons chain.', payload: { prompt: 'Build a classic Roblox tycoon: dropper, conveyor, cash collector, purchase buttons that unlock new droppers, and saved progress.', systems: ['tycoon kit', 'purchase buttons', 'DataStore', 'cash loop'] } },
  { id: 'tpl_game_td', name: 'Tower defense', category: 'game', tags: ['tower defense', 'game'], description: 'Wave spawner, path following, tower placement and upgrades.', payload: { prompt: 'Build a Roblox tower defense game: enemy wave spawner on a path, tower placement grid, targeting AI, upgrades and cash rewards.', systems: ['wave spawner', 'pathfinding path', 'tower placement', 'targeting', 'upgrades'] } },
  { id: 'tpl_game_survival', name: 'Survival', category: 'game', tags: ['survival', 'game'], description: 'Hunger, resources, crafting and night threats.', payload: { prompt: 'Build a Roblox survival game: hunger/thirst stats, resource gathering with tools, crafting menu, campfire, and night-time enemy waves.', systems: ['stats', 'gathering tools', 'crafting', 'enemy waves', 'DataStore'] } },
  { id: 'tpl_game_fight', name: 'Fighting', category: 'game', tags: ['fighting', 'game'], description: 'Combo combat with server-validated hitboxes.', payload: { prompt: 'Build a Roblox fighting game: combo combat system with server-validated hitboxes, blocking, dashes, health bars and a round system.', systems: ['combat', 'hitboxes', 'blocking', 'rounds', 'leaderboard'] } },
  { id: 'tpl_game_pets', name: 'Pet collection', category: 'game', tags: ['pets', 'game'], description: 'Egg hatching, rarity table and equipped pet followers.', payload: { prompt: 'Build a Roblox pet collection game: egg hatching with a rarity table, pet inventory, equip up to 3 pets that follow the player, and trading.', systems: ['eggs', 'rarity', 'inventory', 'followers', 'trading'] } },
];

export const ALL_TEMPLATES = [
  ...MODEL_TEMPLATES,
  ...UI_TEMPLATES,
  ...ANIMATION_TEMPLATES,
  ...THUMBNAIL_TEMPLATES,
  ...GAME_TEMPLATES,
];

export const TEMPLATE_CATEGORIES = [
  { id: 'all', name: 'All templates' },
  { id: 'weapons', name: 'Weapons' },
  { id: 'pets', name: 'Pets' },
  { id: 'characters', name: 'Characters' },
  { id: 'environment', name: 'Environments' },
  { id: 'other', name: 'Props & vehicles' },
  { id: 'ui', name: 'Interfaces' },
  { id: 'animation', name: 'Animations' },
  { id: 'thumbnail', name: 'Thumbnails & icons' },
  { id: 'game', name: 'Game systems' },
];

export const IMAGE_PRESETS = {
  thumbnail: {
    id: 'thumbnail',
    label: 'Roblox game thumbnail',
    aspect: '16:9',
    width: 1920,
    height: 1080,
    composition: 'Hero subject on the right third, title space on the left, depth layers, rim light.',
    formats: ['png', 'jpg'],
  },
  icon: {
    id: 'icon',
    label: 'Roblox game icon',
    aspect: '1:1',
    width: 512,
    height: 512,
    composition: 'One centred hero object, thick readable shapes, no small text, works at 150px.',
    formats: ['png', 'jpg'],
  },
  gamepass: {
    id: 'gamepass',
    label: 'Roblox gamepass icon',
    aspect: '1:1',
    width: 150,
    height: 150,
    composition: 'Single product hero, extreme contrast, no fine detail, readable at 150×150.',
    formats: ['png', 'jpg'],
  },
  custom: {
    id: 'custom',
    label: 'Custom size',
    aspect: '1:1',
    width: 1024,
    height: 1024,
    composition: 'User-defined canvas.',
    formats: ['png', 'jpg'],
  },
};

export function templatesForCategory(category) {
  if (!category || category === 'all') return ALL_TEMPLATES;
  return ALL_TEMPLATES.filter((t) => t.category === category);
}

export function findTemplate(id) {
  return ALL_TEMPLATES.find((t) => t.id === id) || null;
}

/** IMAGE_PRESETS is keyed by preset id; this resolves a preset or falls back to the thumbnail. */
export const IMAGE_PRESET_LIST = Object.values(IMAGE_PRESETS);

export function findImagePreset(id) {
  const key = String(id || '').trim();
  return IMAGE_PRESET_LIST.find((p) => p.id === key) || IMAGE_PRESETS[key] || IMAGE_PRESET_LIST[0];
}
