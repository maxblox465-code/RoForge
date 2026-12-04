import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, get, post, patch, del } from '../state/AppContext';
import { Button, Card, EmptyState, ErrorNote, Field, Modal, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import { timeAgo } from '../lib/media';
import type { Project } from '../lib/types';

const COVER_COLORS = ['#1d4ed8', '#0ea5e9', '#7c3aed', '#0891b2', '#2563eb', '#4338ca'];

export default function ProjectsPage() {
  const { projects, refreshProjects, setActiveProject, activeProjectId, toast } = useApp();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [cover, setCover] = useState(COVER_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<Record<string, number>>({});

  useEffect(() => {
    get<{ counts: Record<string, number> }>('/assets/counts')
      .then((data) => setStats(data.counts || {}))
      .catch(() => setStats({}));
  }, [projects.length]);

  const openCreate = () => {
    setName('');
    setDescription('');
    setCover(COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)]);
    setEditing(null);
    setCreating(true);
  };

  const openEdit = (project: Project) => {
    setName(project.name);
    setDescription(project.description || '');
    setCover(project.coverColor || COVER_COLORS[0]);
    setEditing(project);
    setCreating(true);
  };

  const submit = async () => {
    if (!name.trim()) {
      setError('Give the project a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await patch(`/projects/${editing.id}`, { name: name.trim(), description, coverColor: cover });
        toast('Project updated.', 'ok');
      } else {
        const data = await post<{ project: Project }>('/projects', { name: name.trim(), description, coverColor: cover });
        setActiveProject(data.project.id);
        toast('Project created.', 'ok');
      }
      setCreating(false);
      await refreshProjects();
    } catch (err) {
      setError((err as Error).message || 'Could not save the project.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (project: Project) => {
    if (!window.confirm(`Delete "${project.name}"? Its chats and assets are removed too.`)) return;
    try {
      await del(`/projects/${project.id}`);
      await refreshProjects();
      toast('Project deleted.', 'ok');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const open = (project: Project) => {
    setActiveProject(project.id);
    navigate('/');
  };

  return (
    <div className="stack">
      <SectionHead
        title="Projects"
        sub="Each project keeps its own chats, generated assets and AI context."
        action={
          <Button size="sm" variant="primary" icon="plus" onClick={openCreate}>
            New project
          </Button>
        }
      />

      {projects.length === 0 ? (
        <Card>
          <EmptyState icon="projects" title="No projects yet" body="Create a project to keep your Roblox work organised — chats, models, UIs and scripts all stay scoped to it." action={<Button variant="primary" icon="plus" onClick={openCreate}>Create project</Button>} />
        </Card>
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <Card key={project.id} className={`project-card ${activeProjectId === project.id ? 'active' : ''}`}>
              <div className="project-cover" style={{ background: `linear-gradient(135deg, ${project.coverColor || '#1d4ed8'}, #050b18)` }}>
                <span className="tiny mono">{project.name.slice(0, 2).toUpperCase()}</span>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h4 className="truncate">{project.name}</h4>
                  {activeProjectId === project.id && <span className="pill tiny">Active</span>}
                </div>
                <p className="small muted">{project.description || 'No description yet.'}</p>
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className="tiny muted">Updated {timeAgo(project.updatedAt || project.createdAt)}</span>
                  <span className="tiny muted">{stats[project.id] ?? 0} assets</span>
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  <Button size="sm" variant="primary" icon="external" onClick={() => open(project)}>
                    Open
                  </Button>
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => openEdit(project)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" icon="trash" onClick={() => remove(project)}>
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {creating && (
        <Modal title={editing ? 'Edit project' : 'New project'} onClose={() => setCreating(false)}>
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Project name">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Zombie Survival Tycoon" autoFocus />
            </Field>
            <Field label="Description" hint="RoForge AI uses this as project context.">
              <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Wave-based zombie survival with pet companions and a rebirth shop." />
            </Field>
            <Field label="Cover colour">
              <div className="row" style={{ gap: 8 }}>
                {COVER_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`swatch ${cover === color ? 'active' : ''}`}
                    style={{ background: color }}
                    onClick={() => setCover(color)}
                    aria-label={`Cover colour ${color}`}
                  />
                ))}
              </div>
            </Field>
            {error && <ErrorNote>{error}</ErrorNote>}
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="ghost" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={submit} loading={busy}>
                {editing ? 'Save changes' : 'Create project'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
