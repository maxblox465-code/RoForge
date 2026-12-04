import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { Button, Field, ErrorNote } from '../components/ui';
import { Icon, Logo } from '../components/Icons';
import { ApiError } from '../lib/api';

export default function AuthPage() {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await register(name.trim(), email.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <Logo size={46} withWordmark />
        <h1>
          Your Roblox ideas,
          <br />
          forged into the game.
        </h1>
        <p>
          RoForge is one workspace for the whole build: a development partner that writes Luau, models weapons and pets,
          designs ScreenGuis, animates rigs, and can reach straight into Roblox Studio through MCP.
        </p>
        <ul className="auth-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {[
            'Conversational AI that reads screenshots, video frames and whole scripts',
            'Thumbnails, icons and gamepass art composed per Roblox format — not resized',
            '3D models with real OBJ, GLB and Luau exports you can drop into Studio',
            'UI Designer that previews the ScreenGui and ships the Luau builder',
            'R6/R15 animation studio with a real keyframe timeline',
          ].map((line) => (
            <li key={line}>
              <Icon name="check" size={16} /> {line}
            </li>
          ))}
        </ul>
        <p className="small muted">
          Studio connection requires the RoForge Bridge companion running on your computer. The setup wizard walks you
          through it after you sign in.
        </p>
      </section>

      <section className="auth-panel">
        <form className="auth-card" onSubmit={submit}>
          <div>
            <h2 style={{ fontSize: 22, marginBottom: 6 }}>{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2>
            <p className="small muted">
              {mode === 'login'
                ? 'Sign in to reach your projects, chats and generated assets.'
                : 'Your projects, conversations and assets stay separated per account.'}
            </p>
          </div>

          {mode === 'register' && (
            <Field label="Name">
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Studio name"
                autoComplete="name"
                required
                minLength={2}
              />
            </Field>
          )}

          <Field label="Email">
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@studio.com"
              autoComplete="email"
              required
            />
          </Field>

          <Field label="Password" hint={mode === 'register' ? 'At least 8 characters.' : undefined}>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={8}
            />
          </Field>

          {error && <ErrorNote>{error}</ErrorNote>}

          <Button type="submit" variant="primary" block loading={busy}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </Button>

          <p className="small muted center">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
              }}
            >
              {mode === 'login' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
