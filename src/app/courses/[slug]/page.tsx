import { notFound } from "next/navigation";
import Link from "next/link";
import { Star, Users, Clock, BarChart3, Globe, PlayCircle, ChevronDown, ChevronRight, Lock, CheckCircle } from "lucide-react";
import type { Metadata } from "next";
import { getCourseBySlug, getReviewStats } from "@/actions/course";
import { formatPrice } from "@/lib/format";
import { EnrollButtonClient } from "@/components/courses/enroll-button-client";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface CourseDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(props: CourseDetailPageProps): Promise<Metadata> {
  const { slug } = await props.params;
  const course = await getCourseBySlug(slug);

  if (!course || course.status !== "PUBLISHED") {
    return { title: "Course Not Found" };
  }

  const priceNum = course.price != null ? Number(course.price) : 0;
  const priceStr = priceNum === 0 ? "Free" : formatPrice(priceNum);

  return {
    title: `${course.title} | LNKADEMY`,
    description: course.description?.slice(0, 160) ?? `Learn ${course.title} on LNKADEMY. ${course.level} level, ${course.language === "EN" ? "English" : "Arabic"}.`,
    openGraph: {
      title: course.title,
      description: course.description?.slice(0, 200) ?? `Learn ${course.title} on LNKADEMY`,
      type: "website",
      url: `${BASE_URL}/courses/${course.slug}`,
      images: course.thumbnailUrl ? [{ url: course.thumbnailUrl, width: 1200, height: 630 }] : [],
      siteName: "LNKADEMY",
    },
    twitter: {
      card: "summary_large_image",
      title: course.title,
      description: course.description?.slice(0, 200) ?? `Learn ${course.title} on LNKADEMY`,
      images: course.thumbnailUrl ? [course.thumbnailUrl] : [],
    },
    alternates: {
      canonical: `${BASE_URL}/courses/${course.slug}`,
    },
  };
}

function StarRating({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const sizeClass = size === "lg" ? "w-5 h-5" : "w-4 h-4";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${sizeClass} ${
            star <= Math.round(rating) ? "fill-secondary text-secondary" : "text-border"
          }`}
        />
      ))}
    </div>
  );
}

function ReviewBar({ count, total }: { count: number; total: number }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
        <div className="h-full bg-secondary rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-text-muted w-8 text-right">{count}</span>
    </div>
  );
}

export default async function CourseDetailPage(props: CourseDetailPageProps) {
  const { slug } = await props.params;
  const course = await getCourseBySlug(slug);

  if (!course || course.status !== "PUBLISHED") {
    notFound();
  }

  const reviewStats = await getReviewStats(course.id);
  const priceNum = course.price != null ? Number(course.price) : 0;

  const totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const totalDurationMin = course.modules.reduce(
    (sum, m) => sum + m.lessons.reduce((ls, l) => ls + (l.videoDurationSec ?? 0), 0),
    0
  );
  const totalDurationHrs = Math.floor(totalDurationMin / 60);
  const totalDurationMins = totalDurationMin % 60;

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* JSON-LD Course Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Course",
            name: course.title,
            description: course.description,
            provider: {
              "@type": "Organization",
              name: "LNKADEMY",
              url: BASE_URL,
            },
            instructor: {
              "@type": "Person",
              name: course.instructor.name,
              url: `${BASE_URL}/instructors/${course.instructor.id}`,
            },
            category: course.category.name,
            courseLevel: course.level,
            inLanguage: course.language === "EN" ? "en" : "ar",
            numberOfLessons: totalLessons,
            duration: totalDurationMin > 0 ? `PT${totalDurationMin}M` : undefined,
            aggregateRating: reviewStats.total > 0 ? {
              "@type": "AggregateRating",
              ratingValue: course.averageRating,
              reviewCount: reviewStats.total,
              bestRating: 5,
              worstRating: 1,
            } : undefined,
            offers: {
              "@type": "Offer",
              price: priceNum,
              priceCurrency: "EGP",
              availability: "https://schema.org/InStock",
              url: `${BASE_URL}/courses/${course.slug}`,
            },
            image: course.thumbnailUrl || undefined,
            url: `${BASE_URL}/courses/${course.slug}`,
          }),
        }}
      />

      {/* Hero */}
      <div className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 mb-3 text-sm text-white/70">
              <Link href="/courses" className="hover:text-white transition-colors">Courses</Link>
              <ChevronRight className="w-4 h-4" />
              <span>{course.category.name}</span>
            </div>

            <h1 className="text-3xl md:text-4xl font-bold mb-4">{course.title}</h1>
            <p className="text-white/80 text-lg mb-6">{course.description}</p>

            <div className="flex flex-wrap items-center gap-4 text-sm">
              {course.averageRating > 0 && (
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-secondary text-secondary" />
                  <span className="font-semibold">{course.averageRating.toFixed(1)}</span>
                  <span className="text-white/60">({reviewStats.total} reviews)</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                <span>{course.enrolledCount.toLocaleString()} students</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Globe className="w-4 h-4" />
                <span>{course.language === "EN" ? "English" : "Arabic"}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4" />
                <span>{course.level}</span>
              </div>
            </div>

            <div className="mt-4 text-sm text-white/60">
              Last updated {course.publishedAt ? new Date(course.publishedAt).toLocaleDateString("en-US", { year: "numeric", month: "long" }) : "recently"}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Preview video */}
            {course.previewVideoUrl && (
              <section className="bg-surface rounded-xl border border-border overflow-hidden">
                <div className="aspect-video bg-neutral-900 flex items-center justify-center">
                  <PlayCircle className="w-16 h-16 text-white/50" />
                </div>
              </section>
            )}

            {/* Course stats */}
            <section className="bg-surface rounded-xl border border-border p-6">
              <h2 className="text-xl font-bold text-text mb-4">This course includes</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-primary" />
                  <div>
                    <div className="font-medium text-text">
                      {totalDurationHrs > 0 ? `${totalDurationHrs}h ` : ""}
                      {totalDurationMins}m
                    </div>
                    <div className="text-xs text-text-muted">total video</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <PlayCircle className="w-5 h-5 text-primary" />
                  <div>
                    <div className="font-medium text-text">{totalLessons}</div>
                    <div className="text-xs text-text-muted">lessons</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  <div>
                    <div className="font-medium text-text">{course.level}</div>
                    <div className="text-xs text-text-muted">level</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-primary" />
                  <div>
                    <div className="font-medium text-text">{course.language === "EN" ? "English" : "Arabic"}</div>
                    <div className="text-xs text-text-muted">language</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Syllabus */}
            <section className="bg-surface rounded-xl border border-border p-6">
              <h2 className="text-xl font-bold text-text mb-4">Course Syllabus</h2>
              <div className="space-y-3">
                {course.modules.map((mod, i) => (
                  <details key={mod.id} className="group border border-border rounded-lg">
                    <summary className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-surface-muted transition-colors">
                      <div className="flex items-center gap-3">
                        <ChevronDown className="w-4 h-4 text-text-muted group-open:rotate-180 transition-transform" />
                        <span className="font-medium text-text">
                          Module {i + 1}: {mod.title}
                        </span>
                      </div>
                      <span className="text-xs text-text-muted">
                        {mod.lessons.length} lesson{mod.lessons.length !== 1 ? "s" : ""}
                      </span>
                    </summary>
                    <div className="border-t border-border">
                      {mod.lessons.map((lesson) => (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between px-4 py-2.5 border-b border-border last:border-b-0"
                        >
                          <div className="flex items-center gap-3">
                            {lesson.isPreview ? (
                              <CheckCircle className="w-4 h-4 text-success" />
                            ) : (
                              <Lock className="w-4 h-4 text-text-muted" />
                            )}
                            <span className="text-sm text-text">{lesson.title}</span>
                            {lesson.isPreview && (
                              <span className="text-xs bg-success/15 text-success px-1.5 py-0.5 rounded">
                                Preview
                              </span>
                            )}
                          </div>
                          {lesson.videoDurationSec && (
                            <span className="text-xs text-text-muted">
                              {Math.floor(lesson.videoDurationSec / 60)}:{(lesson.videoDurationSec % 60).toString().padStart(2, "0")}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </section>

            {/* Instructor */}
            <section className="bg-surface rounded-xl border border-border p-6">
              <h2 className="text-xl font-bold text-text mb-4">Instructor</h2>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-white text-xl font-bold">
                  {course.instructor.name.charAt(0)}
                </div>
                <div>
                  <div className="font-semibold text-text">{course.instructor.name}</div>
                  <div className="text-sm text-text-muted">@{course.instructor.username}</div>
                </div>
              </div>
            </section>

            {/* Reviews */}
            <section className="bg-surface rounded-xl border border-border p-6">
              <h2 className="text-xl font-bold text-text mb-6">
                Student Reviews
                {reviewStats.total > 0 && (
                  <span className="text-sm font-normal text-text-muted ml-2">
                    ({reviewStats.total} review{reviewStats.total !== 1 ? "s" : ""})
                  </span>
                )}
              </h2>

              {reviewStats.total > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
                  {/* Rating summary */}
                  <div className="text-center">
                    <div className="text-5xl font-bold text-text mb-2">
                      {course.averageRating.toFixed(1)}
                    </div>
                    <StarRating rating={course.averageRating} size="lg" />
                    <p className="text-sm text-text-muted mt-2">{reviewStats.total} ratings</p>
                  </div>

                  {/* Rating distribution */}
                  <div className="space-y-2">
                    {reviewStats.distribution.map((d) => (
                      <div key={d.rating} className="flex items-center gap-3">
                        <span className="text-xs text-text-muted w-8">{d.rating} ★</span>
                        <ReviewBar count={d.count} total={reviewStats.total} />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-text-muted text-center py-4">No reviews yet.</p>
              )}

              {/* Individual reviews */}
              {course.reviews.length > 0 && (
                <div className="mt-8 space-y-4">
                  {course.reviews.map((review) => (
                    <div key={review.id} className="border-t border-border pt-4">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-surface-muted flex items-center justify-center text-sm font-medium text-text">
                          {review.user.name?.charAt(0) ?? "U"}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-text">{review.user.name}</div>
                          <StarRating rating={review.rating} />
                        </div>
                      </div>
                      {review.comment && (
                        <p className="text-sm text-text-muted ml-11">{review.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-surface rounded-xl border border-border p-6 shadow-sm">
              {/* Price */}
              <div className="mb-6">
                {priceNum === 0 ? (
                  <div className="text-3xl font-bold text-success">Free</div>
                ) : (
                  <div className="text-3xl font-bold text-text">{formatPrice(priceNum)}</div>
                )}
              </div>

              {/* Enroll button */}
              <EnrollButtonClient courseId={course.id} price={priceNum} />

              <p className="text-xs text-text-muted text-center mt-4">
                30-Day Money-Back Guarantee
              </p>

              {/* Course includes */}
              <div className="mt-6 pt-6 border-t border-border space-y-3">
                <h3 className="font-semibold text-text text-sm">This course includes:</h3>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Clock className="w-4 h-4" />
                  {totalDurationHrs > 0 ? `${totalDurationHrs}h ` : ""}
                  {totalDurationMins}m of video content
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <PlayCircle className="w-4 h-4" />
                  {totalLessons} lessons
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <BarChart3 className="w-4 h-4" />
                  {course.level} level
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Globe className="w-4 h-4" />
                  {course.language === "EN" ? "English" : "Arabic"}
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <CheckCircle className="w-4 h-4" />
                  Certificate of completion
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
