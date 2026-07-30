import { getHomepageData } from "@/actions/homepage";
import { HomepageClient } from "@/components/homepage/homepage-client";

export default async function HomePage() {
  const data = await getHomepageData();

  return (
    <div className="min-h-screen">
      <HomepageClient sections={data.sections} data={data} />
    </div>
  );
}
