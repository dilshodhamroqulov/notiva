import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { useNotivaStore } from '../store/useNotivaStore';
import { PixelCard } from '../components/PixelCard';

export const SignupPage: React.FC = () => {
  const { lang, registerWithEmail } = useNotivaStore();
  const t = TRANSLATIONS[lang];
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedLegal, setAcceptedLegal] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedLegal) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }
    setLoading(true);
    try {
      await registerWithEmail(name, email, password);
      navigate('/app', { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card-wrap">
        <div style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/" className="btn btn-sm btn-ghost">
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <Link to="/" className="brand-btn">
            <span className="brand-mark">N</span>
            <span className="brand-name">Notiva</span>
          </Link>
        </div>

        <PixelCard>
          <h1 className="font-pixel" style={{ fontSize: 26, marginBottom: 6 }}>
            Create your account
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginBottom: 20 }}>
            Start tracking habits, daily schedules, and peak-day analytics.
          </p>

          {error && <div className="auth-error">{error}</div>}

          <a href="/api/auth/google" className="btn btn-malina btn-full">
            {t.ctaGoogle}
          </a>

          <div className="auth-divider">or sign up with email</div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="signup-name">Full name</label>
              <div style={{ position: 'relative' }}>
                <User
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
                />
                <input
                  id="signup-name"
                  type="text"
                  className="input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="signup-email">Email</label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
                />
                <input
                  id="signup-email"
                  type="email"
                  className="input"
                  style={{ paddingLeft: 36 }}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="signup-password">Password (min 8 characters)</label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
                />
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  style={{ paddingLeft: 36, paddingRight: 38 }}
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-dim)',
                  }}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="signup-confirm">Confirm password</label>
              <input
                id="signup-confirm"
                type={showPassword ? 'text' : 'password'}
                className="input"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 16, fontSize: 12.5, color: 'var(--text-muted)' }}>
              <input
                type="checkbox"
                checked={acceptedLegal}
                onChange={(e) => setAcceptedLegal(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <span>
                I agree to the{' '}
                <Link to="/terms" style={{ color: 'var(--osmon)', fontWeight: 700 }}>Terms of Service</Link>
                {' '}and{' '}
                <Link to="/privacy" style={{ color: 'var(--osmon)', fontWeight: 700 }}>Privacy Policy</Link>.
              </span>
            </label>

            <button type="submit" className="btn btn-laym btn-full" disabled={loading}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p style={{ marginTop: 18, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--osmon)', fontWeight: 700 }}>
              Sign in
            </Link>
          </p>
        </PixelCard>
      </div>
    </div>
  );
};
