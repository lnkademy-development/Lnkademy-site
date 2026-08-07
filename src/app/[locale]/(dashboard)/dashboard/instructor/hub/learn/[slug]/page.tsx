import { HubPlayer } from "@/components/learning/hub-player";

interface LearnPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

export default async function HubLearnPage(props: LearnPageProps) {
  const { slug } = await props.params;
  const { lesson } = await props.searchParams;

  return <HubPlayer programSlug={slug} initialLessonId={lesson} />;
}
