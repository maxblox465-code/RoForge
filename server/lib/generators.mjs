/**
 * RoForge generators.
 *
 * These are real, deterministic code/asset producers: Roblox Luau builders,
 * OBJ meshes, binary glTF (GLB) and Roblox KeyframeSequence XML. They never
 * pretend to have published anything to Roblox.
 */

const DEG = Math.PI / 180;

function toHex(color, fallback = '#3b82f6') {
  const value = String(color || fallback).trim();
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  const named = { red: '#ef4444', blue: '#3b82f6', green: '#22c55e', white: '#ffffff', black: '#0b1120', grey: '#94a3b8', gray: '#94a3b8', yellow: '#eab308', purple: '#a855f7', orange: '#f97316' };
  return named[value.toLowerCase()] || fallback;
}

function hexToRgb(hex) {
  const h = toHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

function rotationMatrix([rx = 0, ry = 0, rz = 0]) {
  const cx = Math.cos(rx * DEG), sx = Math.sin(rx * DEG);
  const cy = Math.cos(ry * DEG), sy = Math.sin(ry * DEG);
  const cz = Math.cos(rz * DEG), sz = Math.sin(rz * DEG);
  // Rx * Ry * Rz
  return [
    [cy * cz, -cy * sz, sy],
    [sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy],
    [-cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy],
  ];
}

function applyMatrix(m, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/* ------------------------------------------------------------------ */
/* Primitive geometry (local space, centred on origin, Y up)          */
/* ------------------------------------------------------------------ */

function boxTriangles(size) {
  const [w, h, d] = size.map((n) => Math.max(0.02, Number(n) || 0.2));
  const x = w / 2, y = h / 2, z = d / 2;
  const faces = [
    { n: [0, 1, 0], q: [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]] },
    { n: [0, -1, 0], q: [[-x, -y, z], [x, -y, z], [x, -y, -z], [-x, -y, -z]] },
    { n: [0, 0, 1], q: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    { n: [0, 0, -1], q: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
    { n: [1, 0, 0], q: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
    { n: [-1, 0, 0], q: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] },
  ];
  const tris = [];
  for (const face of faces) {
    const [a, b, c, d2] = face.q;
    tris.push({ p: [a, b, c], n: [face.n, face.n, face.n] });
    tris.push({ p: [a, c, d2], n: [face.n, face.n, face.n] });
  }
  return tris;
}

function cylinderTriangles(size, segments = 18) {
  const radius = Math.max(0.01, Math.min(Number(size[0]) || 0.2, Number(size[2]) || 0.2) / 2);
  const height = Math.max(0.02, Number(size[1]) || 0.2);
  const y = height / 2;
  const tris = [];
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0 = [Math.cos(a0) * radius, -y, Math.sin(a0) * radius];
    const p1 = [Math.cos(a1) * radius, -y, Math.sin(a1) * radius];
    const p2 = [Math.cos(a1) * radius, y, Math.sin(a1) * radius];
    const p3 = [Math.cos(a0) * radius, y, Math.sin(a0) * radius];
    const n0 = [Math.cos(a0), 0, Math.sin(a0)];
    const n1 = [Math.cos(a1), 0, Math.sin(a1)];
    tris.push({ p: [p0, p1, p2], n: [n0, n1, n1] });
    tris.push({ p: [p0, p2, p3], n: [n0, n1, n0] });
    tris.push({ p: [[0, y, 0], p3, p2], n: [[0, 1, 0], [0, 1, 0], [0, 1, 0]] });
    tris.push({ p: [[0, -y, 0], p1, p0], n: [[0, -1, 0], [0, -1, 0], [0, -1, 0]] });
  }
  return tris;
}

function sphereTriangles(size, lat = 12, long = 16) {
  const rx = Math.max(0.01, Number(size[0]) / 2 || 0.1);
  const ry = Math.max(0.01, Number(size[1]) / 2 || 0.1);
  const rz = Math.max(0.01, Number(size[2]) / 2 || 0.1);
  const point = (i, j) => {
    const phi = (i / lat) * Math.PI;
    const theta = (j / long) * Math.PI * 2;
    return [Math.sin(phi) * Math.cos(theta) * rx, Math.cos(phi) * ry, Math.sin(phi) * Math.sin(theta) * rz];
  };
  const normAt = (p) => normalize([p[0] / (rx * rx), p[1] / (ry * ry), p[2] / (rz * rz)]);
  const tris = [];
  for (let i = 0; i < lat; i += 1) {
    for (let j = 0; j < long; j += 1) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      tris.push({ p: [a, b, c], n: [normAt(a), normAt(b), normAt(c)] });
      tris.push({ p: [a, c, d], n: [normAt(a), normAt(c), normAt(d)] });
    }
  }
  return tris;
}

function wedgeTriangles(size) {
  const [w, h, d] = size.map((n) => Math.max(0.02, Number(n) || 0.2));
  const x = w / 2, y = h / 2, z = d / 2;
  const v = {
    a: [-x, -y, -z], b: [x, -y, -z], c: [x, -y, z], d: [-x, -y, z],
    e: [-x, y, -z], f: [x, y, -z],
  };
  const quads = [
    [v.a, v.b, v.c, v.d], // bottom
    [v.a, v.e, v.f, v.b], // back vertical
    [v.d, v.c, v.f, v.e], // slope
    [v.a, v.d, v.e, v.e], // left
    [v.b, v.f, v.c, v.c], // right
  ];
  const tris = [];
  for (const q of quads) {
    const [p0, p1, p2, p3] = q;
    const n = normalize(cross(sub(p1, p0), sub(p2, p0)));
    tris.push({ p: [p0, p1, p2], n: [n, n, n] });
    tris.push({ p: [p0, p2, p3], n: [n, n, n] });
  }
  return tris;
}

export function normalizeModelSpec(spec = {}) {
  const parts = Array.isArray(spec.parts) ? spec.parts : [];
  return {
    name: String(spec.name || 'RoForge Model').slice(0, 80),
    description: String(spec.description || '').slice(0, 400),
    primaryColor: toHex(spec.primaryColor, '#3b82f6'),
    parts: parts.slice(0, 120).map((part, index) => ({
      name: String(part.name || `Part${index + 1}`).replace(/[^\w\s-]/g, '').slice(0, 40) || `Part${index + 1}`,
      shape: ['box', 'cylinder', 'sphere', 'wedge'].includes(part.shape) ? part.shape : 'box',
      size: [Number(part.size?.[0]) || 1, Number(part.size?.[1]) || 1, Number(part.size?.[2]) || 1].map((n) => Math.max(0.02, Math.min(512, n))),
      position: [Number(part.position?.[0]) || 0, Number(part.position?.[1]) || 0, Number(part.position?.[2]) || 0],
      rotation: [Number(part.rotation?.[0]) || 0, Number(part.rotation?.[1]) || 0, Number(part.rotation?.[2]) || 0],
      color: toHex(part.color, toHex(spec.primaryColor, '#3b82f6')),
      material: String(part.material || 'SmoothPlastic').slice(0, 30),
      transparency: Math.max(0, Math.min(1, Number(part.transparency) || 0)),
      anchored: part.anchored !== false,
      shape3d: part.shape3d ? String(part.shape3d).slice(0, 30) : '',
    })),
  };
}

/** Flatten a model spec into world-space triangles. */
export function modelTriangles(spec) {
  const normalized = normalizeModelSpec(spec);
  const tris = [];
  for (const part of normalized.parts) {
    const local =
      part.shape === 'cylinder' ? cylinderTriangles(part.size)
        : part.shape === 'sphere' ? sphereTriangles(part.size)
          : part.shape === 'wedge' ? wedgeTriangles(part.size)
            : boxTriangles(part.size);
    const matrix = rotationMatrix(part.rotation);
    const rgb = hexToRgb(part.color);
    for (const tri of local) {
      tris.push({
        part: part.name,
        color: rgb,
        p: tri.p.map((p) => {
          const r = applyMatrix(matrix, p);
          return [r[0] + part.position[0], r[1] + part.position[1], r[2] + part.position[2]];
        }),
        n: tri.n.map((n) => applyMatrix(matrix, n)),
      });
    }
  }
  return { spec: normalized, tris };
}

export function modelToOBJ(spec) {
  const { spec: normalized, tris } = modelTriangles(spec);
  const lines = [
    `# RoForge OBJ export — ${normalized.name}`,
    `# ${new Date().toISOString()} — units: Roblox studs`,
    `# parts: ${normalized.parts.length}, triangles: ${tris.length}`,
  ];
  let vIndex = 1;
  let currentPart = null;
  for (const tri of tris) {
    if (tri.part !== currentPart) {
      currentPart = tri.part;
      lines.push(`o ${currentPart.replace(/\s+/g, '_')}`);
    }
    for (let i = 0; i < 3; i += 1) {
      lines.push(`v ${tri.p[i][0].toFixed(4)} ${tri.p[i][1].toFixed(4)} ${tri.p[i][2].toFixed(4)}`);
      lines.push(`vn ${tri.n[i][0].toFixed(4)} ${tri.n[i][1].toFixed(4)} ${tri.n[i][2].toFixed(4)}`);
    }
    lines.push(`f ${vIndex}//${vIndex} ${vIndex + 1}//${vIndex + 1} ${vIndex + 2}//${vIndex + 2}`);
    vIndex += 3;
  }
  return { text: lines.join('\n'), triangles: tris.length };
}

function pad4(buffer) {
  const remainder = buffer.length % 4;
  if (remainder === 0) return buffer;
  return Buffer.concat([buffer, Buffer.alloc(4 - remainder)]);
}

export function modelToGLB(spec) {
  const { spec: normalized, tris } = modelTriangles(spec);
  const vertexCount = tris.length * 3;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let o = 0;
  for (const tri of tris) {
    for (let i = 0; i < 3; i += 1) {
      const p = tri.p[i];
      const n = tri.n[i];
      positions[o] = p[0]; positions[o + 1] = p[1]; positions[o + 2] = p[2];
      normals[o] = n[0]; normals[o + 1] = n[1]; normals[o + 2] = n[2];
      colors[o] = tri.color[0]; colors[o + 1] = tri.color[1]; colors[o + 2] = tri.color[2];
      for (let k = 0; k < 3; k += 1) {
        min[k] = Math.min(min[k], p[k]);
        max[k] = Math.max(max[k], p[k]);
      }
      o += 3;
    }
  }
  const posBuf = Buffer.from(positions.buffer);
  const normBuf = Buffer.from(normals.buffer);
  const colBuf = Buffer.from(colors.buffer);
  const bin = Buffer.concat([pad4(posBuf), pad4(normBuf), pad4(colBuf)]);
  const posLen = pad4(posBuf).length;
  const normLen = pad4(normBuf).length;

  const gltf = {
    asset: { version: '2.0', generator: 'RoForge' },
    scene: 0,
    scenes: [{ nodes: [0], name: normalized.name }],
    nodes: [{ mesh: 0, name: normalized.name }],
    meshes: [{ name: normalized.name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0, mode: 4 }] }],
    materials: [{
      name: 'RoForgeMaterial',
      doubleSided: true,
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.15, roughnessFactor: 0.7 },
    }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posLen, target: 34962 },
      { buffer: 0, byteOffset: posLen, byteLength: normLen, target: 34962 },
      { buffer: 0, byteOffset: posLen + normLen, byteLength: colBuf.length, target: 34962 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: vertexCount, type: 'VEC3' },
    ],
  };

  const jsonChunk = pad4(Buffer.from(JSON.stringify(gltf), 'utf8'));
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(bin.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // BIN
  const total = 12 + 8 + jsonChunk.length + 8 + bin.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  return { buffer: Buffer.concat([header, jsonHeader, jsonChunk, binHeader, bin]), triangles: tris.length };
}

/* ------------------------------------------------------------------ */
/* Luau generation                                                    */
/* ------------------------------------------------------------------ */

const MATERIALS = ['SmoothPlastic', 'Plastic', 'Neon', 'Metal', 'Wood', 'WoodPlanks', 'Concrete', 'Brick', 'Cobblestone', 'Granite', 'Marble', 'Slate', 'Sand', 'Fabric', 'Glass', 'ForceField', 'Ice', 'DiamondPlate', 'CorrodedMetal', 'Foil'];

function luaString(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

export function modelToLuau(spec, { parent = 'ReplicatedStorage', scriptName } = {}) {
  const normalized = normalizeModelSpec(spec);
  const name = scriptName || `${normalized.name.replace(/[^\w]/g, '') || 'RoForgeModel'}Builder`;
  const lines = [
    '--!strict',
    `-- ${normalized.name} — generated by RoForge`,
    `-- ${normalized.description || 'Roblox-ready model built from parts.'}`,
    '-- Drop this Script in ServerScriptService (or run it from the command bar).',
    '',
    'local TARGET = game:GetService("ReplicatedStorage")',
    `local MODEL_NAME = ${luaString(normalized.name)}`,
    '',
    'local previous = TARGET:FindFirstChild(MODEL_NAME)',
    'if previous then previous:Destroy() end',
    '',
    'local model = Instance.new("Model")',
    'model.Name = MODEL_NAME',
    '',
    'local function part(props: { [string]: any }): Part',
    '    local p = Instance.new("Part")',
    '    p.Anchored = props.anchored ~= false',
    '    p.CanCollide = props.canCollide ~= false',
    '    p.Name = props.name',
    '    p.Size = props.size',
    '    p.CFrame = props.cframe',
    '    p.Color = props.color',
    '    p.Material = props.material',
    '    p.Transparency = props.transparency or 0',
    '    p.TopSurface = Enum.SurfaceType.Smooth',
    '    p.BottomSurface = Enum.SurfaceType.Smooth',
    '    if props.mesh then',
    '        local mesh = Instance.new(props.mesh)',
    '        mesh.Parent = p',
    '    end',
    '    p.Parent = model',
    '    return p',
    'end',
    '',
    'local parts: { Part } = {}',
    '',
  ];

  for (const part of normalized.parts) {
    const [px, py, pz] = part.position.map((n) => Number(n).toFixed(3));
    const [rx, ry, rz] = part.rotation.map((n) => Number(n).toFixed(1));
    const [sx, sy, sz] = part.size.map((n) => Number(n).toFixed(3));
    const material = MATERIALS.includes(part.material) ? part.material : 'SmoothPlastic';
    const mesh = part.shape === 'sphere' ? 'SpecialMesh' : part.shape === 'cylinder' ? 'CylinderMesh' : part.shape === 'wedge' ? '' : '';
    lines.push(`do -- ${part.name}`);
    lines.push('    local p = part({');
    lines.push(`        name = ${luaString(part.name)},`);
    lines.push(`        size = Vector3.new(${sx}, ${sy}, ${sz}),`);
    lines.push(`        cframe = CFrame.new(${px}, ${py}, ${pz}) * CFrame.Angles(math.rad(${rx}), math.rad(${ry}), math.rad(${rz})),`);
    lines.push(`        color = Color3.fromHex(${luaString(part.color)}),`);
    lines.push(`        material = Enum.Material.${material},`);
    lines.push(`        transparency = ${part.transparency},`);
    lines.push(`        anchored = ${part.anchored},`);
    if (mesh === 'SpecialMesh') {
      lines.push('        mesh = "SpecialMesh",');
    } else if (mesh === 'CylinderMesh') {
      lines.push('        mesh = "CylinderMesh",');
    }
    lines.push('    })');
    lines.push('    table.insert(parts, p)');
    lines.push('end');
    lines.push('');
  }

  lines.push(
    'model.PrimaryPart = parts[1]',
    'model.Parent = TARGET',
    '',
    '-- Group every part so the model can be moved as one unit',
    'local weldFolder = Instance.new("Folder")',
    'weldFolder.Name = "Joints"',
    'weldFolder.Parent = model',
    '',
    'for _, p in parts do',
    '    local weld = Instance.new("WeldConstraint")',
    '    weld.Part0 = model.PrimaryPart',
    '    weld.Part1 = p',
    '    weld.Parent = weldFolder',
    'end',
    '',
    'print(string.format("[RoForge] %s built with %d parts", MODEL_NAME, #parts))',
    `return model`,
    '',
  );

  return lines.join('\n');
}

const UI_ENUM_PROPS = {
  TextXAlignment: 'TextXAlignment',
  TextYAlignment: 'TextYAlignment',
  Font: 'Font',
  ScaleType: 'ScaleType',
  FillDirection: 'FillDirection',
  HorizontalAlignment: 'HorizontalAlignment',
  VerticalAlignment: 'VerticalAlignment',
  SortOrder: 'SortOrder',
  TextTruncate: 'TextTruncate',
  AutomaticSize: 'AutomaticSize',
  SizeConstraint: 'SizeConstraint',
  ApplyStrokeMode: 'ApplyStrokeMode',
  LineJoinMode: 'LineJoinMode',
  ZIndexBehavior: 'ZIndexBehavior',
  EasingStyle: 'EasingStyle',
  EasingDirection: 'EasingDirection',
};

const UI_NUMBER_PROPS = new Set(['ZIndex', 'Rotation', 'Transparency', 'BackgroundTransparency', 'TextTransparency', 'TextSize', 'LayoutOrder', 'BorderSizePixel', 'ImageTransparency', 'ScrollBarThickness', 'Thickness', 'CornerRadius', 'CellPadding', 'PaddingLeft', 'PaddingRight', 'PaddingTop', 'PaddingBottom', 'MaxVisibleGraphemes', 'AspectRatio', 'BlurSize', 'Transparency']);
const UI_BOOL_PROPS = new Set(['Visible', 'ClipsDescendants', 'TextScaled', 'TextWrapped', 'RichText', 'Active', 'AutoButtonColor', 'Selectable', 'ResetOnSpawn', 'IgnoreGuiInset', 'Interactable', 'UseSiblingOrder', 'FillEmptySpaceColumns', 'FillEmptySpaceRows']);
const UI_COLOR_PROPS = new Set(['BackgroundColor3', 'TextColor3', 'TextStrokeColor3', 'BorderColor3', 'ImageColor3', 'Color', 'TextStrokeTransparency']);
const UI_UDIM2_PROPS = new Set(['Size', 'Position', 'CanvasSize', 'CellSize', 'AnchorPoint']);
const UI_UDIM_PROPS = new Set(['Padding']);
const UI_VECTOR2_PROPS = new Set(['AnchorPoint', 'Padding']);

function luaValue(prop, value) {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return String(value);
  if (prop === 'AnchorPoint' && typeof value === 'string') {
    const [x, y] = String(value).split(',').map((n) => Number(n.trim()) || 0);
    return `Vector2.new(${x}, ${y})`;
  }
  if (UI_UDIM2_PROPS.has(prop) && typeof value === 'string') {
    const nums = String(value).split(',').map((n) => Number(n.trim()) || 0);
    if (nums.length === 4) {
      const [xs, xo, ys, yo] = nums;
      if (xo === 0 && yo === 0) return `UDim2.fromScale(${xs}, ${ys})`;
      if (xs === 0 && ys === 0) return `UDim2.fromOffset(${xo}, ${yo})`;
      return `UDim2.new(${xs}, ${xo}, ${ys}, ${yo})`;
    }
    if (nums.length === 2) return `UDim2.new(${nums[0]}, ${nums[1]}, ${nums[0]}, ${nums[1]})`;
  }
  if (UI_UDIM_PROPS.has(prop) && typeof value === 'string') {
    const n = Number(value) || 0;
    return `UDim.new(0, ${n})`;
  }
  if (UI_COLOR_PROPS.has(prop) && typeof value === 'string' && value.startsWith('#')) {
    return `Color3.fromHex("${toHex(value)}")`;
  }
  if (UI_ENUM_PROPS[prop] && typeof value === 'string' && /^[A-Za-z0-9_]+$/.test(value)) {
    return `Enum.${UI_ENUM_PROPS[prop]}.${value}`;
  }
  if (UI_NUMBER_PROPS.has(prop)) return String(Number(value) || 0);
  if (UI_BOOL_PROPS.has(prop)) return value === true || value === 'true' ? 'true' : 'false';
  if (prop === 'Image') return `"${String(value).replace(/"/g, '\\"')}"`;
  return luaString(value);
}

const CLASS_MESH = {
  UICorner: 'CornerRadius',
  UIGradient: 'Rotation',
  UIStroke: 'Thickness',
  UIGridLayout: 'CellSize',
  UIListLayout: 'Padding',
  UIPadding: 'PaddingLeft',
  UIAspectRatioConstraint: 'AspectRatio',
  UIScale: 'Scale',
  UISizeConstraint: 'MaxSize',
  UITextSizeConstraint: 'MaxTextSize',
  UIPageLayout: 'Padding',
  UITableLayout: 'Padding',
  UICanvasGroup: 'GroupTransparency',
};

export function normalizeUITree(tree = {}) {
  const walk = (node, depth) => {
    const safe = {
      name: String(node.name || node.type || 'Element').replace(/[^\w\s-]/g, '').slice(0, 40) || 'Element',
      type: String(node.type || 'Frame'),
      props: { ...(node.props || {}) },
      children: [],
    };
    if (depth < 8) {
      safe.children = (Array.isArray(node.children) ? node.children : []).slice(0, 60).map((child) => walk(child, depth + 1));
    }
    return safe;
  };
  return {
    name: String(tree.name || 'RoForgeGui').replace(/[^\w]/g, '') || 'RoForgeGui',
    rootType: tree.rootType === 'ScreenGui' || !tree.rootType ? 'ScreenGui' : String(tree.rootType),
    children: (Array.isArray(tree.children) ? tree.children : []).slice(0, 40).map((child) => walk(child, 1)),
  };
}

export function uiToLuau(tree, { scriptName } = {}) {
  const normalized = normalizeUITree(tree);
  const guiName = normalized.name;
  const lines = [
    '--!strict',
    `-- ${guiName} — generated by RoForge`,
    '-- Place this LocalScript in StarterPlayer > StarterPlayerScripts.',
    '',
    'local Players = game:GetService("Players")',
    'local player = Players.LocalPlayer',
    'local playerGui = player:WaitForChild("PlayerGui")',
    '',
    `local existing = playerGui:FindFirstChild(${luaString(guiName)})`,
    'if existing then existing:Destroy() end',
    '',
    `local ${guiName} = Instance.new("ScreenGui")`,
    `${guiName}.Name = ${luaString(guiName)}`,
    `${guiName}.ResetOnSpawn = false`,
    `${guiName}.IgnoreGuiInset = true`,
    `${guiName}.DisplayOrder = 10`,
    `${guiName}.ZIndexBehavior = Enum.ZIndexBehavior.Sibling`,
    `${guiName}.Parent = playerGui`,
    '',
    'local function make(className: string, parent: Instance, name: string): Instance',
    '    local instance = Instance.new(className)',
    '    instance.Name = name',
    '    instance.Parent = parent',
    '    return instance',
    'end',
    '',
  ];

  const usedNames = new Set([guiName]);
  const emit = (node, parentVar, indent) => {
    let varName = node.name.replace(/[^\w]/g, '');
    if (!varName || /^[0-9]/.test(varName)) varName = `Node${varName}`;
    while (usedNames.has(varName)) varName = `${varName}_`;
    usedNames.add(varName);
    const pad = '    '.repeat(indent);
    lines.push(`${pad}local ${varName} = make(${luaString(node.type)}, ${parentVar}, ${luaString(node.name)})`);
    for (const [key, value] of Object.entries(node.props || {})) {
      if (value === '' || value === null || value === undefined) continue;
      if (!/^[A-Za-z][A-Za-z0-9]*$/.test(key)) continue;
      if (key === 'Name' || key === 'Parent') continue;
      lines.push(`${pad}${varName}.${key} = ${luaValue(key, value)}`);
    }
    lines.push('');
    for (const child of node.children) emit(child, varName, indent);
  };

  for (const child of normalized.children) emit(child, guiName, 0);

  lines.push(
    '-- Optional: simple show/hide hook for the whole interface',
    `local toggleButton = ${guiName}:FindFirstChildWhichIsA("TextButton")`,
    'if toggleButton then',
    '    toggleButton.Activated:Connect(function()',
    `        ${guiName}.Enabled = not ${guiName}.Enabled`,
    '    end)',
    'end',
    '',
    `return ${guiName}`,
    '',
  );
  return lines.join('\n');
}

const PRIORITY_MAP = { Core: 0, Idle: 1, Movement: 2, Action: 3, Action2: 4, Action3: 5, Action4: 6 };

function eulerToMatrix([rx = 0, ry = 0, rz = 0]) {
  const m = rotationMatrix([rx, ry, rz]);
  return m;
}

export function normalizeAnimationSpec(spec = {}) {
  const rig = spec.rig === 'R6' ? 'R6' : 'R15';
  const keyframes = (Array.isArray(spec.keyframes) ? spec.keyframes : []).slice(0, 40).map((kf, i) => ({
    time: Math.max(0, Number(kf.time) || 0),
    pose: Object.fromEntries(
      Object.entries(kf.pose || {}).map(([joint, rot]) => [
        String(joint).slice(0, 40),
        [Number(rot?.[0]) || 0, Number(rot?.[1]) || 0, Number(rot?.[2]) || 0],
      ]),
    ),
    label: String(kf.label || `Keyframe ${i + 1}`).slice(0, 40),
  })).sort((a, b) => a.time - b.time);
  return {
    name: String(spec.name || 'RoForge Animation').slice(0, 60),
    rig,
    loop: Boolean(spec.loop),
    priority: PRIORITY_MAP[spec.priority] !== undefined ? spec.priority : 'Action',
    duration: Math.max(0.1, Number(spec.duration) || (keyframes.length ? keyframes[keyframes.length - 1].time + 0.5 : 1)),
    keyframes,
  };
}

export function animationToRbxmx(spec) {
  const anim = normalizeAnimationSpec(spec);
  let referent = 0;
  const nextRef = () => `RBX${(referent += 1)}`;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rootRef = nextRef();
  const parts = [
    '<roblox version="4">',
    `  <Item class="KeyframeSequence" referent="${rootRef}">`,
    '    <Properties>',
    `      <string name="Name">${esc(anim.name)}</string>`,
    `      <int name="Priority">${PRIORITY_MAP[anim.priority] ?? 3}</int>`,
    `      <bool name="Loop">${anim.loop}</bool>`,
    '      <token name="AuthoredHipHeight">0</token>',
    '    </Properties>',
  ];
  for (const kf of anim.keyframes) {
    const kfRef = nextRef();
    parts.push(`    <Item class="Keyframe" referent="${kfRef}">`);
    parts.push('      <Properties>');
    parts.push(`        <string name="Name">${esc(kf.label)}</string>`);
    parts.push(`        <float name="Time">${kf.time.toFixed(3)}</float>`);
    parts.push('      </Properties>');
    for (const [joint, rot] of Object.entries(kf.pose)) {
      const m = eulerToMatrix(rot);
      const poseRef = nextRef();
      parts.push(`      <Item class="Pose" referent="${poseRef}">`);
      parts.push('        <Properties>');
      parts.push(`          <string name="Name">${esc(joint)}</string>`);
      parts.push('          <CoordinateFrame name="CFrame">');
      parts.push('            <X>0</X>');
      parts.push('            <Y>0</Y>');
      parts.push('            <Z>0</Z>');
      parts.push(`            <R00>${m[0][0].toFixed(6)}</R00>`);
      parts.push(`            <R01>${m[0][1].toFixed(6)}</R01>`);
      parts.push(`            <R02>${m[0][2].toFixed(6)}</R02>`);
      parts.push(`            <R10>${m[1][0].toFixed(6)}</R10>`);
      parts.push(`            <R11>${m[1][1].toFixed(6)}</R11>`);
      parts.push(`            <R12>${m[1][2].toFixed(6)}</R12>`);
      parts.push(`            <R20>${m[2][0].toFixed(6)}</R20>`);
      parts.push(`            <R21>${m[2][1].toFixed(6)}</R21>`);
      parts.push(`            <R22>${m[2][2].toFixed(6)}</R22>`);
      parts.push('          </CoordinateFrame>');
      parts.push('        </Properties>');
      parts.push('      </Item>');
    }
    parts.push('    </Item>');
  }
  parts.push('  </Item>');
  parts.push('</roblox>');
  return `${parts.join('\n')}\n`;
}

export function animationToLuau(spec, { animationId = '' } = {}) {
  const anim = normalizeAnimationSpec(spec);
  const id = animationId && /^\d+$/.test(String(animationId)) ? `rbxassetid://${animationId}` : '';
  return [
    '--!strict',
    `-- ${anim.name} — generated by RoForge`,
    `-- Rig: ${anim.rig} · Priority: ${anim.priority} · Length: ${anim.duration.toFixed(2)}s · Loop: ${anim.loop}`,
    '-- 1. Upload the matching KeyframeSequence in Roblox Studio (Animation Editor -> Export)',
    '-- 2. Paste the resulting asset id below',
    '-- 3. Put this script in StarterCharacterScripts (character) or inside the NPC model',
    '',
    `local ANIMATION_ID = ${id ? `"${id}"` : '"" -- TODO: rbxassetid://<id> after uploading in Studio'}`,
    `local ANIMATION_NAME = ${luaString(anim.name)}`,
    `local LOOPED = ${anim.loop}`,
    '',
    'local character = script.Parent',
    'local humanoid = character:FindFirstChildOfClass("Humanoid")',
    'if not humanoid then',
    '    warn("[RoForge] no Humanoid found for " .. ANIMATION_NAME)',
    '    return',
    'end',
    '',
    'if ANIMATION_ID == "" then',
    '    warn("[RoForge] " .. ANIMATION_NAME .. ": set ANIMATION_ID after uploading the keyframes in Studio")',
    '    return',
    'end',
    '',
    'local animator = humanoid:FindFirstChildOfClass("Animator") or Instance.new("Animator", humanoid)',
    'local animation = Instance.new("Animation")',
    'animation.Name = ANIMATION_NAME',
    'animation.AnimationId = ANIMATION_ID',
    '',
    'local track = animator:LoadAnimation(animation)',
    'track.Looped = LOOPED',
    `track.Priority = Enum.AnimationPriority.${anim.priority}`,
    'track:Play()',
    '',
    '-- Keyframe source (angles in degrees) kept for reference:',
    '--[[',
    ...anim.keyframes.map((kf) => `-- t=${kf.time.toFixed(2)}s ${kf.label}: ${Object.entries(kf.pose).map(([j, r]) => `${j}=(${r.join(',')})`).join(' ')}`),
    ']]',
    '',
  ].join('\n');
}

export function exportFormats() {
  return {
    model: ['obj', 'glb', 'lua', 'json'],
    ui: ['lua', 'json'],
    animation: ['rbxmx', 'lua', 'json'],
    image: ['png', 'jpg'],
  };
}
