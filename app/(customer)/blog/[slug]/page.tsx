export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BLOG_POSTS } from "@/lib/blog-posts";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) return { title: "Article not found" };
  return {
    title: post.title,
    description: post.excerpt,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) notFound();

  return (
    <article className="mx-auto w-full max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-stone transition-colors hover:text-ink"
        >
          &larr; Back to Blog
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-semibold text-stone">
          <span className="rounded-full bg-[#46D60C]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink">
            {post.category}
          </span>
          <span className="price-mono">{post.publishedAt}</span>
          <span>&middot;</span>
          <span className="price-mono">{post.readTime}</span>
        </div>

        <h1 className="font-display mt-4 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-stone">{post.excerpt}</p>

        <div className="mt-8 space-y-5 border-t border-fog pt-8 text-base leading-relaxed text-ink">
          {post.body.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        <div className="home-glass-card mt-10 flex flex-col justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-lg font-semibold text-ink">
              Ready to plan your trip?
            </p>
            <p className="text-sm text-stone">
              Compare vehicles across Auckland and Hamilton with instant availability.
            </p>
          </div>
          <Link
            href="/search"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#46D60C] px-5 text-xs font-extrabold text-[#0F1217] transition-colors hover:bg-[#5ae820]"
          >
            Search cars &rarr;
          </Link>
        </div>
      </div>
    </article>
  );
}
