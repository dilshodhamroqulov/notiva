import React from 'react';
import { PixelCard } from '../components/PixelCard';
import { PublicLayout } from '../components/PublicLayout';

const EFFECTIVE_DATE = 'December 27, 2026';

export const PrivacyPage: React.FC = () => (
  <PublicLayout>
    <main className="container" style={{ maxWidth: 860, paddingBottom: 24 }}>
      <PixelCard>
        <article className="legal-article">
          <span className="badge badge-osmon" style={{ marginBottom: 12 }}>Legal · Privacy</span>
          <h1 className="font-pixel" style={{ fontSize: 32, marginBottom: 6 }}>Privacy Policy</h1>
          <p style={{ fontSize: 12.5, color: 'var(--text-dim)' }}>Effective date: {EFFECTIVE_DATE}</p>

          <h2>1. Information We Collect</h2>
          <p>
            When you create a Notiva account via Email &amp; Password or Google OAuth 2.0, we collect your name, email address, optional profile picture, and the productivity data you choose to save (habits, completion checkmarks, schedule items, and daily reflection notes).
          </p>

          <h2>2. How We Use Your Data</h2>
          <ul>
            <li>Authenticate your account securely across web and native devices.</li>
            <li>Sync your habits, daily schedules, and monthly peak-day analytics in real time.</li>
            <li>Protect our infrastructure against abuse, spam, and unauthorized access.</li>
          </ul>
          <p>
            We never sell, rent, or share your personal data with third-party advertisers or data brokers.
          </p>

          <h2>3. Security &amp; Storage</h2>
          <p>
            Passwords are hashed using salted memory-hard <code>scrypt</code> cryptography. Active sessions are stored in Redis using SHA-256 hashed tokens and delivered exclusively via <code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> cookies. All traffic is encrypted over TLS/HTTPS.
          </p>

          <h2>4. Data Export &amp; Deletion</h2>
          <p>
            You can export a complete JSON backup of your workspace at any time from Dashboard → Settings. To permanently delete your account and all associated records from PostgreSQL, contact us at <strong>support@notiva.trqsh.uz</strong>.
          </p>
        </article>
      </PixelCard>
    </main>
  </PublicLayout>
);

export const TermsPage: React.FC = () => (
  <PublicLayout>
    <main className="container" style={{ maxWidth: 860, paddingBottom: 24 }}>
      <PixelCard>
        <article className="legal-article">
          <span className="badge badge-malina" style={{ marginBottom: 12 }}>Legal · Terms</span>
          <h1 className="font-pixel" style={{ fontSize: 32, marginBottom: 6 }}>Terms of Service</h1>
          <p style={{ fontSize: 12.5, color: 'var(--text-dim)' }}>Effective date: {EFFECTIVE_DATE}</p>

          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing or using Notiva (notiva.trqsh.uz), you agree to be bound by these Terms of Service and our Privacy Policy.
          </p>

          <h2>2. Accounts &amp; Responsibilities</h2>
          <ul>
            <li>You are responsible for maintaining the confidentiality of your login credentials.</li>
            <li>You must provide accurate account information and must not impersonate others.</li>
            <li>You retain full ownership of all habits, schedules, and notes you create in Notiva.</li>
          </ul>

          <h2>3. Acceptable Use</h2>
          <p>
            You agree not to attempt unauthorized access to other users&apos; accounts, bypass rate limits, disrupt service availability, or use automated scraping against our APIs.
          </p>

          <h2>4. Service Availability &amp; Liability</h2>
          <p>
            Notiva is provided on an &ldquo;as-is&rdquo; and &ldquo;as-available&rdquo; basis. While we engineer our platform for high availability and automatic backups, we recommend exporting periodic JSON backups of critical personal notes.
          </p>

          <h2>5. Contact</h2>
          <p>
            Questions regarding these Terms may be directed to <strong>support@notiva.trqsh.uz</strong>.
          </p>
        </article>
      </PixelCard>
    </main>
  </PublicLayout>
);

export const CookiesPage: React.FC = () => (
  <PublicLayout>
    <main className="container" style={{ maxWidth: 860, paddingBottom: 24 }}>
      <PixelCard>
        <article className="legal-article">
          <span className="badge badge-laym" style={{ marginBottom: 12 }}>Legal · Cookies</span>
          <h1 className="font-pixel" style={{ fontSize: 32, marginBottom: 6 }}>Cookie &amp; Security Policy</h1>
          <p style={{ fontSize: 12.5, color: 'var(--text-dim)' }}>Effective date: {EFFECTIVE_DATE}</p>

          <h2>1. Strictly Necessary Cookies</h2>
          <ul>
            <li><strong><code>notiva_sid</code>:</strong> HttpOnly, Secure session cookie used exclusively to keep you signed in across page reloads (30-day TTL).</li>
            <li><strong><code>notiva_oauth_state</code>:</strong> Short-lived (10-minute) CSRF protection cookie used only during Google OAuth 2.0 sign-in.</li>
          </ul>

          <h2>2. Local Storage Preferences</h2>
          <p>
            We store your selected interface theme (Dark/Light) and language (UZ/RU/EN) locally in your browser&apos;s <code>localStorage</code> so the app renders instantaneously without flicker.
          </p>

          <h2>3. Zero Advertising Trackers</h2>
          <p>
            Notiva does not use third-party advertising pixels, behavioral tracking cookies, or cross-site tracking scripts.
          </p>
        </article>
      </PixelCard>
    </main>
  </PublicLayout>
);
