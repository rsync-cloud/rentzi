import { Skeleton } from "@/components/ui/skeleton";

export default function VehicleDetailLoading() {
  return (
    <div className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <Skeleton className="mb-6 h-3 w-40" />

      <div className="grid gap-10 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <Skeleton className="aspect-[16/10] w-full rounded-sm" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="aspect-[4/3] w-full rounded-sm" />
            <Skeleton className="aspect-[4/3] w-full rounded-sm" />
            <Skeleton className="aspect-[4/3] w-full rounded-sm" />
          </div>

          <div className="space-y-3 pt-6">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>

          <div className="space-y-3 pt-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-32 w-full rounded-sm" />
          </div>
        </div>

        <aside>
          <div className="sticky top-24 space-y-4 rounded-sm border border-fog bg-white p-6">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-4 w-40" />
            <div className="space-y-2 pt-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}