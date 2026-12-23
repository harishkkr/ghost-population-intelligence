import React, { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, Mail, User, UserPlus } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

function computePasswordStrength(pw) {
  if (!pw) return { score: 0, label: 'Enter password', color: 'rgba(155,175,163,0.4)' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', color: '#ff5b6e' };
  if (score === 2) return { score: 2, label: 'Fair', color: '#f59e0b' };
  if (score === 3) return { score: 3, label: 'Good', color: '#38bdf8' };
  return { score: 4, label: 'Strong', color: '#69D99A' };
}

export default function SignupPage() {
  const { signUp, resendConfirmation, isAuthenticated, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');

  const strength = useMemo(() => computePasswordStrength(password), [password]);

  if (isAuthenticated) {
    return <Navigate to="/command-center" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setResendStatus('');

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Terms of Use and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await signUp({
        fullName: fullName.trim(),
        email: cleanEmail,
        password,
      });
      if (error) {
        setErrorMsg(error.message || 'Unable to create account.');
      } else if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMsg(
          'An account with this email already exists. Please log in with your existing password or use "Forgot password?" on the Login page.'
        );
      } else if (data?.session) {
        navigate('/command-center', { replace: true });
      } else {
        setPendingVerificationEmail(cleanEmail);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingVerificationEmail) return;
    setResending(true);
    setResendStatus('');
    setErrorMsg('');
    try {
      const { error } = await resendConfirmation(pendingVerificationEmail);
      if (error) {
        setErrorMsg(error.message || 'Unable to resend confirmation email.');
      } else {
        setResendStatus(`Confirmation email re-sent to ${pendingVerificationEmail}.`);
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
        <span className="eyebrow">OPERATOR REGISTRATION</span>
        <h2>{pendingVerificationEmail ? 'Verify Your Email' : 'Create Account'}</h2>
        <p>
          {pendingVerificationEmail
            ? 'Confirm your email address to activate your wildlife surveillance account.'
            : 'Register for ecological monitoring and field audit access.'}
        </p>
      </div>

      {!isSupabaseConfigured && (
        <div className="gpi-auth-alert is-warn">
          <AlertCircle size={16} />
          <div>
            <strong>Supabase Auth Not Configured</strong>
            <p>
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code>frontend/.env</code> to enable real account registration.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="gpi-auth-alert is-error" role="alert">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {pendingVerificationEmail ? (
        <div className="gpi-auth-alert is-success" role="status" style={{ flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <div>
              <strong>Verification Email Sent</strong>
              <p>
                We sent a confirmation link to <strong>{pendingVerificationEmail}</strong>. Open
                the link in your inbox to verify your account and enter the Command Center.
              </p>
            </div>
          </div>

          {resendStatus && (
            <div style={{ fontSize: '0.78rem', color: '#69D99A', marginTop: '0.35rem' }}>
              {resendStatus}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.5rem', width: '100%' }}>
            <button
              type="button"
              className="gpi-btn gpi-btn-secondary"
              onClick={handleResend}
              disabled={resending}
              style={{ flex: 1 }}
            >
              {resending ? 'Resending...' : 'Resend Confirmation'}
            </button>
            <Link
              to="/login"
              className="gpi-btn gpi-btn-primary"
              style={{ flex: 1, textDecoration: 'none' }}
            >
              Proceed to Login &rarr;
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="gpi-auth-form" noValidate>
          <div className="gpi-auth-field">
            <label htmlFor="signup-name">Full Name</label>
            <div className="gpi-auth-input-wrap">
              <User size={15} className="gpi-auth-input-icon" />
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. Ananya Rao"
                required
              />
            </div>
          </div>

          <div className="gpi-auth-field">
            <label htmlFor="signup-email">Email Address</label>
            <div className="gpi-auth-input-wrap">
              <Mail size={15} className="gpi-auth-input-icon" />
              <input
                id="signup-email"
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
            <label htmlFor="signup-password">Password</label>
            <div className="gpi-auth-input-wrap">
              <Lock size={15} className="gpi-auth-input-icon" />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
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
            {password && (
              <div className="gpi-pw-strength">
                <div className="gpi-pw-bars">
                  {[1, 2, 3, 4].map((lvl) => (
                    <span
                      key={lvl}
                      className="gpi-pw-bar"
                      style={{
                        background:
                          strength.score >= lvl ? strength.color : 'rgba(255,255,255,0.08)',
                      }}
                    />
                  ))}
                </div>
                <span style={{ color: strength.color }}>{strength.label}</span>
              </div>
            )}
          </div>

          <div className="gpi-auth-field">
            <label htmlFor="signup-confirm">Confirm Password</label>
            <div className="gpi-auth-input-wrap">
              <Lock size={15} className="gpi-auth-input-icon" />
              <input
                id="signup-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                required
              />
              <button
                type="button"
                className="gpi-auth-eye-btn"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <label className="gpi-auth-checkbox">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="gpi-auth-link">
                Terms of Use
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="gpi-auth-link">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          <button type="submit" className="gpi-auth-submit-btn" disabled={submitting}>
            <UserPlus size={16} />
            <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>
      )}

      <div className="gpi-auth-footer-link">
        <span>Already have an account?</span>{' '}
        <Link to="/login" className="gpi-auth-link-strong">
          Login
        </Link>
      </div>
    </AuthLayout>
  );
}
