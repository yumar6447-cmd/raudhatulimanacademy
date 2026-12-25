import { PublicShell } from "@/components/PublicShell";
import { getPublishedMedia } from "@/lib/cms/queries";

export default async function GalleryPage() {
  const media = await getPublishedMedia();

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Media Gallery
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Photos and videos from school activities. In line with child
            protection and NDPA 2023, pupils&apos; photos are published only
            where parental consent is recorded.
          </p>
        </div>

        {media.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No consented media items published yet.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {media.map((item) => (
              <figure
                key={item.id}
                className="overflow-hidden rounded-2xl border border-brand-blue-100 bg-white shadow-sm"
              >
                {item.media_type === "photo" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.title}
                    className="h-52 w-full object-cover"
                  />
                ) : (
                  <video src={item.url} controls className="h-52 w-full bg-black" />
                )}
                <figcaption className="p-3 text-sm font-medium text-slate-800">
                  {item.title}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
