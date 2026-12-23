import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { signIn, resendConfirmation, isAuthenticated, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/command-center';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState('');
  const [resendMsg, setResendMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [errorHint, setErrorHint] = useState('');

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorHint('');
    setUnconfirmedEmail('');
    setResendMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await signIn({ email: cleanEmail, password, rememberMe });
      if (error) {
        const msg = error.message || 'Authentication failed.';
        const lower = msg.toLowerCase();
        if (error.code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
          setErrorMsg('Email not confirmed. Please verify your email address before logging in.');
          setUnconfirmedEmail(cleanEmail);
        } else if (error.code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
          setErrorMsg(msg);
          setErrorHint(
            'Verify your email and password, use "Forgot password?" to reset it, or confirm your inbox verification link if you just signed up.'
          );
        } else {
          setErrorMsg(msg);
        }
      } else if (data?.session) {
        navigate(redirectTarget, { replace: true });
      } else {
        setErrorMsg('No active session was returned by Supabase.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to complete sign-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!unconfirmedEmail) return;
    setResending(true);
    setResendMsg('');
    try {
      const { error } = await resendConfirmation(unconfirmedEmail);
      if (error) {
        setErrorMsg(error.message || 'Unable to resend confirmation email.');
      } else {
        setResendMsg(`Confirmation link re-sent to ${unconfirmedEmail}.`);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to resend confirmation email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout>
      <div className="gpi-auth-card-head">
        <span className="eyebrow">OPERATOR AUTHENTICATION</span>
        <h2>Welcome Back</h2>
        <p>Sign in to access Wildlife Command Center &amp; Live Surveillance.</p>
      </div>

      {!isSupabaseConfigured && (
        <div className="gpi-auth-alert is-warn">
          <AlertCircle size={16} />
          <div>
            <strong>Supabase Auth Not Configured</strong>
            <p>
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code>frontend/.env</code> (see <code>frontend/.env.example</code>) to enable real
              login.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="gpi-auth-alert is-error" role="alert" style={{ flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <div>
              <span>{errorMsg}</span>
              {errorHint && <p style={{ fontSize: '0.76rem', opacity: 0.9 }}>{errorHint}</p>}
            </div>
          </div>
          {unconfirmedEmail && (
            <button
              type="button"
              className="gpi-btn gpi-btn-secondary"
              onClick={handleResend}
              disabled={resending}
              style={{ marginTop: '0.4rem', width: '100%' }}
            >
              {resending ? 'Resending...' : 'Resend Confirmation Email'}
            </button>
          )}
          {resendMsg && (
            <div style={{ fontSize: '0.76rem', color: '#69D99A', marginTop: '0.25rem' }}>
              {resendMsg}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="gpi-auth-form" noValidate>
        <div className="gpi-auth-field">
          <label htmlFor="login-email">Email Address</label>
          <div className="gpi-auth-input-wrap">
            <Mail size={15} className="gpi-auth-input-icon" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ranger@reserve.org"
              required
            />
          </div>
        </div>

        <div className="gpi-auth-field">
          <label htmlFor="login-password">Password</label>
          <div className="gpi-auth-input-wrap">
            <Lock size={15} className="gpi-auth-input-icon" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              className="gpi-auth-eye-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <div className="gpi-auth-options-row">
          <label className="gpi-auth-checkbox">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <span>Remember me</span>
          </label>

          <Link to="/forgot-password" className="gpi-auth-link">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          className="gpi-auth-submit-btn"
          disabled={submitting}
        >
          <LogIn size={16} />
          <span>{submitting ? 'Authenticating...' : 'Login'}</span>
        </button>
      </form>

      <div className="gpi-auth-footer-link">
        <span>Don&apos;t have an account?</span>{' '}
        <Link to="/signup" className="gpi-auth-link-strong">
          Sign Up
        </Link>
      </div>
    </AuthLayout>
  );
}
