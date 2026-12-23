import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function ResetPasswordPage() {
  const { updatePassword, isAuthenticated, isSupabaseConfigured, loading } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (password.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await updatePassword(password);
      if (error) {
        setErrorMsg(error.message || 'Unable to update password.');
      } else {
        setSuccessMsg('Password updated successfully. Redirecting to Command Center...');
        setTimeout(() => navigate('/command-center', { replace: true }), 1200);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="gpi-auth-card-head">
        <span className="eyebrow">CREDENTIAL RECOVERY</span>
        <h2>Set New Password</h2>
        <p>Enter a new password for your Ghost Population Intelligence account.</p>
      </div>

      {!isSupabaseConfigured && (
        <div className="gpi-auth-alert is-warn">
          <AlertCircle size={16} />
          <div>
            <strong>Supabase Auth Not Configured</strong>
            <p>
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code>frontend/.env</code>.
            </p>
          </div>
        </div>
      )}

      {isSupabaseConfigured && !loading && !isAuthenticated && !successMsg && (
        <div className="gpi-auth-alert is-warn">
          <AlertCircle size={16} />
          <div>
            <strong>Recovery Session Required</strong>
            <p>
              Open this page from the Supabase password-reset link sent to your email, or{' '}
              <Link to="/forgot-password" className="gpi-auth-link-strong">
                request a new reset link
              </Link>
              .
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

      {successMsg ? (
        <div className="gpi-auth-alert is-success" role="status">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="gpi-auth-form" noValidate>
          <div className="gpi-auth-field">
            <label htmlFor="new-password">New Password</label>
            <div className="gpi-auth-input-wrap">
              <Lock size={15} className="gpi-auth-input-icon" />
              <input
                id="new-password"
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
          </div>

          <div className="gpi-auth-field">
            <label htmlFor="confirm-new-password">Confirm New Password</label>
            <div className="gpi-auth-input-wrap">
              <Lock size={15} className="gpi-auth-input-icon" />
              <input
                id="confirm-new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="gpi-auth-submit-btn"
            disabled={submitting || !isAuthenticated}
          >
            <KeyRound size={16} />
            <span>{submitting ? 'Updating Password...' : 'Update Password'}</span>
          </button>
        </form>
      )}

      <div className="gpi-auth-footer-link">
        <Link to="/login" className="gpi-auth-link-strong">
          Back to Login
        </Link>
      </div>
    </AuthLayout>
  );
}
