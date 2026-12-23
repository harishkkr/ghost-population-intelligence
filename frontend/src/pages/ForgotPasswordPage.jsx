import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function ForgotPasswordPage() {
  const { resetPassword, isSupabaseConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sentMsg, setSentMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSentMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await resetPassword(cleanEmail);
      if (error) {
        setErrorMsg(error.message || 'Unable to send reset link.');
      } else {
        setSentMsg(`Password reset instructions sent to ${cleanEmail}.`);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to send reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="gpi-auth-card-head">
        <span className="eyebrow">CREDENTIAL RECOVERY</span>
        <h2>Reset Password</h2>
        <p>Receive a secure Supabase password recovery link by email.</p>
      </div>

      {!isSupabaseConfigured && (
        <div className="gpi-auth-alert is-warn">
          <AlertCircle size={16} />
          <div>
            <strong>Supabase Auth Not Configured</strong>
            <p>
              Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code>frontend/.env</code> to enable password recovery.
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

      {sentMsg ? (
        <div className="gpi-auth-alert is-success" role="status">
          <CheckCircle2 size={18} />
          <div>
            <strong>Recovery Email Sent</strong>
            <p>{sentMsg}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="gpi-auth-form" noValidate>
          <div className="gpi-auth-field">
            <label htmlFor="reset-email">Email Address</label>
            <div className="gpi-auth-input-wrap">
              <Mail size={15} className="gpi-auth-input-icon" />
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ranger@reserve.org"
                required
              />
            </div>
          </div>

          <button type="submit" className="gpi-auth-submit-btn" disabled={submitting}>
            <KeyRound size={16} />
            <span>{submitting ? 'Sending Link...' : 'Send Reset Link'}</span>
          </button>
        </form>
      )}

      <div className="gpi-auth-footer-link">
        <span>Remembered your password?</span>{' '}
        <Link to="/login" className="gpi-auth-link-strong">
          Back to Login
        </Link>
      </div>
    </AuthLayout>
  );
}
