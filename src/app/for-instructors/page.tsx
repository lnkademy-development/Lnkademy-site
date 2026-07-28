import Link from "next/link";
import { GraduationCap, BookOpen, Users, DollarSign, BarChart3, CheckCircle } from "lucide-react";

export default function ForInstructorsPage() {
  return (
    <div className="min-h-screen">
      <section className="bg-gradient-to-br from-primary to-primary-dark text-white py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <GraduationCap className="w-16 h-16 mx-auto mb-6 opacity-90" />
          <h1 className="text-4xl font-bold mb-4">Teach on LNKADEMY</h1>
          <p className="text-lg opacity-90 mb-8 max-w-2xl mx-auto">
            Share your expertise with thousands of students across Egypt. Create courses, track
            analytics, and earn money — all on one platform.
          </p>
          <Link
            href="/apply/instructor"
            className="inline-block px-8 py-3 bg-white text-primary rounded-lg font-semibold hover:bg-white/90 transition-colors"
          >
            Apply as Instructor
          </Link>
        </div>
      </section>

      <section className="py-16 px-6">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-text text-center mb-12">
            Why Teach on LNKADEMY?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <FeatureCard
              icon={<BookOpen className="w-6 h-6" />}
              title="Course Builder"
              description="Full-featured course builder with modules, lessons, video support, assignments, and file attachments."
            />
            <FeatureCard
              icon={<BarChart3 className="w-6 h-6" />}
              title="Analytics Dashboard"
              description="Track enrollments, student progress, ratings, and revenue — all in real-time."
            />
            <FeatureCard
              icon={<DollarSign className="w-6 h-6" />}
              title="Earn Revenue"
              description="Keep 70% of every enrollment. Request payouts via bank transfer, Vodafone Cash, or InstaPay."
            />
            <FeatureCard
              icon={<Users className="w-6 h-6" />}
              title="Course Assistants"
              description="Appoint assistants to help manage your courses — they can moderate discussions and review submissions."
            />
            <FeatureCard
              icon={<CheckCircle className="w-6 h-6" />}
              title="Peer Review System"
              description="Built-in rubric-based peer review for student projects — fair, structured, and transparent."
            />
            <FeatureCard
              icon={<GraduationCap className="w-6 h-6" />}
              title="Discussion Forums"
              description="Per-course discussion channels with threaded messages, pinning, and moderation tools."
            />
          </div>
        </div>
      </section>

      <section className="bg-surface-alt py-16 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-text mb-4">Ready to Get Started?</h2>
          <p className="text-text-muted mb-8">
            Submit your application with your experience and domains of expertise. Our team will
            review it within 48 hours.
          </p>
          <Link
            href="/apply/instructor"
            className="inline-block px-8 py-3 bg-primary text-white rounded-lg font-semibold hover:bg-primary/90 transition-colors"
          >
            Apply Now
          </Link>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg p-6">
      <div className="text-primary mb-3">{icon}</div>
      <h3 className="font-semibold text-text mb-2">{title}</h3>
      <p className="text-sm text-text-muted">{description}</p>
    </div>
  );
}
