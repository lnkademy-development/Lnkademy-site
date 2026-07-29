import Link from "next/link";
import { ChevronDown } from "lucide-react";

export const metadata = {
  title: "Frequently Asked Questions | LNKADEMY",
  description: "Find answers to common questions about LNKADEMY courses, enrollment, certificates, and more.",
};

const faqs = [
  {
    q: "How do I enroll in a course?",
    a: "Create a free account, browse our course catalog, and click \"Enroll Now\" on any course. Free courses are immediately available; paid courses require wallet top-up or promo codes.",
  },
  {
    q: "What payment methods do you accept?",
    a: "LNKADEMY uses a wallet-based system. You can top up your wallet using bank transfers, InstaPay, or other Egyptian payment methods. Funds are added to your wallet and used for course enrollments.",
  },
  {
    q: "Do I get a certificate?",
    a: "Yes! Every course includes a certificate of completion. Once you finish all lessons and pass any required assessments, you can download your certificate from your dashboard.",
  },
  {
    q: "Can I get a refund?",
    a: "We offer a 30-day money-back guarantee. If you're not satisfied with a course, contact our support team within 30 days of enrollment for a full refund.",
  },
  {
    q: "How do I become an instructor?",
    a: "Apply through our instructor application page. Our team reviews your application, including your expertise and experience. Once approved, you can create and publish courses.",
  },
  {
    q: "Can I teach in Arabic?",
    a: "Yes! LNKADEMY supports both English and Arabic courses. You can choose your course language during creation.",
  },
  {
    q: "How are instructors paid?",
    a: "Instructors earn commission on course sales. Payouts are processed monthly for earnings above the minimum threshold. You can track your earnings in the instructor dashboard.",
  },
  {
    q: "What is the volunteer program?",
    a: "Our volunteer program lets community members contribute to platform growth. Volunteers can join committees, moderate content, and earn points toward rewards.",
  },
];

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">Frequently Asked Questions</h1>
          <p className="text-white/80 text-lg">
            Everything you need to know about LNKADEMY
          </p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <details key={i} className="group bg-surface border border-border rounded-xl overflow-hidden">
              <summary className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-surface-muted transition-colors">
                <span className="font-medium text-text">{faq.q}</span>
                <ChevronDown className="w-5 h-5 text-text-muted group-open:rotate-180 transition-transform shrink-0" />
              </summary>
              <div className="px-6 pb-4 border-t border-border pt-3">
                <p className="text-text-muted leading-relaxed">{faq.a}</p>
              </div>
            </details>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-text-muted">
            Still have questions?{" "}
            <Link href="/contact" className="text-primary hover:text-primary/80 font-medium">
              Contact our support team
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
