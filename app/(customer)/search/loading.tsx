import { Skeleton } from "@/components/ui/skeleton";
import { VehicleCardSkeleton } from "@/components/customer/vehicle-card-skeleton";

export default function SearchLoading() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <header className="mb-8 space-y-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-8 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </header>

      <div className="mb-8 rounded-sm border border-fog bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <VehicleCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}