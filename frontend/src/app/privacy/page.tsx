import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — Semestra',
  description: 'Privacy Policy for Semestra — Academic Material Sharing Platform',
};

export default function PrivacyPolicyPage() {
  const EFFECTIVE_DATE = 'February 23, 2026';
  const CONTACT_EMAIL = 'semestra.edu@gmail.com';

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-surface-900 dark:text-surface-50 mb-2">Privacy Policy</h1>
      <p className="text-sm text-surface-500 dark:text-surface-400 mb-10">
        Effective date: {EFFECTIVE_DATE}
      </p>

      <div className="prose prose-sm sm:prose dark:prose-invert max-w-none space-y-8">

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">1. Introduction</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            Welcome to <strong>Semestra</strong>, an academic material sharing platform operated by <a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="font-bold hover:underline">Velox Studio</a>
            (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;). We are committed to protecting your personal information and your right to
            privacy. This Privacy Policy explains what information we collect, how we use it, and what rights you have
            in relation to it. By using Semestra, you agree to the terms described in this policy.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">2. Information We Collect</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed mb-3">
            We collect information you provide directly to us and information generated automatically when you use the platform.
          </p>
          <ul className="list-disc list-inside space-y-2 text-surface-600 dark:text-surface-400">
            <li><strong>Account information</strong> — name, email address, university, and role when you register or sign in via Google OAuth.</li>
            <li><strong>Profile data</strong> — display name, avatar URL, university affiliation, and contribution score.</li>
            <li><strong>Uploaded content</strong> — files, titles, descriptions, and metadata you submit (lecture notes, question papers, etc.).</li>
            <li><strong>Usage data</strong> — pages visited, materials downloaded, upvotes cast, and search queries.</li>
            <li><strong>Device &amp; technical data</strong> — browser type, IP address, operating system, and access times collected automatically via server logs.</li>
            <li><strong>Cookies &amp; local storage</strong> — authentication tokens and user preferences (such as dark mode or sidebar state) stored locally in your browser.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">3. How We Use Your Information</h2>
          <ul className="list-disc list-inside space-y-2 text-surface-600 dark:text-surface-400">
            <li>To provide, maintain, and improve the Semestra platform and its features.</li>
            <li>To authenticate your identity and manage your account securely via Firebase Auth.</li>
            <li>To associate uploaded materials with your university and academic profile.</li>
            <li>To calculate your contribution score and display it on leaderboards.</li>
            <li>To send transactional emails (e.g., email verification, password reset) — we do not send marketing emails.</li>
            <li>To detect and prevent fraudulent, abusive, or unauthorized activity.</li>
            <li>To analyse aggregate usage trends to improve the platform experience.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">4. How We Share Your Information</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed mb-3">
            We do <strong>not</strong> sell your personal data. We may share information only in the following limited circumstances:
          </p>
          <ul className="list-disc list-inside space-y-2 text-surface-600 dark:text-surface-400">
            <li><strong>Within the platform</strong> — your display name, university, and contribution score are visible to other users. Uploaded materials are visible to members of your university group (or publicly, depending on your university&apos;s visibility setting).</li>
            <li><strong>Service providers</strong> — we use Firebase (authentication), PostgreSQL (database), and Cloudflare R2 / similar object storage (file storage). These providers process data on our behalf under confidentiality agreements.</li>
            <li><strong>Legal obligations</strong> — if required by law, court order, or governmental authority, we may disclose information to comply with legal requirements.</li>
            <li><strong>Business transfers</strong> — in the event of a merger, acquisition, or sale of assets, user data may be transferred as part of that transaction, with prior notice to users.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">5. Data Retention</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            We retain your personal data for as long as your account is active or as needed to provide you with the services.
            Uploaded materials that are soft-deleted remain in the database for a recovery period before permanent deletion.
            If you request account deletion, we will delete or anonymise your personal data within 30 days, except where
            we are required to retain it by law.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">6. Cookies &amp; Local Storage</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            Semestra uses browser local storage and session cookies strictly for:
          </p>
          <ul className="list-disc list-inside space-y-2 text-surface-600 dark:text-surface-400 mt-2">
            <li>Storing your authentication session (Firebase token).</li>
            <li>Remembering your UI preferences (dark/light theme, sidebar state).</li>
          </ul>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed mt-3">
            We do not use third-party advertising cookies, tracking pixels, or analytics scripts. You can clear cookies
            at any time through your browser settings; this will log you out.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">7. Security</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            We implement industry-standard security measures including HTTPS encryption, secure authentication via Firebase,
            server-side rate limiting, CORS policies, and input validation. However, no method of transmission over the
            internet is 100% secure. We encourage you to use a strong, unique password and to log out from shared devices.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">8. Children&apos;s Privacy</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            Semestra is intended for university students and is not directed to children under the age of 13.
            We do not knowingly collect personal information from children under 13. If you believe a child has
            provided us with personal information, please contact us and we will promptly delete it.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">9. Your Rights</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed mb-3">
            Depending on your jurisdiction, you may have the following rights regarding your personal data:
          </p>
          <ul className="list-disc list-inside space-y-2 text-surface-600 dark:text-surface-400">
            <li><strong>Access</strong> — request a copy of the personal data we hold about you.</li>
            <li><strong>Correction</strong> — request that inaccurate or incomplete data be corrected.</li>
            <li><strong>Deletion</strong> — request deletion of your account and associated personal data.</li>
            <li><strong>Portability</strong> — request your data in a structured, machine-readable format.</li>
            <li><strong>Objection</strong> — object to processing of your data in certain circumstances.</li>
          </ul>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed mt-3">
            To exercise any of these rights, please contact us at{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-600 dark:text-brand-400 underline underline-offset-2">
              {CONTACT_EMAIL}
            </a>.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">10. Third-Party Links</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            Our platform may contain links to external websites (e.g., GitHub repositories). We are not responsible
            for the privacy practices of those sites and encourage you to review their privacy policies.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">11. Changes to This Policy</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            We may update this Privacy Policy from time to time. We will notify registered users of any material changes
            by updating the effective date at the top of this page and, where appropriate, by posting a notice within
            the platform. Your continued use of Semestra after changes become effective constitutes acceptance of the
            updated policy.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-surface-800 dark:text-surface-200 mb-3">12. Contact Us</h2>
          <p className="text-surface-600 dark:text-surface-400 leading-relaxed">
            If you have any questions, concerns, or requests regarding this Privacy Policy, please reach out to us:
          </p>
          <div className="mt-3 rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900/40 px-5 py-4 space-y-1 text-sm text-surface-700 dark:text-surface-300">
            <p><a href="https://veloxstudio.tech/" target="_blank" rel="noopener noreferrer" className="font-bold hover:underline">Velox Studio</a></p>
            <p>
              Email:{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-600 dark:text-brand-400 underline underline-offset-2">
                {CONTACT_EMAIL}
              </a>
            </p>
            <p>
              Instagram:{' '}
              <a
                href="https://www.instagram.com/velox_studio_26"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-600 dark:text-brand-400 underline underline-offset-2"
              >
                @velox_studio_26
              </a>
            </p>
          </div>
        </section>

      </div>

      <div className="mt-12 pt-6 border-t border-surface-200 dark:border-surface-800">
        <Link href="/" className="text-sm text-brand-600 dark:text-brand-400 hover:underline">
          ← Back to Semestra
        </Link>
      </div>
    </div>
  );
}
