import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, KeyRound, Mail } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [readyMsg, setReadyMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setReadyMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await resetPassword(cleanEmail);
      if (error) {
        setErrorMsg(error.message || 'Unable to process demo recovery.');
      } else {
        setReadyMsg(
          `Demo mode does not store passwords or send emails. You can sign in directly with ${cleanEmail} and any password, or preview the Reset Password page below.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="gpi-auth-card-head">
        <span className="eyebrow">DEMO CREDENTIAL RECOVERY</span>
        <h2>Reset Password</h2>
        <p>Demo access uses temporary browser sessions with no stored passwords.</p>
      </div>

      <div className="gpi-auth-alert is-success" style={{ marginBottom: '1rem' }}>
        <Info size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <span>
          Public Demo Mode: No email is sent and no password is stored on a server.
        </span>
      </div>

      {errorMsg && (
        <div className="gpi-auth-alert is-error" role="alert">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {readyMsg ? (
        <div className="gpi-auth-alert is-success" role="status" style={{ flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <p style={{ margin: 0 }}>{readyMsg}</p>
          </div>
          <Link to="/reset-password" className="gpi-auth-link-strong" style={{ marginTop: '0.45rem' }}>
            Open Demo Reset Page &rarr;
          </Link>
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
            <span>{submitting ? 'Checking...' : 'Continue (Demo)'}</span>
          </button>
        </form>
      )}

      <div className="gpi-auth-footer-link">
        <span>Ready to sign in?</span>{' '}
        <Link to="/login" className="gpi-auth-link-strong">
          Back to Login
        </Link>
      </div>
    </AuthLayout>
  );
}
