export const dynamic = "force-dynamic";
import Link from "next/link";
import { BLOG_POSTS } from "@/lib/blog-posts";

export const metadata = {
  title: "Blog",
  description:
    "Practical guides for driving and renting cars across Auckland, Hamilton, and the North Island with Rentzi.",
};

export default function BlogIndexPage() {
  return (
    <div className="mx-auto w-full max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div className="mb-10 flex flex-col justify-between gap-4 border-b border-fog pb-8 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow mb-2">RENTZI JOURNAL</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            North Island driving notes &amp; guides.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-stone sm:text-base">
            Local tips for Auckland and Hamilton trips, one-way routes, and transparent car rental in New Zealand.
          </p>
        </div>
        <Link
          href="/search"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#46D60C] px-5 text-xs font-extrabold text-[#0F1217] transition-colors hover:bg-[#5ae820]"
        >
          Search available cars &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {BLOG_POSTS.map((post) => (
          <article
            key={post.slug}
            className="home-glass-card flex flex-col justify-between rounded-3xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
          >
            <div>
              <div className="mb-4 flex items-center justify-between gap-2 text-xs font-semibold text-stone">
                <span className="rounded-full bg-[#46D60C]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink">
                  {post.category}
                </span>
                <span className="price-mono">{post.readTime}</span>
              </div>
              <h2 className="font-display text-xl font-semibold leading-snug text-ink">
                <Link href={`/blog/${post.slug}`} className="hover:underline">
                  {post.title}
                </Link>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone">
                {post.excerpt}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-fog pt-4 text-xs">
              <span className="price-mono font-medium text-stone">{post.publishedAt}</span>
              <Link
                href={`/blog/${post.slug}`}
                className="font-bold text-ink underline-offset-4 hover:underline"
              >
                Read article &rarr;
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
