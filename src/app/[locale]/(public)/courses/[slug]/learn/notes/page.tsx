import { notFound } from "next/navigation";
import { loadLearnCourse } from "@/lib/learn-course";
import { getCourseNotes } from "@/actions/notes";
import { CourseNotes } from "@/components/learning/course-notes";

interface NotesPageProps {
  params: Promise<{ slug: string }>;
}

export default async function NotesPage({ params }: NotesPageProps) {
  const { slug } = await params;

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  const notes = await getCourseNotes(data.courseId);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6">
        <CourseNotes courseId={data.courseId} initialNotes={notes} />
      </div>
    </div>
  );
}
