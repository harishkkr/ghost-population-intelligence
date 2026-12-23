import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, KeyRound, Lock } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function ResetPasswordPage() {
  const { updatePassword } = useAuth();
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

    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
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
        setErrorMsg(error.message || 'Unable to update demo password.');
      } else {
        setSuccessMsg('Demo password validated (not stored). Redirecting to Login...');
        setTimeout(() => navigate('/login', { replace: true }), 1000);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="gpi-auth-card-head">
        <span className="eyebrow">DEMO CREDENTIAL RECOVERY</span>
        <h2>Set New Password</h2>
        <p>Demo mode validates your new password format without storing credentials.</p>
      </div>

      <div className="gpi-auth-alert is-success" style={{ marginBottom: '1rem' }}>
        <Info size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <span>Public Demo Mode: Passwords are never persisted.</span>
      </div>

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
                placeholder="Minimum 6 characters"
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

          <button type="submit" className="gpi-auth-submit-btn" disabled={submitting}>
            <KeyRound size={16} />
            <span>{submitting ? 'Validating...' : 'Update Demo Password'}</span>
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
