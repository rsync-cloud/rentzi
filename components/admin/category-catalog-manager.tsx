"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createCategoryAction,
  updateCategorySpecsAction,
  reorderCategoriesAction,
  deleteCategoryAction,
} from "@/app/(admin)/admin/(shell)/categories/actions";
import { formatNZD } from "@/lib/format";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CategoryTagsCollapsible } from "@/components/admin/category-tags-collapsible";
import type { CategoryTagDTO } from "@/lib/category-tags";
import { CATEGORY_TAG_OPTIONS, normalizeCategoryTag, formatCategoryNameAllCaps, getCategoryTagBadge } from "@/lib/category-tags";

const MAX_IMAGES = 5;
const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
];

const ONE_WAY_TOOLTIP =
  "Allow customers to pick up at one branch and drop off at a different Rentzi branch (subject to one-way fee).";

export type LocationOption = { id: string; name: string };

export type CategoryRow = {
  tagIds?: string[];
  locationIds?: string[];
  branchNames?: string[];
  tags?: CategoryTagDTO[];
  id: string;
  name: string;
  slug: string;
  vehicleType: string;
  seats: number;
  transmission: string;
  fuelType: string;
  fuelAverage?: string | null;
  fiveStarSafety?: boolean;
  defaultDailyRate: number;
  oneWayEligible: boolean;
  active: boolean;
  sortOrder: number;
  tag: string;
  images: string[];
  coverImage: string | null;
  description: string | null;
  vehicleCount: number;
};

function slugify(val: string) {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function OneWayCheckbox({
  name,
  checked,
  defaultChecked,
  onChange,
}: {
  name?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <span
      title={ONE_WAY_TOOLTIP}
      className="group relative inline-flex items-center gap-1.5 text-xs text-ink"
    >
      <input
        type="checkbox"
        name={name}
        checked={checked}
        defaultChecked={defaultChecked}
        onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
        className="accent-rust"
      />
      <span>One-way eligible</span>
      <span
        aria-label={ONE_WAY_TOOLTIP}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-fog bg-bone text-[10px] font-bold text-stone"
      >
        ?
      </span>
      <span className="pointer-events-none absolute bottom-full left-0 z-30 mb-1.5 hidden w-60 rounded-xl border border-fog bg-ink px-3 py-2 text-[11px] leading-snug text-white shadow-lg group-hover:block">
        {ONE_WAY_TOOLTIP}
      </span>
    </span>
  );
}

function CategoryMediaEditor({
  images,
  coverImage,
  onChange,
  onError,
}: {
  images: string[];
  coverImage: string | null;
  onChange: (nextImages: string[], nextCover: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [uploading, setUploading] = useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      onError(`Maximum of ${MAX_IMAGES} images allowed per category.`);
      return;
    }

    if (files.length > remainingSlots) {
      onError(
        `You can upload up to ${MAX_IMAGES} images total (${remainingSlots} slot${remainingSlots === 1 ? "" : "s"} remaining).`,
      );
      return;
    }

    for (const file of files) {
      if (!ACCEPTED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
        onError(
          `Rejected "${file.name}": only image files (JPG, PNG, WebP, AVIF, GIF) are allowed. PDFs and other files are not permitted.`,
        );
        return;
      }
    }

    setUploading(true);
    onError(null);
    const uploadedUrls: string[] = [];

    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/categories/upload", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as { url?: unknown; error?: string };
        const uploadedUrl = typeof data.url === "string" ? data.url : typeof (data.url as { url?: unknown } | undefined)?.url === "string" ? (data.url as { url: string }).url : "";
        if (!res.ok || !uploadedUrl) {
          throw new Error(data.error || "Image upload failed.");
        }
        uploadedUrls.push(uploadedUrl);
      }

      const nextImages = [...images, ...uploadedUrls].slice(0, MAX_IMAGES);
      const nextCover =
        coverImage && nextImages.includes(coverImage)
          ? coverImage
          : (nextImages[0] ?? null);
      onChange(nextImages, nextCover);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(url: string) {
    const nextImages = images.filter((u) => u !== url);
    const nextCover = coverImage === url ? (nextImages[0] ?? null) : coverImage;
    onChange(nextImages, nextCover);
  }

  return (
    <div className="space-y-2.5 sm:col-span-2 lg:col-span-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
          Category images ({images.length}/{MAX_IMAGES} max · images only, no PDFs)
        </span>
        {images.length < MAX_IMAGES && (
          <label className="cursor-pointer rounded-full border border-fog bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust">
            {uploading ? "Uploading…" : "+ Upload image"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              disabled={uploading}
              onChange={handleFileSelect}
              className="sr-only"
            />
          </label>
        )}
      </div>

      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {images.map((url, idx) => {
            const isCover = (coverImage ?? images[0]) === url;
            return (
              <div
                key={`${url}-${idx}`}
                className={`overflow-hidden rounded-2xl border bg-white ${
                  isCover ? "border-rust ring-2 ring-rust/30" : "border-fog"
                }`}
              >
                <div className="relative aspect-[16/10] w-full bg-bone">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Category image ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {isCover && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-rust px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                      Cover
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 p-1.5">
                  {!isCover ? (
                    <button
                      type="button"
                      onClick={() => onChange(images, url)}
                      className="rounded-lg bg-bone px-2 py-1 text-[10px] font-semibold text-ink hover:bg-bush hover:text-white"
                    >
                      Set cover
                    </button>
                  ) : (
                    <span className="px-1.5 text-[10px] font-semibold text-rust">
                      Main cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(url)}
                    className="rounded-lg px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-fog bg-bone/50 px-4 py-3 text-xs text-stone">
          No images uploaded yet. Upload up to {MAX_IMAGES} image files (JPG, PNG, WebP, AVIF, GIF) and select one as cover.
        </p>
      )}
    </div>
  );
}

function EditCategoryRowForm({ cat, tags = [], locations = [], onCancel, onSaved, onError }: { cat: CategoryRow; tags?: CategoryTagDTO[]; locations?: LocationOption[]; onCancel: () => void; onSaved: () => void; onError: (msg: string | null) => void; }) {
  const [name, setName] = useState(cat.name);
  const [slug, setSlug] = useState(cat.slug);
  const [dailyRate, setDailyRate] = useState((cat.defaultDailyRate / 100).toFixed(2));
  const [vehicleType, setVehicleType] = useState(cat.vehicleType);
  const [seats, setSeats] = useState(String(cat.seats));
  const [transmission, setTransmission] = useState(cat.transmission);
  const [fuelType, setFuelType] = useState(cat.fuelType);
  const [fuelAverage, setFuelAverage] = useState(cat.fuelAverage ?? "");
  const [fiveStarSafety, setFiveStarSafety] = useState(Boolean(cat.fiveStarSafety));
  const [tag, setTag] = useState(normalizeCategoryTag(cat.tag));
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(cat.tagIds ?? []);
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>(cat.locationIds ?? []);
  const [oneWayEligible, setOneWayEligible] = useState(cat.oneWayEligible);
  const [active, setActive] = useState(cat.active);
  const [images, setImages] = useState<string[]>(cat.images ?? []);
  const [coverImage, setCoverImage] = useState<string | null>(
    cat.coverImage ?? cat.images?.[0] ?? null,
  );
  const [pending, startTransition] = useTransition();
  const initialTagIds = [...(cat.tagIds ?? [])].sort();
  const currentTagIds = [...selectedTagIds].sort();
  const tagsDirty =
    initialTagIds.length !== currentTagIds.length ||
    initialTagIds.some((id, i) => id !== currentTagIds[i]);
  const initialLocationIds = [...(cat.locationIds ?? [])].sort();
  const currentLocationIds = [...selectedLocationIds].sort();
  const locationsDirty =
    initialLocationIds.length !== currentLocationIds.length ||
    initialLocationIds.some((id, i) => id !== currentLocationIds[i]);

  const isDirty = useMemo(() => {
    const rateCents = Math.round(Number(dailyRate) * 100);
    const sameImages =
      images.length === (cat.images?.length ?? 0) &&
      images.every((u, i) => u === cat.images?.[i]);
    const sameCover = (coverImage ?? null) === (cat.coverImage ?? null);

    return (
      name.trim() !== cat.name ||
      slug.trim() !== cat.slug ||
      rateCents !== cat.defaultDailyRate ||
      vehicleType !== cat.vehicleType ||
      Number(seats) !== cat.seats ||
      transmission !== cat.transmission ||
      fuelType !== cat.fuelType ||
      fuelAverage.trim() !== (cat.fuelAverage ?? "") ||
      fiveStarSafety !== Boolean(cat.fiveStarSafety) ||
      tag !== normalizeCategoryTag(cat.tag) ||
      oneWayEligible !== cat.oneWayEligible ||
      active !== cat.active ||
      !sameImages ||
      !sameCover ||
      tagsDirty ||
      locationsDirty
    );
  }, [
    name,
    slug,
    dailyRate,
    vehicleType,
    seats,
    transmission,
    fuelType,
    fuelAverage,
    fiveStarSafety,
    tag,
    oneWayEligible,
    active,
    images,
    coverImage,
    tagsDirty,
    locationsDirty,
    selectedLocationIds,
    cat,
  ]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isDirty) return;
    onError(null);
    if (selectedLocationIds.length === 0) {
      onError("Select at least one branch location.");
      return;
    }
    const rateDollars = Number(dailyRate);
    startTransition(async () => {
      const res = await updateCategorySpecsAction(cat.id, {
        name: formatCategoryNameAllCaps(name),
        slug: slug.trim() || slugify(name),
        vehicleType,
        seats: Number(seats),
        transmission,
        fuelType,
        fuelAverage: fuelAverage.trim() || null,
        fiveStarSafety,
        tag,
        tagIds: selectedTagIds,
        locationIds: selectedLocationIds,
        dailyRateCents: Math.round(rateDollars * 100),
        oneWayEligible,
        active,
        images: images.filter((u): u is string => typeof u === "string" && u.trim().length > 0),
        coverImage,
        description: cat.description,
      });
      if (!res.ok) {
        onError(res.error);
        return;
      }
      onSaved();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Name
        </label>
        <input
          value={name}
          onChange={(e) => setName(formatCategoryNameAllCaps(e.target.value))}
          required
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 text-xs text-ink"
        />
      </div>
      <input type="hidden" name="tag" value={tag} />
      {tags.length > 0 && (
        <div className="sm:col-span-2 lg:col-span-3" data-testid="EditMultiTagPicker">
          <span className="mb-1 block text-[10px] font-semibold uppercase text-stone">Category tags (multi-select)</span>
          <div className="flex flex-wrap gap-2">
            {tags.filter((t) => t.active).map((t) => {
              const checked = selectedTagIds.includes(t.id);
              return (
                <label key={t.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-fog bg-white px-3 py-1 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setSelectedTagIds((prev) => checked ? prev.filter((id) => id !== t.id) : [...prev, t.id])}
                  />
                  <span>{t.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Slug
        </label>
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          required
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 font-mono text-xs text-ink"
        />
      </div>
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Daily rate ($)
        </label>
        <input
          type="number"
          step="0.01"
          min="1"
          required
          value={dailyRate}
          onChange={(e) => setDailyRate(e.target.value)}
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 text-xs text-ink"
        />
      </div>
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Vehicle type
        </label>
        <select
          value={vehicleType}
          onChange={(e) => setVehicleType(e.target.value)}
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 text-xs text-ink"
        >
          <option value="Hatchback">Hatchback</option>
          <option value="Sedan">Sedan</option>
          <option value="SUV">SUV</option>
          <option value="MPV">MPV</option>
          <option value="Minibus">Minibus</option>
          <option value="Cargo Van">Cargo Van</option>
        </select>
      </div>
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Seats
        </label>
        <input
          type="number"
          min="1"
          max="30"
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 text-xs text-ink"
        />
      </div>
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Transmission
        </label>
        <select
          value={transmission}
          onChange={(e) => setTransmission(e.target.value)}
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 text-xs text-ink"
        >
          <option value="Automatic">Automatic</option>
          <option value="Manual">Manual</option>
        </select>
      </div>
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase text-stone">
          Fuel type
        </label>
        <select
          value={fuelType}
          onChange={(e) => setFuelType(e.target.value)}
          className="w-full rounded-xl border border-fog bg-white px-3 py-1.5 text-xs text-ink"
        >
          <option value="Hybrid">Hybrid</option>
          <option value="Petrol">Petrol</option>
          <option value="Diesel">Diesel</option>
          <option value="Electric">Electric</option>
        </select>
      </div>
        <div className="min-w-0">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
            Fuel average (optional)
          </label>
          <input
            type="text"
            value={fuelAverage}
            onChange={(e) => setFuelAverage(e.target.value)}
            maxLength={40}
            placeholder="e.g. 5.4 L/100km"
            className="h-10 w-full min-w-0 rounded-xl border border-fog bg-white px-3 text-xs text-ink outline-none transition-colors focus:border-[#0B3048]"
          />
        </div>
        <div className="flex min-w-0 items-end pb-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={fiveStarSafety}
              onChange={(e) => setFiveStarSafety(e.target.checked)}
              className="h-4 w-4 rounded border-fog text-[#0B3048] focus:ring-[#0B3048]"
            />
            <span>5-Star Safety Rating</span>
          </label>
        </div>
      <div className="flex flex-wrap items-center gap-4 pt-4">
        <OneWayCheckbox checked={oneWayEligible} onChange={setOneWayEligible} />
        <label className="inline-flex items-center gap-1.5 text-xs text-ink">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="accent-rust"
          />
          Active in catalog
        </label>
      </div>

      <CategoryMediaEditor
        images={images}
        coverImage={coverImage}
        onChange={(nextImgs, nextCov) => {
          setImages(nextImgs);
          setCoverImage(nextCov);
        }}
        onError={onError}
      />


      <div className="border-t border-fog/60 pt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone">
            Assigned Branches (required)
          </p>
          <div className="flex flex-wrap gap-3">
            {locations.map((loc) => {
              const checked = selectedLocationIds.includes(loc.id);
              return (
                <label key={loc.id} className="inline-flex items-center gap-1.5 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      setSelectedLocationIds((prev) =>
                        e.target.checked ? [...prev, loc.id] : prev.filter((id) => id !== loc.id)
                      );
                    }}
                    className="accent-rust"
                  />
                  <span>{loc.name}</span>
                </label>
              );
            })}
          </div>
        </div>

      <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="rounded-full border border-fog bg-white px-3.5 py-1.5 text-xs font-semibold text-stone hover:text-ink"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending || !isDirty}
          className="rounded-full bg-rust px-4 py-1.5 text-xs font-semibold text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export function CategoryCatalogManager({ categories, tags = [], locations = [], initialOpenCreate = false }: { categories: CategoryRow[]; tags?: CategoryTagDTO[]; locations?: LocationOption[]; initialOpenCreate?: boolean }) {
  const router = useRouter();
  const [orderedList, setOrderedList] = useState<CategoryRow[]>(categories);
  useEffect(() => {
    setOrderedList(categories);
  }, [categories]);

  const [tab, setTab] = useState<"active" | "inactive">("active");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [transmissionFilter, setTransmissionFilter] = useState("");
  const [fuelFilter, setFuelFilter] = useState("");
  const [seatsFilter, setSeatsFilter] = useState("");

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(initialOpenCreate);
  const [createImages, setCreateImages] = useState<string[]>([]);
  const [createCover, setCreateCover] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reorderNotice, setReorderNotice] = useState<string | null>(null);

  const activeCount = orderedList.filter((c) => c.active).length;
  const inactiveCount = orderedList.filter((c) => !c.active).length;

  const hasFilters = Boolean(
    search.trim() || typeFilter || transmissionFilter || fuelFilter || seatsFilter,
  );
  const canDragRows = tab === "active" && !hasFilters;

  function resetFilters() {
    setSearch("");
    setTypeFilter("");
    setTransmissionFilter("");
    setFuelFilter("");
    setSeatsFilter("");
  }

  const displayedCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedList.filter((c) => {
      if (tab === "active" && !c.active) return false;
      if (tab === "inactive" && c.active) return false;
      if (typeFilter && c.vehicleType !== typeFilter) return false;
      if (transmissionFilter && c.transmission !== transmissionFilter) return false;
      if (fuelFilter && c.fuelType !== fuelFilter) return false;
      if (seatsFilter && c.seats < Number(seatsFilter)) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.slug.toLowerCase().includes(q) &&
        !c.vehicleType.toLowerCase().includes(q) &&
        !c.fuelType.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orderedList, tab, search, typeFilter, transmissionFilter, fuelFilter, seatsFilter]);

  function handleDropOnRow(targetId: string) {
    const sourceId = draggedId;
    setDraggedId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId || !canDragRows) return;

    const copy = [...orderedList];
    const fromIdx = copy.findIndex((r) => r.id === sourceId);
    const toIdx = copy.findIndex((r) => r.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    const reindexed = copy.map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
    setOrderedList(reindexed);
    setError(null);
    setReorderNotice(null);

    startTransition(async () => {
      const res = await reorderCategoriesAction(reindexed.map((r) => r.id));
      if (!res.ok) {
        setError(res.error);
        setOrderedList(categories);
        return;
      }
      setReorderNotice(`Confirmed: moved "${moved.name}" from #${fromIdx + 1} to #${toIdx + 1}.`);
      router.refresh();
    });
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const name = formatCategoryNameAllCaps(String(fd.get("name") || ""));
    const slug = String(fd.get("slug") || "").trim() || slugify(name);
    const rateDollars = Number(fd.get("dailyRate") || 0);

    startTransition(async () => {
      const res = await createCategoryAction({
        name,
        slug,
        vehicleType: String(fd.get("vehicleType") || "Sedan").trim(),
        seats: Number(fd.get("seats") || 5),
        transmission: String(fd.get("transmission") || "Automatic"),
        fuelType: String(fd.get("fuelType") || "Petrol"),
        fuelAverage: String(fd.get("fuelAverage") || "").trim() || null,
        fiveStarSafety: fd.get("fiveStarSafety") === "on",
        tag: normalizeCategoryTag(String(fd.get("tag") || "NONE")),
        tagIds: fd.getAll("tagIds").map(String),
        locationIds: fd.getAll("locationIds").map(String),
        dailyRateCents: Math.round(rateDollars * 100),
        oneWayEligible: fd.get("oneWayEligible") === "on",
        active: fd.get("active") === "on",
        images: createImages.filter((u): u is string => typeof u === "string" && u.trim().length > 0),
        coverImage: createCover ?? createImages[0] ?? null,
        description: String(fd.get("description") || "").trim() || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setShowCreate(false);
      setCreateImages([]);
      setCreateCover(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <CategoryTagsCollapsible tags={tags} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-full border border-fog bg-white p-1 shadow-2xs"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "active"}
            onClick={() => {
              setTab("active");
              setEditingId(null);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "active"
                ? "bg-rust text-white shadow-2xs"
                : "text-stone hover:text-ink"
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "inactive"}
            onClick={() => {
              setTab("inactive");
              setEditingId(null);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "inactive"
                ? "bg-rust text-white shadow-2xs"
                : "text-stone hover:text-ink"
            }`}
          >
            Inactive ({inactiveCount})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setEditingId(null);
            setShowCreate((v) => !v);
          }}
          className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
        >
          {showCreate ? "Cancel" : "+ New category"}
        </button>
      </div>

      <div className="space-y-3 rounded-2xl border border-fog bg-white p-4 shadow-2xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="sr-only" htmlFor="cat-search">
              Search categories
            </label>
            <input
              id="cat-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category name, type, fuel…"
              className="w-full rounded-xl border border-fog bg-bone/60 px-3.5 py-2 text-xs text-ink focus:border-rust focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <select
              aria-label="Filter by body type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-fog bg-bone/60 px-3 py-2 text-xs text-ink focus:border-rust focus:bg-white focus:outline-none"
            >
              <option value="">All types</option>
              <option value="Hatchback">Hatchback</option>
              <option value="Sedan">Sedan</option>
              <option value="SUV">SUV</option>
              <option value="MPV">MPV</option>
              <option value="Minibus">Minibus</option>
              <option value="Cargo Van">Cargo Van</option>
            </select>
          </div>
          <div>
            <select
              aria-label="Filter by transmission"
              value={transmissionFilter}
              onChange={(e) => setTransmissionFilter(e.target.value)}
              className="w-full rounded-xl border border-fog bg-bone/60 px-3 py-2 text-xs text-ink focus:border-rust focus:bg-white focus:outline-none"
            >
              <option value="">All transmissions</option>
              <option value="Automatic">Automatic</option>
              <option value="Manual">Manual</option>
            </select>
          </div>
          <div>
            <select
              aria-label="Filter by fuel type"
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value)}
              className="w-full rounded-xl border border-fog bg-bone/60 px-3 py-2 text-xs text-ink focus:border-rust focus:bg-white focus:outline-none"
            >
              <option value="">All fuels</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Petrol">Petrol</option>
              <option value="Diesel">Diesel</option>
              <option value="Electric">Electric</option>
            </select>
          </div>
          <div>
            <select
              aria-label="Filter by minimum seats"
              value={seatsFilter}
              onChange={(e) => setSeatsFilter(e.target.value)}
              className="w-full rounded-xl border border-fog bg-bone/60 px-3 py-2 text-xs text-ink focus:border-rust focus:bg-white focus:outline-none"
            >
              <option value="">Any seats</option>
              <option value="5">5+ seats</option>
              <option value="7">7+ seats</option>
              <option value="8">8+ seats</option>
              <option value="10">10+ seats</option>
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between border-t border-fog/70 pt-2.5 text-xs">
            <span className="text-stone">
              Showing <strong className="text-ink">{displayedCategories.length}</strong> filtered
              {tab === "active" ? " (drag-and-drop pauses while filtered)" : ""}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full border border-fog bg-bone px-3.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {reorderNotice && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          {reorderNotice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          {error}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-3xl border border-bush/30 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Category name
            </label>
            <input
              name="name"
              required
              placeholder="e.g. TOYOTA COROLLA"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 text-sm uppercase text-ink"
            />
          </div>
          <input type="hidden" name="tag" value="NONE" />
          {tags.length > 0 && (
            <div className="sm:col-span-2 lg:col-span-3" data-testid="CreateMultiTagPicker">
              <span className="mb-1 block text-[10px] font-semibold uppercase text-stone">Category tags (multi-select)</span>
              <div className="flex flex-wrap gap-2">
                {tags.filter((t) => t.active).map((t) => (
                  <label key={t.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-fog bg-white px-3 py-1 text-xs font-medium text-ink">
                    <input type="checkbox" name="tagIds" value={t.id} />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Slug
            </label>
            <input
              name="slug"
              placeholder="auto-generated if blank"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 font-mono text-xs text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Daily rate (NZD $)
            </label>
            <input
              name="dailyRate"
              type="number"
              step="0.01"
              min="1"
              required
              defaultValue="65.00"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Body / Vehicle type
            </label>
            <select
              name="vehicleType"
              defaultValue="Sedan"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 text-sm text-ink"
            >
              <option value="Hatchback">Hatchback</option>
              <option value="Sedan">Sedan</option>
              <option value="SUV">SUV</option>
              <option value="MPV">MPV</option>
              <option value="Minibus">Minibus</option>
              <option value="Cargo Van">Cargo Van</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Seats
            </label>
            <input
              name="seats"
              type="number"
              min="1"
              max="30"
              defaultValue="5"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Transmission
            </label>
            <select
              name="transmission"
              defaultValue="Automatic"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 text-sm text-ink"
            >
              <option value="Automatic">Automatic</option>
              <option value="Manual">Manual</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Fuel type
            </label>
            <select
              name="fuelType"
              defaultValue="Hybrid"
              className="w-full rounded-xl border border-fog bg-bone/50 px-3 py-2 text-sm text-ink"
            >
              <option value="Hybrid">Hybrid</option>
              <option value="Petrol">Petrol</option>
              <option value="Diesel">Diesel</option>
              <option value="Electric">Electric</option>
            </select>
          </div>
          <div className="min-w-0">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone">
              Fuel average (optional)
            </label>
            <input
              type="text"
              name="fuelAverage"
              maxLength={40}
              placeholder="e.g. 5.4 L/100km"
              className="h-10 w-full min-w-0 rounded-xl border border-fog bg-white px-3 text-xs text-ink outline-none transition-colors focus:border-[#0B3048]"
            />
          </div>
          <div className="flex min-w-0 items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                name="fiveStarSafety"
                className="h-4 w-4 rounded border-fog text-[#0B3048] focus:ring-[#0B3048]"
              />
              <span>5-Star Safety Rating</span>
            </label>
          </div>

          <CategoryMediaEditor
            images={createImages}
            coverImage={createCover}
            onChange={(nextImgs, nextCov) => {
              setCreateImages(nextImgs);
              setCreateCover(nextCov);
            }}
            onError={setError}
          />

          <div className="flex flex-wrap items-center gap-4 pt-2 sm:col-span-2">
            <OneWayCheckbox name="oneWayEligible" defaultChecked />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
              <input type="checkbox" name="active" defaultChecked className="accent-rust" />
              Active in catalog
            </label>
          </div>
          <div className="sm:col-span-3">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
                Assigned Branches (required):
              </span>
              {locations.map((loc) => (
                <label key={loc.id} className="inline-flex items-center gap-1.5 text-xs text-ink">
                  <input type="checkbox" name="locationIds" value={loc.id} defaultChecked className="accent-rust" />
                  <span>{loc.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-end justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-full bg-bush px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-bush/90 disabled:opacity-50"
            >
              {pending ? "Creating…" : "Create category"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Type & Specs</th>
              <th className="p-3.5 text-center">Seats</th>
              <th className="p-3.5 text-center">Vehicles</th>
              <th className="p-3.5 text-right">Daily rate (NZD)</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog/70">
            {displayedCategories.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-xs text-stone">
                  No categories match the current tab and filter criteria.
                </td>
              </tr>
            ) : (
              displayedCategories.map((cat, idx) => {
                const isEditing = editingId === cat.id;
                const isDragOver = dragOverId === cat.id && draggedId !== cat.id;
                const thumb = cat.coverImage ?? cat.images?.[0] ?? null;

                return isEditing ? (
                  <tr key={cat.id} className="bg-bone/50">
                    <td colSpan={7} className="p-4">
                      <EditCategoryRowForm tags={tags} cat={cat}
                        onCancel={() => setEditingId(null)}
                        onSaved={() => {
                          setEditingId(null);
                          router.refresh();
                        }}
                        onError={setError}
                        locations={locations}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr
                    key={cat.id}
                    draggable={canDragRows && !pending}
                    onDragStart={() => {
                      if (!canDragRows) return;
                      setError(null);
                      setDraggedId(cat.id);
                    }}
                    onDragOver={(e) => {
                      if (!draggedId || draggedId === cat.id) return;
                      e.preventDefault();
                      if (dragOverId !== cat.id) setDragOverId(cat.id);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnRow(cat.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`transition-colors ${
                      isDragOver
                        ? "bg-rust/10 ring-1 ring-inset ring-rust/40"
                        : "hover:bg-bone/30"
                    } ${draggedId === cat.id ? "opacity-60" : ""}`}
                  >
                    <td className="p-3.5 price-mono text-xs text-stone">
                      <div className="inline-flex items-center gap-1.5">
                        {canDragRows && (
                          <span
                            title="Drag row to reorder"
                            aria-label={`Drag ${cat.name} to reorder`}
                            className="cursor-grab rounded-lg px-1 py-0.5 text-sm font-bold text-stone hover:bg-bone hover:text-ink active:cursor-grabbing"
                          >
                            &#8942;&#8942;
                          </span>
                        )}
                        <span>{idx + 1}</span>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        {thumb && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumb}
                            alt={cat.name}
                            className="h-10 w-16 shrink-0 rounded-lg border border-fog object-cover"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-ink">{cat.name}</p>
                          <p className="font-mono text-[11px] text-stone">{cat.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-xs text-stone">
                      <span className="font-medium text-ink">{cat.vehicleType}</span> ·{" "}
                      {cat.transmission} · {cat.fuelType}
                    </td>
                    <td className="p-3.5 text-center price-mono text-xs text-ink">
                      {cat.seats}
                    </td>
                    <td className="p-3.5 text-center text-xs">
                      {cat.vehicleCount > 0 ? (
                        <Link
                          href={`/admin/vehicles?category=${cat.slug}`}
                          className="inline-flex items-center rounded-full bg-bone px-2.5 py-0.5 font-semibold text-rust transition-colors hover:bg-rust hover:text-white"
                        >
                          {cat.vehicleCount}
                        </Link>
                      ) : (
                        <span className="rounded-full bg-fog/70 px-2.5 py-0.5 text-xs font-medium text-stone">
                          0
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap p-3.5 text-right price-mono text-xs font-semibold text-ink">
                      {formatNZD(cat.defaultDailyRate)}
                    </td>
                    <td className="whitespace-nowrap p-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setShowCreate(false);
                            setEditingId(cat.id);
                          }}
                          className="rounded-full border border-fog bg-white px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setDeleteTarget(cat);
                          }}
                          className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-50"
                        >
                          Delete
                        </button>
                        <a
                          href={`${(process.env.NEXT_PUBLIC_APP_URL || "https://rentzi.co.nz").replace(/\/$/, "")}/fleet/${cat.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-fog bg-bone px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-white"
                        >
                          View public &rarr;
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
          <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}"? Categories with vehicles or bookings attached cannot be deleted.`
            : ""
        }
        confirmLabel="Delete"
        destructive

        pending={pending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const targetId = deleteTarget.id;
          setDeleteTarget(null);
          setError(null);
          startTransition(async () => {
            const res = await deleteCategoryAction(targetId);
            if (!res.ok) {
              setError(res.error);
              return;
            }
            router.refresh();
          });
        }}
      />
</div>
  );
}
