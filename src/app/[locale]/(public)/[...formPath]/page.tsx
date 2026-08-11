import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getPublishedFormByPath } from "@/actions/dynamic-forms";
import { DynamicFormRenderer } from "@/components/forms/dynamic-form-renderer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; formPath: string[] }>;
}): Promise<Metadata> {
  const { formPath } = await params;
  const form = await getPublishedFormByPath(formPath.join("/"));
  if (!form) return { title: "Not Found" };
  return {
    title: `${form.title} | LNKADEMY`,
    description: form.description || undefined,
    openGraph: { title: form.title, description: form.description || undefined },
    twitter: { card: "summary", title: form.title, description: form.description || undefined },
  };
}

export default async function DynamicFormPage({
  params,
}: {
  params: Promise<{ locale: string; formPath: string[] }>;
}) {
  const { formPath } = await params;
  const form = await getPublishedFormByPath(formPath.join("/"));
  if (!form) notFound();

  const t = await getTranslations("forms");

  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-14">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-3xl font-bold mb-3">{form.title}</h1>
          {form.description && (
            <p className="text-white/80 text-base max-w-2xl mx-auto">{form.description}</p>
          )}
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        {form.fields.length === 0 ? (
          <p className="text-center text-text-muted">{t("noFields")}</p>
        ) : (
          <DynamicFormRenderer path={formPath.join("/")} fields={form.fields} />
        )}
      </section>
    </div>
  );
}
