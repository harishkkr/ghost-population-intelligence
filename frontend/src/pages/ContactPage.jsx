import React, { useState } from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { API_ORIGIN } from '../api/client';

const INITIAL_FORM = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export default function ContactPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const next = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = 'Please enter your name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!form.subject.trim() || form.subject.trim().length < 3) {
      next.subject = 'Please enter a subject (at least 3 characters).';
    }
    if (!form.message.trim() || form.message.trim().length < 10) {
      next.message = 'Please enter a message (at least 10 characters).';
    }
    return next;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length === 0) {
      setSubmitted(true);
    }
  };

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <main className="gpi-page-container ui-interactive">
      <div className="chapter-index">Platform · Contact</div>
      <h1 className="display-headline" style={{ maxWidth: '20ch', marginBottom: '0.85rem' }}>
        Collaborate on <em>field verification</em>.
      </h1>
      <p className="story-copy" style={{ marginBottom: '2rem' }}>
        Use this interface to prepare an inquiry regarding CAL/BLIND site allocation, survey
        calibration, or ecological audit planning.
      </p>

      <div className="two-col" style={{ alignItems: 'start' }}>
        <Card eyebrow="Inquiry Form" title="Prepare a Message">
          {submitted ? (
            <div className="gpi-form-success" role="status">
              <CheckCircle2 size={20} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
              <div>
                <strong>Validated Locally (Front-End Preview)</strong>
                <p className="gpi-prose" style={{ marginTop: '0.35rem' }}>
                  Your message passed client-side validation. Because no backend contact-submission
                  endpoint is configured in this local FastAPI server, no data was transmitted over
                  a network.
                </p>
                <div style={{ marginTop: '0.9rem' }}>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setForm(INITIAL_FORM);
                      setSubmitted(false);
                    }}
                  >
                    Prepare Another Message
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="gpi-form">
              <div className="gpi-field">
                <label htmlFor="contact-name">Name</label>
                <input
                  id="contact-name"
                  type="text"
                  value={form.name}
                  onChange={handleChange('name')}
                  placeholder="Dr. A. Researcher"
                />
                {errors.name && <span className="gpi-field-error">{errors.name}</span>}
              </div>

              <div className="gpi-field">
                <label htmlFor="contact-email">Email</label>
                <input
                  id="contact-email"
                  type="email"
                  value={form.email}
                  onChange={handleChange('email')}
                  placeholder="researcher@example.org"
                />
                {errors.email && <span className="gpi-field-error">{errors.email}</span>}
              </div>

              <div className="gpi-field">
                <label htmlFor="contact-subject">Subject</label>
                <input
                  id="contact-subject"
                  type="text"
                  value={form.subject}
                  onChange={handleChange('subject')}
                  placeholder="CAL/BLIND allocation or field audit"
                />
                {errors.subject && <span className="gpi-field-error">{errors.subject}</span>}
              </div>

              <div className="gpi-field">
                <label htmlFor="contact-message">Message</label>
                <textarea
                  id="contact-message"
                  rows={5}
                  value={form.message}
                  onChange={handleChange('message')}
                  placeholder="Describe your ecological monitoring inquiry..."
                />
                {errors.message && <span className="gpi-field-error">{errors.message}</span>}
              </div>

              <Button type="submit" variant="primary">
                Validate & Prepare Inquiry
              </Button>
            </form>
          )}
        </Card>

        <Card eyebrow="Deployment Notice" title="Local Platform Status">
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
            <Info size={18} style={{ color: 'var(--accent-cyan)', marginTop: '0.2rem', flexShrink: 0 }} />
            <div className="gpi-prose">
              <p>
                This application is running at <code>{window.location.origin}</code>{' '}
                connected to the FastAPI scientific backend (
                <code>{API_ORIGIN || window.location.origin}</code>).
              </p>
              <p style={{ marginTop: '0.75rem' }}>
                This contact form is a <strong>client-side validation preview only</strong>: no
                external email relay or <code>POST /api/contact</code> endpoint is configured in this
                repository, so inquiries are not transmitted or stored on a server.
              </p>
              <p style={{ marginTop: '0.75rem' }}>
                All verified ecological endpoints (<code>/api/health</code>, <code>/api/overview</code>,{' '}
                <code>/api/coefficients</code>, <code>/api/sites</code>, <code>/api/ranking</code>,{' '}
                <code>/api/trajectories</code>) are documented at{' '}
                <a
                  href={`${API_ORIGIN || ''}/docs`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent-emerald)', textDecoration: 'underline' }}
                >
                  {API_ORIGIN ? `${API_ORIGIN}/docs` : '/docs'}
                </a>
                .
              </p>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
