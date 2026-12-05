import { useEffect, useState } from 'react';
import { useApp, get, post, patch, del } from '../state/AppContext';
import { Button, Card, EmptyState, ErrorNote, Field, Modal, OkNote, SectionHead, Slider, Spinner, Toggle } from '../components/ui';
import { Icon } from '../components/Icons';
import type { ProviderStatus } from '../lib/types';

interface CustomSkill {
  id: string;
  name: string;
  group: string;
  brief?: string;
  instructions: string;
  keywords: string[];
}

const AVATAR_COLORS = ['#2563eb', '#0ea5e9', '#7c3aed', '#0891b2', '#4338ca', '#059669'];

export default function SettingsPage() {
  const { user, providers, updatePreferences, updateProfile, logout, toast, refreshProjects } = useApp();
  const [name, setName] = useState(user?.name || '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || AVATAR_COLORS[0]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordOk, setPasswordOk] = useState(false);
  const [skills, setSkills] = useState<CustomSkill[]>([]);
  const [skillForm, setSkillForm] = useState<CustomSkill | null>(null);
  const [skillError, setSkillError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    get<{ custom: CustomSkill[] }>('/skills')
      .then((data) => setSkills(data.custom))
      .catch(() => setSkills([]));
  }, []);

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateProfile({ name: name.trim(), avatarColor });
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    setPasswordError(null);
    setPasswordOk(false);
    try {
      await post('/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordOk(true);
    } catch (err) {
      setPasswordError((err as Error).message);
    }
  };

  const saveSkill = async () => {
    if (!skillForm) return;
    setSkillError(null);
    try {
      if (skillForm.id) {
        await patch(`/skills/${skillForm.id}`, skillForm);
      } else {
        await post('/skills', skillForm);
      }
      const data = await get<{ custom: CustomSkill[] }>('/skills');
      setSkills(data.custom);
      setSkillForm(null);
      toast('Skill saved.', 'ok');
    } catch (err) {
      setSkillError((err as Error).message);
    }
  };

  const removeSkill = async (skill: CustomSkill) => {
    if (!window.confirm(`Delete skill "${skill.name}"?`)) return;
    try {
      await del(`/skills/${skill.id}`);
      setSkills((prev) => prev.filter((s) => s.id !== skill.id));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const deleteAccount = async () => {
    try {
      await del('/auth/account');
      await logout();
      await refreshProjects().catch(() => []);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const providerRows: { key: string; label: string; note: string; info?: { configured: boolean; model: string; provider?: string } }[] = [
    {
      key: 'chat',
      label: 'Language / chat',
      note: 'Powers RoForge AI, Luau code and UI trees.',
      info: providers ? { configured: providers.chat.configured, model: providers.chat.model } : undefined,
    },
    {
      key: 'image',
      label: 'Image generation',
      note: 'Hugging Face FLUX.1-schnell — thumbnails, icons, gamepasses and textures, resampled to the exact Roblox canvas.',
      info: providers
        ? { configured: providers.image.configured, model: providers.image.model, provider: providers.image.provider }
        : undefined,
    },
    {
      key: 'vision',
      label: 'Image understanding',
      note: 'Screenshot analysis for reference-driven work.',
      info: providers ? { configured: providers.chat.configured, model: providers.chat.visionModel } : undefined,
    },
    { key: 'video', label: 'Video understanding', note: 'Frame analysis for uploaded clips (uses the vision model).' },
    { key: 'model3d', label: '3D generation', note: 'Mesh backends; RoForge builds parametric Roblox meshes locally when none is set.' },
  ];

  return (
    <div className="stack">
      <SectionHead title="Settings" sub="Your account, workspace appearance and the providers powering RoForge." />

      <Card>
        <h3>Profile</h3>
        <div className="settings-grid">
          <Field label="Display name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Email">
            <input className="input" value={user?.email || ''} disabled />
          </Field>
          <Field label="Avatar colour">
            <div className="row" style={{ gap: 8 }}>
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`swatch ${avatarColor === color ? 'active' : ''}`}
                  style={{ background: color }}
                  onClick={() => setAvatarColor(color)}
                  aria-label={`Avatar colour ${color}`}
                />
              ))}
            </div>
          </Field>
        </div>
        <Button variant="primary" onClick={saveProfile} loading={savingProfile}>
          Save profile
        </Button>
      </Card>

      <Card>
        <h3>Appearance &amp; workspace</h3>
        <div className="stack" style={{ gap: 14 }}>
          <Toggle
            label="Light appearance"
            hint="RoForge is designed dark-first; light mode keeps the same blue accents on pale surfaces."
            checked={user?.preferences?.theme === 'light'}
            onChange={(next) => void updatePreferences({ theme: next ? 'light' : 'dark' })}
          />
          <Toggle
            label="Open properties panel by default"
            hint="The right-hand panel for asset info, generation settings and history."
            checked={user?.preferences?.propertiesOpen ?? true}
            onChange={(next) => void updatePreferences({ propertiesOpen: next })}
          />
          <Toggle
            label="Reduce motion"
            hint="Disables glows, pulses and transitions for a calmer interface."
            checked={user?.preferences?.reduceMotion ?? false}
            onChange={(next) => void updatePreferences({ reduceMotion: next })}
          />
        </div>
      </Card>

      <Card>
        <h3>AI providers</h3>
        <p className="small muted">
          Keys live only on the server. Set them in your hosting environment and RoForge routes each task to the right
          provider — the frontend never sees a key.
        </p>
        {providers ? (
          <div className="provider-table">
            {providerRows.map((row) => {
              const info = row.info;
              return (
                <div key={row.key} className="provider-row">
                  <div className="stack" style={{ gap: 2 }}>
                    <strong className="small">{row.label}</strong>
                    <span className="tiny muted">{row.note}</span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    {info?.provider && <span className="pill tiny">{info.provider}</span>}
                    {info?.model && <span className="tiny mono muted">{info.model}</span>}
                    {info ? (
                      <span className={`pill tiny ${info.configured ? 'ok' : 'warn'}`}>
                        {info.configured ? 'Configured' : 'Not configured'}
                      </span>
                    ) : (
                      <span className="pill tiny">Optional</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Spinner label="Reading provider status…" />
        )}
        <p className="tiny muted">
          Environment names: {providers?.requiredEnvironment?.join(', ') || 'OPENAI_API_KEY'} — image generation runs on
          keyless Pollinations.ai by default, so Roblox icons render without an image key or credits. Set
          IMAGE_PROVIDER=huggingface (IMAGE_API_KEY / HUGGINGFACE_API_KEY / HF_TOKEN) or IMAGE_PROVIDER=openai to use a
          keyed image endpoint instead.
        </p>
      </Card>

      <Card>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3>Custom skills</h3>
          <Button size="sm" variant="ghost" icon="plus" onClick={() => setSkillForm({ id: '', name: '', group: 'Custom', instructions: '', keywords: [], brief: '' })}>
            New skill
          </Button>
        </div>
        <p className="small muted">Skills are injected into RoForge AI when your message matches their keywords or you select them in chat.</p>
        {skills.length === 0 ? (
          <EmptyState icon="sparkles" title="No custom skills yet" body="Teach RoForge your studio conventions, naming rules or combat formulas." />
        ) : (
          <div className="stack" style={{ gap: 8 }}>
            {skills.map((skill) => (
              <div key={skill.id} className="skill-row">
                <div className="stack" style={{ gap: 2 }}>
                  <strong className="small">{skill.name}</strong>
                  <span className="tiny muted">{skill.keywords.join(', ') || 'No keywords'}</span>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => setSkillForm(skill)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" icon="trash" onClick={() => removeSkill(skill)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h3>Password</h3>
        <div className="settings-grid">
          <Field label="Current password">
            <input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
        </div>
        {passwordError && <ErrorNote>{passwordError}</ErrorNote>}
        {passwordOk && <OkNote>Password updated.</OkNote>}
        <Button variant="primary" onClick={changePassword} disabled={!currentPassword || newPassword.length < 8}>
          Update password
        </Button>
      </Card>

      <Card>
        <h3>Danger zone</h3>
        <p className="small muted">Deleting your account removes your projects, conversations, assets and uploaded files.</p>
        <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>
          Delete account
        </Button>
      </Card>

      {skillForm && (
        <Modal title={skillForm.id ? 'Edit skill' : 'New skill'} onClose={() => setSkillForm(null)}>
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Name">
              <input className="input" value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} autoFocus />
            </Field>
            <Field label="Group">
              <input className="input" value={skillForm.group} onChange={(e) => setSkillForm({ ...skillForm, group: e.target.value })} />
            </Field>
            <Field label="Trigger keywords" hint="Comma separated. RoForge selects the skill when these appear in your request.">
              <input
                className="input"
                value={skillForm.keywords.join(', ')}
                onChange={(e) => setSkillForm({ ...skillForm, keywords: e.target.value.split(',').map((k) => k.trim()).filter(Boolean) })}
              />
            </Field>
            <Field label="Instructions">
              <textarea className="input" rows={8} value={skillForm.instructions} onChange={(e) => setSkillForm({ ...skillForm, instructions: e.target.value })} />
            </Field>
            {skillError && <ErrorNote>{skillError}</ErrorNote>}
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="ghost" onClick={() => setSkillForm(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={saveSkill}>
                Save skill
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {confirmDelete && (
        <Modal title="Delete account?" onClose={() => setConfirmDelete(false)}>
          <div className="stack" style={{ gap: 12 }}>
            <ErrorNote>This permanently deletes your RoForge account and all of its data. It cannot be undone.</ErrorNote>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Keep my account
              </Button>
              <Button variant="danger" onClick={deleteAccount}>
                Delete permanently
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
