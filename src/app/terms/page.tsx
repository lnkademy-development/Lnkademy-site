export const metadata = {
  title: "Terms of Service | LNKADEMY",
  description: "LNKADEMY Terms of Service — please read these terms carefully before using our platform.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">Terms of Service</h1>
          <p className="text-white/80 text-lg">Last updated: July 2026</p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="prose prose-gray max-w-none space-y-6 text-text">
          <h2 className="text-xl font-bold">1. Acceptance of Terms</h2>
          <p className="text-text-muted leading-relaxed">
            By accessing or using LNKADEMY, you agree to be bound by these Terms of Service. If you do not agree, please do not use the platform.
          </p>

          <h2 className="text-xl font-bold">2. Accounts</h2>
          <p className="text-text-muted leading-relaxed">
            You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account. You must provide accurate information during registration.
          </p>

          <h2 className="text-xl font-bold">3. Course Enrollment</h2>
          <p className="text-text-muted leading-relaxed">
            Enrollment grants you access to course content for personal, non-commercial use. You may not redistribute, resell, or share course materials without written permission.
          </p>

          <h2 className="text-xl font-bold">4. Instructor Obligations</h2>
          <p className="text-text-muted leading-relaxed">
            Instructors retain ownership of their course content but grant LNKADEMY a license to host and distribute it. Courses must be original and comply with all applicable laws.
          </p>

          <h2 className="text-xl font-bold">5. Payments & Refunds</h2>
          <p className="text-text-muted leading-relaxed">
            All transactions are processed in EGP. We offer a 30-day refund policy for course purchases. LNKADEMY charges a platform fee on each sale.
          </p>

          <h2 className="text-xl font-bold">6. Prohibited Conduct</h2>
          <p className="text-text-muted leading-relaxed">
            You agree not to: violate laws, infringe on others&apos; rights, upload malicious content, attempt to access unauthorized systems, or engage in any activity that disrupts the platform.
          </p>

          <h2 className="text-xl font-bold">7. Limitation of Liability</h2>
          <p className="text-text-muted leading-relaxed">
            LNKADEMY is not liable for indirect, incidental, or consequential damages arising from your use of the platform.
          </p>

          <h2 className="text-xl font-bold">8. Changes</h2>
          <p className="text-text-muted leading-relaxed">
            We may update these terms at any time. Continued use after changes constitutes acceptance of the new terms.
          </p>

          <h2 className="text-xl font-bold">9. Contact</h2>
          <p className="text-text-muted leading-relaxed">
            For questions about these terms, contact us at support@lnkademy.com.
          </p>
        </div>
      </section>
    </div>
  );
}
