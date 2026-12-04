import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, get } from '../state/AppContext';
import { Button, Card, EmptyState, ErrorNote, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';

interface TemplateSummary {
  id: string;
  name: string;
  category: string;
  group?: string;
  description: string;
  tags: string[];
  tool: string;
  preview?: { kind: string; value: string } | null;
}

const TOOL_ROUTES: Record<string, string> = {
  image: '/thumbnails',
  thumbnail: '/thumbnails',
  icon: '/icons',
  gamepass: '/gamepasses',
  texture: '/textures',
  model: '/models',
  weapon: '/weapons',
  map: '/maps',
  character: '/characters',
  pet: '/pets',
  ui: '/ui-designer',
  script: '/script-studio',
  animation: '/animations',
  game: '/chat',
};

export default function TemplatesPage() {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<TemplateSummary[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    get<{ templates: TemplateSummary[]; categories: { id: string; label: string }[] | string[] }>('/templates')
      .then((data) => {
        setTemplates(data.templates);
        setCategories(
          (data.categories || []).map((c) => (typeof c === 'string' ? c : c.id)).filter(Boolean),
        );
      })
      .catch((err) => {
        setError(err.message || 'Could not load templates.');
        setTemplates([]);
      });
  }, []);

  const filtered = useMemo(() => {
    const list = templates || [];
    const needle = query.trim().toLowerCase();
    return list.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false;
      if (!needle) return true;
      return (
        tpl.name.toLowerCase().includes(needle) ||
        tpl.description.toLowerCase().includes(needle) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(needle))
      );
    });
  }, [templates, category, query]);

  const useTemplate = (tpl: TemplateSummary) => {
    const route = TOOL_ROUTES[tpl.tool] || TOOL_ROUTES[tpl.category] || '/chat';
    navigate(`${route}?template=${encodeURIComponent(tpl.id)}`);
    toast(`Template "${tpl.name}" loaded into the workspace.`, 'ok');
  };

  return (
    <div className="stack">
      <SectionHead
        title="Templates"
        sub="Production-ready starting points for every generator. Load one and customise it with AI."
      />

      <Card>
        <div className="stack" style={{ gap: 12 }}>
          <div className="input-with-icon">
            <Icon name="search" size={14} />
            <input className="input" placeholder="Search templates" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            <button type="button" className={`chip ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>
              All
            </button>
            {categories.map((cat) => (
              <button key={cat} type="button" className={`chip ${category === cat ? 'active' : ''}`} onClick={() => setCategory(cat)}>
                {cat}
              </button>
            ))}
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          {templates === null ? (
            <Spinner label="Loading templates…" />
          ) : filtered.length === 0 ? (
            <EmptyState icon="template" title="No matching templates" body="Try a different category or search term." />
          ) : (
            <div className="template-grid">
              {filtered.map((tpl) => (
                <div key={tpl.id} className="template-card">
                  <div className="template-head">
                    <Icon
                      name={
                        tpl.category.includes('thumb')
                          ? 'image'
                          : tpl.category.includes('icon')
                            ? 'iconSquare'
                            : tpl.category.includes('pass')
                              ? 'gamepass'
                              : tpl.category === 'model' || tpl.category === 'weapon' || tpl.category === 'pet'
                                ? 'cube'
                                : tpl.category === 'ui'
                                  ? 'ui'
                                  : tpl.category === 'animation'
                                    ? 'animation'
                                    : tpl.category === 'script'
                                      ? 'code'
                                      : 'sparkles'
                      }
                      size={18}
                    />
                    <span className="tiny muted">{tpl.category}</span>
                  </div>
                  <h4>{tpl.name}</h4>
                  <p className="small muted">{tpl.description}</p>
                  <div className="row wrap" style={{ gap: 4 }}>
                    {tpl.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="pill tiny">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 'auto' }}>
                    <Button size="sm" variant="primary" icon="bolt" onClick={() => useTemplate(tpl)}>
                      Use template
                    </Button>
                    <Button size="sm" variant="ghost" icon="wand" onClick={() => navigate(`/chat?template=${encodeURIComponent(tpl.id)}`)}>
                      Customise with AI
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
