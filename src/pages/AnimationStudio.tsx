import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, get, patch, post, withProject } from '../state/AppContext';
import { Button, Card, EmptyState, ErrorNote, Field, SectionHead, Slider, Spinner, Tabs, Toggle } from '../components/ui';
import { Icon } from '../components/Icons';
import { downloadAsset } from '../lib/api';
import { timeAgo } from '../lib/media';
import type { AnimationSpec, Asset, Keyframe } from '../lib/types';

const JOINTS: Record<'R6' | 'R15', string[]> = {
  R6: ['Torso', 'Head', 'Left Arm', 'Right Arm', 'Left Leg', 'Right Leg'],
  R15: [
    'LowerTorso',
    'UpperTorso',
    'Head',
    'LeftUpperArm',
    'LeftLowerArm',
    'RightUpperArm',
    'RightLowerArm',
    'LeftUpperLeg',
    'LeftLowerLeg',
    'RightUpperLeg',
    'RightLowerLeg',
  ],
};

const PRESETS = [
  'idle breathing loop',
  'walk cycle',
  'sprint with forward lean',
  'sword attack swing',
  'zombie lurching attack',
  'pet dance celebration',
  'gun reload',
  'sit down',
];

function blankPose(rig: 'R6' | 'R15'): Record<string, [number, number, number]> {
  return Object.fromEntries(JOINTS[rig].map((joint) => [joint, [0, 0, 0] as [number, number, number]]));
}

/** Very small 2D rig preview: limb angles driven by the selected keyframe. */
function RigPreview({ spec, frame, playing }: { spec: AnimationSpec; frame: number; playing?: boolean }) {
  const kf = spec.keyframes[Math.min(frame, spec.keyframes.length - 1)];
  const pose = kf?.pose || {};
  const deg = (joint: string, axis = 0) => {
    const rot = pose[joint];
    return rot ? Number(rot[axis]) || 0 : 0;
  };
  const limb = (x: number, y: number, len: number, angle: number, color: string, width = 9) => {
    const rad = (angle * Math.PI) / 180;
    return (
      <line
        x1={x}
        y1={y}
        x2={x + Math.sin(rad) * len}
        y2={y + Math.cos(rad) * len}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
      />
    );
  };
  return (
    <div className={`rig-preview ${playing ? 'playing' : ''}`}>
      <svg viewBox="0 0 200 260" width="100%" height="100%" role="img" aria-label="Animation preview">
        <defs>
          <radialGradient id="rigGlow" cx="50%" cy="35%" r="60%">
            <stop offset="0%" stopColor="rgba(96,165,250,0.32)" />
            <stop offset="100%" stopColor="rgba(6,13,30,0)" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="200" height="260" fill="url(#rigGlow)" />
        <circle cx="100" cy="42" r="17" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="2" />
        <rect x="86" y="62" width="28" height="66" rx="9" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1.5" />
        {limb(90, 72, 46, 15 + deg('LeftUpperArm', 0) - deg('LeftUpperArm', 2), '#3b82f6')}
        {limb(110, 72, 46, -15 + deg('RightUpperArm', 0) + deg('RightUpperArm', 2), '#3b82f6')}
        {limb(92, 126, 54, 4 + deg('LeftUpperLeg', 0), '#2563eb', 11)}
        {limb(108, 126, 54, -4 + deg('RightUpperLeg', 0), '#2563eb', 11)}
        <text x="100" y="205" textAnchor="middle" fill="#bfdbfe" fontSize="11" fontFamily="monospace">
          {kf?.label || 'no keyframe'}
        </text>
        <text x="100" y="222" textAnchor="middle" fill="#7c93bd" fontSize="10" fontFamily="monospace">
          t = {(kf?.time ?? 0).toFixed(2)}s / {spec.duration.toFixed(2)}s
        </text>
      </svg>
    </div>
  );
}

export default function AnimationStudio() {
  const { activeProjectId, assetVersion, bumpAssets, toast } = useApp();
  const [prompt, setPrompt] = useState('');
  const [rig, setRig] = useState<'R6' | 'R15'>('R15');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [spec, setSpec] = useState<AnimationSpec | null>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState<'preview' | 'pose' | 'json'>('preview');
  const [saving, setSaving] = useState(false);
  const [animations, setAnimations] = useState<Asset[] | null>(null);
  const playRef = useRef<number | null>(null);

  useEffect(() => {
    get<{ assets: Asset[] }>(withProject('/assets?kind=animation&limit=30', activeProjectId))
      .then((data) => setAnimations(data.assets))
      .catch(() => setAnimations([]));
  }, [activeProjectId, assetVersion]);

  useEffect(() => {
    if (!playing || !spec || spec.keyframes.length === 0) return;
    playRef.current = window.setInterval(() => {
      setFrame((prev) => {
        if (prev + 1 >= spec.keyframes.length) {
          if (spec.loop) return 0;
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, Math.max(120, (spec.duration * 1000) / Math.max(1, spec.keyframes.length) / speed));
    return () => {
      if (playRef.current) window.clearInterval(playRef.current);
    };
  }, [playing, spec, speed]);

  const generate = async () => {
    if (!prompt.trim()) {
      setError('Describe the animation you want.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ asset: Asset }>('/generate/animation', {
        prompt: prompt.trim(),
        rig,
        projectId: activeProjectId,
      });
      setAsset(data.asset);
      setSpec(data.asset.spec as unknown as AnimationSpec);
      setFrame(0);
      bumpAssets();
      setAnimations(null);
      void get<{ assets: Asset[] }>(withProject('/assets?kind=animation&limit=30', activeProjectId))
        .then((d) => setAnimations(d.assets))
        .catch(() => setAnimations([]));
      toast('Animation generated.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Animation generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const openAnimation = async (id: string) => {
    setBusy(true);
    try {
      const data = await get<{ asset: Asset }>(`/assets/${id}`);
      setAsset(data.asset);
      setSpec(data.asset.spec as unknown as AnimationSpec);
      setFrame(0);
      setError(null);
    } catch (err) {
      setError((err as Error).message || 'Could not open that animation.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!asset || !spec) return;
    setSaving(true);
    try {
      await patch(`/assets/${asset.id}`, { spec });
      bumpAssets();
      toast('Animation saved.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Could not save the animation.');
    } finally {
      setSaving(false);
    }
  };

  const setPose = (joint: string, axis: number, value: number) => {
    if (!spec) return;
    const keyframes = spec.keyframes.map((kf, index) => {
      if (index !== frame) return kf;
      const pose = { ...kf.pose, [joint]: [...(kf.pose[joint] || [0, 0, 0])] as [number, number, number] };
      pose[joint][axis] = value;
      return { ...kf, pose };
    });
    setSpec({ ...spec, keyframes });
  };

  const addKeyframe = () => {
    if (!spec) return;
    const last = spec.keyframes[spec.keyframes.length - 1];
    const time = Math.min(spec.duration, (last?.time ?? 0) + 0.4);
    const kf: Keyframe = {
      time,
      label: `Keyframe ${spec.keyframes.length + 1}`,
      pose: last ? structuredClone(last.pose) : blankPose(spec.rig),
    };
    setSpec({ ...spec, keyframes: [...spec.keyframes, kf] });
    setFrame(spec.keyframes.length);
  };

  const removeKeyframe = () => {
    if (!spec || spec.keyframes.length <= 1) return;
    setSpec({ ...spec, keyframes: spec.keyframes.filter((_, index) => index !== frame) });
    setFrame(Math.max(0, frame - 1));
  };

  const current = spec?.keyframes[frame];
  const jointList = useMemo(() => (spec ? JOINTS[spec.rig] : []), [spec]);

  return (
    <div className="stack">
      <SectionHead
        title="Animation Studio"
        sub="Describe a motion, scrub the timeline, tune joint rotations, and export a KeyframeSequence or Luau implementation."
        action={
          asset && spec ? (
            <Button size="sm" variant="ghost" icon="save" onClick={save} loading={saving}>
              Save
            </Button>
          ) : null
        }
      />

      <div className="studio-grid wide-left">
        <Card title="Create">
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Describe the animation">
              <textarea
                className="input"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Make the zombie attack with a heavy overhead swing and a slow recovery"
              />
            </Field>
            <Field label="Rig">
              <Tabs
                tabs={[
                  { id: 'R15', label: 'R15' },
                  { id: 'R6', label: 'R6' },
                ]}
                value={rig}
                onChange={(id) => setRig(id as 'R6' | 'R15')}
              />
            </Field>
            <div className="row wrap" style={{ gap: 6 }}>
              {PRESETS.map((preset) => (
                <button key={preset} type="button" className="chip" onClick={() => setPrompt(`Create a ${preset} animation for a ${rig} rig`)}>
                  {preset}
                </button>
              ))}
            </div>
            {error && <ErrorNote>{error}</ErrorNote>}
            <Button variant="primary" icon="sparkles" onClick={generate} loading={busy} block>
              Generate animation
            </Button>

            <div>
              <span className="field-label">Saved animations</span>
              {animations === null ? (
                <Spinner />
              ) : animations.length === 0 ? (
                <p className="tiny muted">No animations saved yet.</p>
              ) : (
                <ul className="list">
                  {animations.map((item) => (
                    <li key={item.id}>
                      <button type="button" className={`list-row ${asset?.id === item.id ? 'active' : ''}`} onClick={() => openAnimation(item.id)}>
                        <Icon name="animation" size={13} />
                        <span className="truncate">{item.title}</span>
                        <span className="tiny muted">{timeAgo(item.createdAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>

        <Card
          title="Preview & timeline"
          action={
            <div className="row" style={{ gap: 6 }}>
              <Tabs
                tabs={[
                  { id: 'preview', label: 'Rig' },
                  { id: 'pose', label: 'Joints' },
                  { id: 'json', label: 'JSON' },
                ]}
                value={tab}
                onChange={(id) => setTab(id as 'preview' | 'pose' | 'json')}
              />
            </div>
          }
        >
          {!spec ? (
            <EmptyState icon="animation" title="No animation loaded" body="Generate one from a description, or open a saved animation from the list." />
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              {tab === 'preview' && <RigPreview spec={spec} frame={frame} playing={playing} />}
              {tab === 'pose' && (
                <div className="joint-grid">
                  {jointList.map((joint) => (
                    <div key={joint} className="joint-row">
                      <span className="tiny mono truncate">{joint}</span>
                      {[0, 1, 2].map((axis) => (
                        <input
                          key={axis}
                          type="range"
                          min={-120}
                          max={120}
                          value={Number(current?.pose?.[joint]?.[axis] ?? 0)}
                          onChange={(e) => setPose(joint, axis, Number(e.target.value))}
                          title={['X', 'Y', 'Z'][axis]}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              )}
              {tab === 'json' && <pre className="code-view mono tiny">{JSON.stringify(spec, null, 2)}</pre>}

              <div className="timeline">
                <div className="timeline-track">
                  {spec.keyframes.map((kf, index) => (
                    <button
                      key={`${kf.time}-${index}`}
                      type="button"
                      className={`keyframe ${index === frame ? 'active' : ''}`}
                      style={{ left: `${(kf.time / Math.max(spec.duration, 0.1)) * 100}%` }}
                      onClick={() => setFrame(index)}
                      title={`${kf.label} @ ${kf.time.toFixed(2)}s`}
                    />
                  ))}
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="tiny muted mono">0s</span>
                  <span className="tiny muted mono">{spec.duration.toFixed(2)}s</span>
                </div>
              </div>

              <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
                <Button size="sm" icon={playing ? 'pause' : 'play'} onClick={() => setPlaying((p) => !p)}>
                  {playing ? 'Pause' : 'Play'}
                </Button>
                <Button size="sm" variant="ghost" icon="stop" onClick={() => { setPlaying(false); setFrame(0); }}>
                  Stop
                </Button>
                <Button size="sm" variant="ghost" icon="plus" onClick={addKeyframe}>
                  Keyframe
                </Button>
                <Button size="sm" variant="ghost" icon="minus" onClick={removeKeyframe} disabled={spec.keyframes.length <= 1}>
                  Remove
                </Button>
                <label className="row tiny muted" style={{ gap: 6 }}>
                  Speed
                  <input type="range" min={0.25} max={2} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
                  {speed}×
                </label>
                <label className="row tiny muted" style={{ gap: 6 }}>
                  <input type="checkbox" checked={spec.loop} onChange={(e) => setSpec({ ...spec, loop: e.target.checked })} />
                  Loop
                </label>
              </div>

              <div className="grid-2">
                <Field label="Animation name">
                  <input className="input" value={spec.name} onChange={(e) => setSpec({ ...spec, name: e.target.value })} />
                </Field>
                <Field label="Duration (seconds)">
                  <input
                    className="input"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={spec.duration}
                    onChange={(e) => setSpec({ ...spec, duration: Math.max(0.1, Number(e.target.value)) })}
                  />
                </Field>
              </div>

              <div className="row wrap" style={{ gap: 6 }}>
                <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset!.id, 'rbxmx').catch((e) => toast(e.message, 'error'))}>
                  KeyframeSequence (.rbxmx)
                </Button>
                <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset!.id, 'luau').catch((e) => toast(e.message, 'error'))}>
                  Luau script
                </Button>
                <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset!.id, 'json').catch((e) => toast(e.message, 'error'))}>
                  Project JSON
                </Button>
              </div>
              <p className="tiny muted">
                KeyframeSequence files load in Studio through the Animation Editor. Uploading the animation to Roblox to obtain a published
                animation ID happens inside Studio — RoForge never invents an ID.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
