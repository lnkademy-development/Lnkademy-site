import Link from "next/link";
import { ArrowRight, Star, BookOpen, Users } from "lucide-react";

interface InstructorData {
  id: string;
  name: string;
  avatarUrl: string | null;
  domains: string[];
  totalStudents: number;
  publishedCourses: number;
  averageRating: number;
}

export function InstructorsRail({
  title,
  instructors,
}: {
  title: string;
  instructors: InstructorData[];
}) {
  if (instructors.length === 0) return null;

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-text">{title}</h2>
          <Link
            href="/instructors"
            className="flex items-center gap-1 text-sm text-primary hover:text-primary/80 font-medium"
          >
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {instructors.map((inst) => (
            <Link
              key={inst.id}
              href={`/instructors/${inst.id}`}
              className="group bg-surface border border-border rounded-lg p-5 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden shrink-0">
                  {inst.avatarUrl ? (
                    <img
                      src={inst.avatarUrl}
                      alt={inst.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-bold text-primary">
                      {inst.name.charAt(0)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-text text-sm truncate group-hover:text-primary transition-colors">
                    {inst.name}
                  </h3>
                  {inst.domains.length > 0 && (
                    <p className="text-xs text-text-muted truncate">
                      {inst.domains.slice(0, 2).join(" · ")}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-text-muted pt-3 border-t border-border">
                <div className="flex items-center gap-1">
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                  <span className="font-medium text-text">
                    {inst.averageRating > 0
                      ? inst.averageRating.toFixed(1)
                      : "New"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <BookOpen className="w-3 h-3" />
                  {inst.publishedCourses} course
                  {inst.publishedCourses !== 1 ? "s" : ""}
                </div>
                <div className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {inst.totalStudents}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
