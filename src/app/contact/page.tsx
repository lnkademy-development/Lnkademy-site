import { Mail, MessageSquare, HelpCircle } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Contact Us | LNKADEMY",
  description: "Get in touch with the LNKADEMY team. We're here to help with any questions or concerns.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">Contact Us</h1>
          <p className="text-white/80 text-lg">
            We&apos;d love to hear from you
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-surface border border-border rounded-xl p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Mail className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-semibold text-text mb-2">Email</h3>
            <p className="text-sm text-text-muted">
              support@lnkademy.com
            </p>
          </div>

          <div className="bg-surface border border-border rounded-xl p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-semibold text-text mb-2">Social</h3>
            <p className="text-sm text-text-muted">
              Follow us on Twitter, LinkedIn, and Facebook
            </p>
          </div>

          <div className="bg-surface border border-border rounded-xl p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <HelpCircle className="w-6 h-6 text-primary" />
            </div>
            <h3 className="font-semibold text-text mb-2">FAQ</h3>
            <p className="text-sm text-text-muted">
              Check our{" "}
              <Link href="/faq" className="text-primary hover:text-primary/80">
                FAQ page
              </Link>{" "}
              for quick answers
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
