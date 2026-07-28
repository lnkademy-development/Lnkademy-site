import {
  Award,
  Users,
  Brain,
  Wallet,
  ShieldCheck,
} from "lucide-react";

const features = [
  {
    icon: Award,
    title: "Certificates of Completion",
    description:
      "Earn verified certificates after completing courses — shareable on LinkedIn and proof of your skills.",
  },
  {
    icon: Users,
    title: "Peer Review Assignments",
    description:
      "Learn by reviewing and being reviewed by fellow students — faster feedback, deeper understanding.",
  },
  {
    icon: Brain,
    title: "AI Learning Assistant",
    description:
      "Get instant help while studying with an AI assistant built into every course's learning player.",
  },
  {
    icon: Wallet,
    title: "Wallet & Instant Access",
    description:
      "Top up your wallet, enroll instantly — no waiting for bank transfers. Admin credits also available.",
  },
  {
    icon: ShieldCheck,
    title: "Quality You Can Trust",
    description:
      "Every instructor is verified. Courses are reviewed. Ratings and reviews are transparent and honest.",
  },
];

export function WhyLnkademySection({ title }: { title: string }) {
  return (
    <section className="py-14 bg-surface-muted">
      <div className="max-w-6xl mx-auto px-6">
        <h2 className="text-2xl font-bold text-text text-center mb-10">
          {title}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {features.map((f) => (
            <div
              key={f.title}
              className="bg-surface border border-border rounded-lg p-5 text-center hover:border-primary/40 transition-colors"
            >
              <div className="w-10 h-10 mx-auto mb-3 rounded-full bg-primary/10 flex items-center justify-center">
                <f.icon className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold text-text text-sm mb-1.5">
                {f.title}
              </h3>
              <p className="text-xs text-text-muted leading-relaxed">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
