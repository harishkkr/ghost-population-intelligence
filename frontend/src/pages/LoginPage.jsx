import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, Lock, LogIn, Mail } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { signIn, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/command-center';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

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
        setErrorMsg(error.message || 'Demo login failed.');
      } else if (data?.session) {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="gpi-auth-card-head">
        <span className="eyebrow">DEMO OPERATOR ACCESS</span>
        <h2>Welcome Back</h2>
        <p>Start a temporary demonstration session for Wildlife Command Center &amp; Live Surveillance.</p>
      </div>

      <div className="gpi-auth-alert is-success" style={{ marginBottom: '1rem' }}>
        <Info size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <div>
          <strong>Public Demo Mode</strong>
          <p>
            Enter any valid email and non-empty password for temporary demonstration access.
            Passwords are never stored.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="gpi-auth-alert is-error" role="alert">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <span>{errorMsg}</span>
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
              placeholder="Enter any password"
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
            <span>Keep demo session in tab</span>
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
          <span>{submitting ? 'Entering Command Center...' : 'Login (Demo)'}</span>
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
