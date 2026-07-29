export const metadata = {
  title: "Privacy Policy | LNKADEMY",
  description: "LNKADEMY Privacy Policy — how we collect, use, and protect your personal information.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">Privacy Policy</h1>
          <p className="text-white/80 text-lg">Last updated: July 2026</p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="prose prose-gray max-w-none space-y-6 text-text">
          <h2 className="text-xl font-bold">1. Information We Collect</h2>
          <p className="text-text-muted leading-relaxed">
            We collect information you provide when creating an account (name, email, username), profile information (bio, avatar, social links), course enrollment and progress data, and communication with our support team.
          </p>

          <h2 className="text-xl font-bold">2. How We Use Your Information</h2>
          <p className="text-text-muted leading-relaxed">
            We use your information to provide and improve our services, process enrollments, issue certificates, communicate platform updates, and ensure platform security.
          </p>

          <h2 className="text-xl font-bold">3. Data Sharing</h2>
          <p className="text-text-muted leading-relaxed">
            We do not sell your personal data. We may share information with service providers who assist in platform operations, and as required by law.
          </p>

          <h2 className="text-xl font-bold">4. Data Security</h2>
          <p className="text-text-muted leading-relaxed">
            We implement industry-standard security measures to protect your data, including encryption at rest and in transit, and regular security audits.
          </p>

          <h2 className="text-xl font-bold">5. Your Rights</h2>
          <p className="text-text-muted leading-relaxed">
            You can access, update, or delete your account information at any time through your account settings. Contact us for data deletion requests.
          </p>

          <h2 className="text-xl font-bold">6. Cookies</h2>
          <p className="text-text-muted leading-relaxed">
            We use essential cookies for authentication and platform functionality. Analytics cookies help us improve the platform experience.
          </p>

          <h2 className="text-xl font-bold">7. Contact</h2>
          <p className="text-text-muted leading-relaxed">
            For privacy-related inquiries, contact us at privacy@lnkademy.com.
          </p>
        </div>
      </section>
    </div>
  );
}
