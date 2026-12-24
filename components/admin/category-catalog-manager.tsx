"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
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
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import type { CategoryTagDTO } from "@/lib/category-tags";
import { formatCategoryNameAllCaps } from "@/lib/category-tags";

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

const TRANSMISSION_OPTIONS: DropdownOption[] = [
  { value: "Automatic", label: "Automatic" },
  { value: "Manual", label: "Manual" },
];

const FUEL_OPTIONS: DropdownOption[] = [
  { value: "Petrol", label: "Petrol" },
  { value: "Hybrid", label: "Hybrid" },
  { value: "Diesel", label: "Diesel" },
  { value: "Electric", label: "Electric" },
];

const SEATS_FILTER_OPTIONS: DropdownOption[] = [
  { value: "", label: "All seats" },
  { value: "2", label: "2+ seats" },
  { value: "5", label: "5+ seats" },
  { value: "7", label: "7+ seats" },
  { value: "8", label: "8+ seats" },
];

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
  images: string[];
  coverImage: string | null;
  description: string | null;
  vehicleCount: number;
};

type DiffItem = {
  field: string;
  oldValue: string;
  newValue: string;
};

type PendingPayload = {
  name: string;
  slug: string;
  vehicleType: string;
  seats: number;
  transmission: "Automatic" | "Manual";
  fuelType: "Petrol" | "Hybrid" | "Diesel" | "Electric";
  fuelAverage: string | null;
  fiveStarSafety: boolean;
  tagIds: string[];
  locationIds: string[];
  dailyRateCents: number;
  oneWayEligible: boolean;
  active: boolean;
  images: string[];
  coverImage: string | null;
  description: string | null;
};

function slugify(val: string) {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function BranchPills({
  locations,
  selectedIds,
  onChange,
}: {
  locations: LocationOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {locations.map((loc) => {
        const active = selectedIds.includes(loc.id);
        return (
          <button
            key={loc.id}
            type="button"
            aria-pressed={active}
            onClick={() =>
              onChange(
                active
                  ? selectedIds.filter((id) => id !== loc.id)
                  : [...selectedIds, loc.id],
              )
            }
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
              active
                ? "border-[#0B3048] bg-[#0B3048] text-white shadow-xs"
                : "border-fog bg-white text-ink hover:border-[#0B3048]/40 hover:bg-bone/60"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                active ? "bg-[#B9F12F]" : "bg-stone/35"
              }`}
            />
            {loc.name}
          </button>
        );
      })}
    </div>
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
          `Rejected "${file.name}": only image files (JPG, PNG, WebP, AVIF, GIF) are allowed.`,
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
        const uploadedUrl =
          typeof data.url === "string"
            ? data.url
            : typeof (data.url as { url?: unknown } | undefined)?.url === "string"
              ? (data.url as { url: string }).url
              : "";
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B3048]">
          Gallery ({images.length}/{MAX_IMAGES} max)
        </span>
        {images.length < MAX_IMAGES && (
          <label className="cursor-pointer rounded-full border border-[#0B3048]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B3048] transition-colors hover:bg-[#0B3048] hover:text-white">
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((url, idx) => {
            const isCover = (coverImage ?? images[0]) === url;
            return (
              <div
                key={`${url}-${idx}`}
                className={`overflow-hidden rounded-2xl border bg-white ${
                  isCover ? "border-[#0B3048] ring-2 ring-[#B9F12F]/75" : "border-fog"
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
                    <span className="absolute left-2 top-2 rounded-full bg-[#0B3048] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B9F12F]">
                      Cover
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 p-2">
                  {!isCover ? (
                    <button
                      type="button"
                      onClick={() => onChange(images, url)}
                      className="rounded-lg bg-bone px-2.5 py-1 text-[10px] font-semibold text-ink hover:bg-[#0B3048] hover:text-white"
                    >
                      Set cover
                    </button>
                  ) : (
                    <span className="px-1.5 text-[10px] font-semibold text-[#0E5468]">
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
        <div className="rounded-2xl border border-dashed border-fog bg-bone/50 px-4 py-5 text-center text-xs text-stone">
          No photos yet. Upload up to {MAX_IMAGES} images and pick one as the cover.
        </div>
      )}
    </div>
  );
}

function SaveDiffModal({
  categoryName,
  diffs,
  pending,
  onCancel,
  onConfirm,
}: {
  categoryName: string;
  diffs: DiffItem[];
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, pending]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B3048]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm category changes"
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onCancel();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#0B3048]/15 bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-[#0B3048] to-[#0E5468] px-6 py-4 text-white">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B9F12F]">
            REVIEW CHANGES
          </p>
          <h3 className="mt-0.5 font-display text-lg font-bold">
            Confirm edits for {categoryName}
          </h3>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-6">
          {diffs.length === 0 ? (
            <p className="text-xs text-stone">No field differences detected.</p>
          ) : (
            <div className="divide-y divide-fog rounded-2xl border border-fog">
              {diffs.map((d) => (
                <div
                  key={d.field}
                  className="grid gap-2 px-4 py-3 text-xs sm:grid-cols-12 sm:items-center"
                >
                  <span className="font-bold text-[#0B3048] sm:col-span-3">
                    {d.field}
                  </span>
                  <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-mono text-[11px] text-rose-700 line-through sm:col-span-4">
                    {d.oldValue || "—"}
                  </span>
                  <span className="text-center text-stone sm:col-span-1">→</span>
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-800 sm:col-span-4">
                    {d.newValue || "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-fog bg-[#FAFBFD] px-6 py-4">
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            className="rounded-full border border-fog bg-white px-4 py-2 text-xs font-semibold text-stone hover:text-ink"
          >
            Back to editing
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="rounded-full bg-[#0B3048] px-5 py-2 text-xs font-bold text-[#B9F12F] shadow-sm hover:opacity-95 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Apply changes"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

type DrawerMode =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: "edit"; category: CategoryRow };

function CategoryDrawer({
  mode,
  tags,
  locations,
  onClose,
  onSaved,
}: {
  mode: Exclude<DrawerMode, { kind: "closed" }>;
  tags: CategoryTagDTO[];
  locations: LocationOption[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEdit = mode.kind === "edit";
  const initial = isEdit ? mode.category : null;

  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [dailyRate, setDailyRate] = useState(
    initial ? (initial.defaultDailyRate / 100).toFixed(2) : "99.00",
  );
  const [vehicleType, setVehicleType] = useState(initial?.vehicleType ?? "Sedan");
  const [seats, setSeats] = useState(String(initial?.seats ?? 5));
  const [transmission, setTransmission] = useState(initial?.transmission ?? "Automatic");
  const [fuelType, setFuelType] = useState(initial?.fuelType ?? "Petrol");
  const [fuelAverage, setFuelAverage] = useState(initial?.fuelAverage ?? "");
  const [fiveStarSafety, setFiveStarSafety] = useState(Boolean(initial?.fiveStarSafety));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(initial?.tagIds ?? []);
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>(
    initial?.locationIds ?? locations.map((l) => l.id),
  );
  const [oneWayEligible, setOneWayEligible] = useState(initial?.oneWayEligible ?? true);
  const [active, setActive] = useState(initial?.active ?? true);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [coverImage, setCoverImage] = useState<string | null>(
    initial?.coverImage ?? initial?.images?.[0] ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [pendingDiff, setPendingDiff] = useState<{
    payload: PendingPayload;
    diffs: DiffItem[];
  } | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const enabledTags = useMemo(() => tags.filter((t) => t.active), [tags]);

  function computeDiffs(payload: PendingPayload): DiffItem[] {
    if (!initial) return [];
    const diffs: DiffItem[] = [];
    const pushIf = (field: string, oldValue: string, newValue: string) => {
      if (oldValue !== newValue) diffs.push({ field, oldValue, newValue });
    };

    pushIf("Name", initial.name, payload.name);
    pushIf("Slug", initial.slug, payload.slug);
    pushIf(
      "Daily rate",
      formatNZD(initial.defaultDailyRate),
      formatNZD(payload.dailyRateCents),
    );
    pushIf("Vehicle type", initial.vehicleType, payload.vehicleType);
    pushIf("Seats", String(initial.seats), String(payload.seats));
    pushIf("Transmission", initial.transmission, payload.transmission);
    pushIf("Fuel type", initial.fuelType, payload.fuelType);
    pushIf("Fuel economy", initial.fuelAverage ?? "", payload.fuelAverage ?? "");
    pushIf(
      "5-star safety",
      Boolean(initial.fiveStarSafety) ? "Yes" : "No",
      payload.fiveStarSafety ? "Yes" : "No",
    );
    pushIf(
      "One-way eligible",
      initial.oneWayEligible ? "Yes" : "No",
      payload.oneWayEligible ? "Yes" : "No",
    );
    pushIf("Status", initial.active ? "Active" : "Inactive", payload.active ? "Active" : "Inactive");
    pushIf("Description", initial.description ?? "", payload.description ?? "");

    const locMap = new Map(locations.map((l) => [l.id, l.name]));
    const oldLocs = (initial.locationIds ?? [])
      .map((id) => locMap.get(id) ?? id)
      .sort()
      .join(", ");
    const newLocs = payload.locationIds
      .map((id) => locMap.get(id) ?? id)
      .sort()
      .join(", ");
    pushIf("Branches", oldLocs, newLocs);

    const tagMap = new Map(tags.map((t) => [t.id, t.label]));
    const oldTags = (initial.tagIds ?? [])
      .map((id) => tagMap.get(id) ?? id)
      .sort()
      .join(", ");
    const newTags = payload.tagIds
      .map((id) => tagMap.get(id) ?? id)
      .sort()
      .join(", ");
    pushIf("Badges", oldTags, newTags);

    const oldImgs = (initial.images ?? []).join("|");
    const newImgs = payload.images.join("|");
    if (oldImgs !== newImgs) {
      pushIf("Gallery photos", `${(initial.images ?? []).length} photo(s)`, `${payload.images.length} photo(s)`);
    }
    pushIf("Cover image", initial.coverImage ? "Custom/Set" : "None", payload.coverImage ? "Custom/Set" : "None");

    return diffs;
  }

  const defaultLocationIdsKey = useMemo(
    () => locations.map((l) => l.id).sort().join(","),
    [locations],
  );

  const isDirty = useMemo(() => {
    const normalizeIds = (ids: string[]) => [...ids].sort().join(",");
    const normalizeImgs = (imgs: string[]) => imgs.join("|");

    if (!initial) {
      return (
        name.trim() !== "" ||
        slug.trim() !== "" ||
        dailyRate !== "99.00" ||
        vehicleType.trim() !== "Sedan" ||
        seats !== "5" ||
        transmission !== "Automatic" ||
        fuelType !== "Petrol" ||
        fuelAverage.trim() !== "" ||
        fiveStarSafety !== false ||
        description.trim() !== "" ||
        selectedTagIds.length > 0 ||
        normalizeIds(selectedLocationIds) !== defaultLocationIdsKey ||
        oneWayEligible !== true ||
        active !== true ||
        images.length > 0 ||
        coverImage !== null
      );
    }

    const rateCents = Math.round(Number(dailyRate) * 100);
    const payload: PendingPayload = {
      name: formatCategoryNameAllCaps(name),
      slug: slug.trim() || slugify(formatCategoryNameAllCaps(name)),
      vehicleType: vehicleType.trim() || "Sedan",
      seats: Number(seats) || 5,
      transmission: transmission === "Manual" ? "Manual" : "Automatic",
      fuelType: (["Petrol", "Hybrid", "Diesel", "Electric"].includes(fuelType)
        ? fuelType
        : "Petrol") as PendingPayload["fuelType"],
      fuelAverage: fuelAverage.trim() || null,
      fiveStarSafety,
      tagIds: selectedTagIds,
      locationIds: selectedLocationIds,
      dailyRateCents: rateCents,
      oneWayEligible,
      active,
      images,
      coverImage: coverImage ?? images[0] ?? null,
      description: description.trim() || null,
    };
    return (
      computeDiffs(payload).length > 0 ||
      normalizeImgs(images) !== normalizeImgs(initial.images ?? [])
    );
  }, [
    initial,
    name,
    slug,
    dailyRate,
    vehicleType,
    seats,
    transmission,
    fuelType,
    fuelAverage,
    fiveStarSafety,
    description,
    selectedTagIds,
    selectedLocationIds,
    defaultLocationIdsKey,
    oneWayEligible,
    active,
    images,
    coverImage,
    locations,
    tags,
  ]);

  function handleRequestClose() {
    if (pending) return;
    if (isDirty) {
      setDiscardConfirmOpen(true);
      return;
    }
    onClose();
  }

  // Note: Escape key intentionally does not bypass the unsaved-changes guard.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending && !pendingDiff && !discardConfirmOpen) {
        if (!isDirty) onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, pending, pendingDiff, discardConfirmOpen, isDirty]);

  function commitPayload(payload: PendingPayload) {
    startTransition(async () => {
      const res = isEdit
        ? await updateCategorySpecsAction(initial!.id, payload)
        : await createCategoryAction(payload);

      if (!res.ok) {
        setPendingDiff(null);
        setError(res.error);
        return;
      }
      setPendingDiff(null);
      onSaved(
        isEdit ? `Updated "${payload.name}".` : `Created "${payload.name}".`,
      );
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (selectedLocationIds.length === 0) {
      setError("Select at least one branch location (Auckland, Hamilton, or both).");
      return;
    }

    const formattedName = formatCategoryNameAllCaps(name);
    const payload: PendingPayload = {
      name: formattedName,
      slug: slug.trim() || slugify(formattedName),
      vehicleType: vehicleType.trim() || "Sedan",
      seats: Number(seats) || 5,
      transmission: transmission === "Manual" ? "Manual" : "Automatic",
      fuelType: (["Petrol", "Hybrid", "Diesel", "Electric"].includes(fuelType)
        ? fuelType
        : "Petrol") as PendingPayload["fuelType"],
      fuelAverage: fuelAverage.trim() || null,
      fiveStarSafety,
      tagIds: selectedTagIds,
      locationIds: selectedLocationIds,
      dailyRateCents: Math.round(Number(dailyRate) * 100),
      oneWayEligible,
      active,
      images: images.filter((u): u is string => typeof u === "string" && u.trim().length > 0),
      coverImage: coverImage ?? images[0] ?? null,
      description: description.trim() || null,
    };

    if (isEdit) {
      const diffs = computeDiffs(payload);
      if (diffs.length === 0) return;
      setPendingDiff({ payload, diffs });
      return;
    }

    commitPayload(payload);
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[90] flex justify-end bg-[#0B3048]/45 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? `Edit ${initial?.name}` : "Create new category"}
        // Intentional: require Close, Cancel, or Save to dismiss the drawer
      >
        <div className="flex h-full w-full max-w-2xl flex-col bg-[#FAFBFD] shadow-2xl">
          <div className="flex items-center justify-between border-b border-fog bg-white px-6 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0E5468]">
                {isEdit ? "EDIT CATEGORY" : "NEW CATEGORY"}
              </p>
              <h2 className="font-display text-lg font-bold text-[#0B3048]">
                {isEdit ? initial?.name : "Create Fleet Category"}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleRequestClose}
              className="rounded-full border border-fog px-3 py-1.5 text-xs font-semibold text-stone hover:border-ink hover:text-ink"
            >
              Close
            </button>
          </div>

          <form
            id="category-drawer-form"
            onSubmit={handleSubmit}
            className="flex-1 space-y-5 overflow-y-auto p-6"
          >
            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <section className="space-y-3 rounded-2xl border border-fog bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B3048]">
                Assigned Branches (Required)
              </h3>
              <p className="text-xs text-stone">
                Controls customer visibility on <code className="font-mono">/fleet</code>.
              </p>
              <BranchPills
                locations={locations}
                selectedIds={selectedLocationIds}
                onChange={setSelectedLocationIds}
              />
            </section>

            <section className="space-y-4 rounded-2xl border border-fog bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B3048]">
                Identity &amp; Pricing
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-ink">
                  Category name
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      const next = e.target.value;
                      setName(next);
                      if (!slugTouched) setSlug(slugify(next));
                    }}
                    placeholder="e.g. TOYOTA AQUA HYBRID"
                    className="mt-1.5 h-10 w-full rounded-xl border border-fog bg-bone/30 px-3 text-sm text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-ink">
                  URL slug
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    className="mt-1.5 h-10 w-full rounded-xl border border-fog bg-bone/30 px-3 font-mono text-sm text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-ink">
                  Daily rate (NZD)
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={dailyRate}
                    onChange={(e) => setDailyRate(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-fog bg-bone/30 px-3 text-sm tabular-nums text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-ink">
                  Vehicle type
                  <input
                    type="text"
                    required
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    placeholder="Sedan, SUV, Hybrid, Van"
                    className="mt-1.5 h-10 w-full rounded-xl border border-fog bg-bone/30 px-3 text-sm text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-ink">
                Description
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short customer-facing summary"
                  className="mt-1.5 w-full rounded-xl border border-fog bg-bone/30 p-3 text-sm text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none"
                />
              </label>
            </section>

            <section className="space-y-4 rounded-2xl border border-fog bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B3048]">
                Specs &amp; Policies
              </h3>
              <div className="grid gap-4 sm:grid-cols-4 [&>div>button]:h-9 [&>div>button]:rounded-xl [&>div>button]:border-fog [&>div>button]:bg-bone/30">
                <label className="block text-xs font-semibold text-ink">
                  Seats
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-xl border border-fog bg-bone/30 px-3 text-sm tabular-nums text-ink"
                  />
                </label>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-ink">
                    Transmission
                  </span>
                  <CustomDropdown
                    ariaLabel="Transmission"
                    value={transmission}
                    onChange={setTransmission}
                    options={TRANSMISSION_OPTIONS}
                  
                    size="sm"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-ink">
                    Fuel type
                  </span>
                  <CustomDropdown
                    ariaLabel="Fuel type"
                    value={fuelType}
                    onChange={setFuelType}
                    options={FUEL_OPTIONS}
                  
                    size="sm"
                  />
                </div>
                <label className="block text-xs font-semibold text-ink">
                  Fuel economy
                  <input
                    type="text"
                    value={fuelAverage}
                    onChange={(e) => setFuelAverage(e.target.value)}
                    placeholder="e.g. 4.2L/100km"
                    className="mt-1.5 h-9 w-full rounded-xl border border-fog bg-bone/30 px-3 text-sm text-ink"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-ink">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={fiveStarSafety}
                    onChange={(e) => setFiveStarSafety(e.target.checked)}
                    className="accent-[#0B3048]"
                  />
                  5-star safety rating
                </label>
                <label title={ONE_WAY_TOOLTIP} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={oneWayEligible}
                    onChange={(e) => setOneWayEligible(e.target.checked)}
                    className="accent-[#0B3048]"
                  />
                  One-way eligible
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="accent-[#0B3048]"
                  />
                  Active in catalog
                </label>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-fog bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B3048]">
                Badges
              </h3>
              {enabledTags.length === 0 ? (
                <p className="text-xs text-stone">
                  No active badges in the Badge Library yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {enabledTags.map((t) => {
                    const selected = selectedTagIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            selected ? prev.filter((id) => id !== t.id) : [...prev, t.id],
                          )
                        }
                        style={
                          selected
                            ? { backgroundColor: t.bgColor, color: t.textColor }
                            : undefined
                        }
                        className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-all ${
                          selected
                            ? "border-transparent shadow-xs"
                            : "border-fog bg-bone/50 text-stone hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-fog bg-white p-5">
              <CategoryMediaEditor
                images={images}
                coverImage={coverImage}
                onChange={(nextImgs, nextCov) => {
                  setImages(nextImgs);
                  setCoverImage(nextCov);
                }}
                onError={setError}
              />
            </section>
          </form>

          <div className="flex items-center justify-between border-t border-fog bg-white px-6 py-4">
            <button
              type="button"
              disabled={pending}
              onClick={handleRequestClose}
              className="rounded-full border border-fog bg-white px-4 py-2 text-xs font-semibold text-stone hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="category-drawer-form"
              disabled={pending || (isEdit && !isDirty)}
              className="rounded-full bg-[#0B3048] px-5 py-2 text-xs font-bold text-[#B9F12F] shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending
                ? isEdit
                  ? "Saving…"
                  : "Creating…"
                : isEdit
                  ? "Review & save"
                  : "Create category"}
            </button>
          </div>
        </div>
      </div>

      {pendingDiff && (
        <SaveDiffModal
          categoryName={pendingDiff.payload.name}
          diffs={pendingDiff.diffs}
          pending={pending}
          onCancel={() => setPendingDiff(null)}
          onConfirm={() => commitPayload(pendingDiff.payload)}
        />
      )}

      <ConfirmDialog
        open={discardConfirmOpen}
        eyebrow="UNSAVED CHANGES"
        destructive
        title="Discard unsaved changes?"
        message="You have edits in this drawer that have not been saved. Closing will discard them."
        confirmLabel="Discard & close"
        pending={pending}
        onCancel={() => setDiscardConfirmOpen(false)}
        onConfirm={() => {
          setDiscardConfirmOpen(false);
          onClose();
        }}
      />
    </>,
    document.body
  );
}

export function CategoryCatalogManager({
  categories,
  tags = [],
  locations = [],
  initialOpenCreate = false,
}: {
  categories: CategoryRow[];
  tags?: CategoryTagDTO[];
  locations?: LocationOption[];
  initialOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [orderedList, setOrderedList] = useState<CategoryRow[]>(categories);
  useEffect(() => {
    setOrderedList(categories);
  }, [categories]);

  const [tab, setTab] = useState<"active" | "inactive">("active");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [transmissionFilter, setTransmissionFilter] = useState("");
  const [fuelFilter, setFuelFilter] = useState("");
  const [seatsFilter, setSeatsFilter] = useState("");

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [drawer, setDrawer] = useState<DrawerMode>(
    initialOpenCreate ? { kind: "create" } : { kind: "closed" },
  );
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeCount = orderedList.filter((c) => c.active).length;
  const inactiveCount = orderedList.filter((c) => !c.active).length;

  const hasFilters = Boolean(
    search.trim() ||
      branchFilter ||
      typeFilter ||
      transmissionFilter ||
      fuelFilter ||
      seatsFilter,
  );
  const canDragRows = tab === "active" && !hasFilters;

  const branchOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All branches" },
      ...locations.map((loc) => ({ value: loc.name, label: loc.name })),
    ],
    [locations],
  );

  const typeOptions: DropdownOption[] = useMemo(
    () => [
      { value: "", label: "All types" },
      ...Array.from(new Set(orderedList.map((c) => c.vehicleType)))
        .sort()
        .map((vt) => ({ value: vt, label: vt })),
    ],
    [orderedList],
  );

  const fuelFilterOptions: DropdownOption[] = useMemo(
    () => [{ value: "", label: "All fuels" }, ...FUEL_OPTIONS],
    [],
  );

  const gearFilterOptions: DropdownOption[] = useMemo(
    () => [{ value: "", label: "All gear" }, ...TRANSMISSION_OPTIONS],
    [],
  );

  function resetFilters() {
    setSearch("");
    setBranchFilter("");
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
      if (branchFilter && !(c.branchNames ?? []).includes(branchFilter)) return false;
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
  }, [
    orderedList,
    tab,
    search,
    branchFilter,
    typeFilter,
    transmissionFilter,
    fuelFilter,
    seatsFilter,
  ]);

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
    setOrderedList(copy);
    setError(null);
    setNotice("Saving new display order…");

    startTransition(async () => {
      const res = await reorderCategoriesAction(copy.map((r) => r.id));
      if (!res.ok) {
        setError(res.error);
        setNotice(null);
        setOrderedList(categories);
        return;
      }
      setNotice("Display order updated.");
      router.refresh();
    });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://rentzi.co.nz").replace(
    /\/$/,
    "",
  );

  return (
    <div className="space-y-5">
      <CategoryTagsCollapsible tags={tags} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fog bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "active"
                ? "bg-[#0B3048] text-white"
                : "bg-bone text-stone hover:text-ink"
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setTab("inactive")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "inactive"
                ? "bg-[#0B3048] text-white"
                : "bg-bone text-stone hover:text-ink"
            }`}
          >
            Inactive ({inactiveCount})
          </button>
          {canDragRows && (
            <span className="hidden text-[11px] text-stone sm:inline">
              · Drag rows to reorder storefront display
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setDrawer({ kind: "create" });
          }}
          className="rounded-full bg-[#0B3048] px-4 py-2 text-xs font-bold text-[#B9F12F] shadow-xs transition-transform hover:scale-[1.01]"
        >
          + New Category
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-fog bg-white p-4 sm:grid-cols-2 lg:grid-cols-12 [&>div>button]:h-9 [&>div>button]:rounded-xl [&>div>button]:border-fog [&>div>button]:bg-[#FAFBFD]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, slug, fuel…"
          className="h-9 rounded-xl border border-fog bg-[#FAFBFD] px-3.5 text-xs text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none lg:col-span-3"
        />
        <div className="lg:col-span-2">
          <CustomDropdown
            ariaLabel="Filter by branch"
            value={branchFilter}
            onChange={setBranchFilter}
            options={branchOptions}
            placeholder="All branches"
          
                    size="sm"
                  />
        </div>
        <div className="lg:col-span-2">
          <CustomDropdown
            ariaLabel="Filter by type"
            value={typeFilter}
            onChange={setTypeFilter}
            options={typeOptions}
            placeholder="All types"
          
                    size="sm"
                  />
        </div>
        <div className="lg:col-span-2">
          <CustomDropdown
            ariaLabel="Filter by fuel"
            value={fuelFilter}
            onChange={setFuelFilter}
            options={fuelFilterOptions}
            placeholder="All fuels"
          
                    size="sm"
                  />
        </div>
        <div className="flex gap-2 lg:col-span-3">
          <div className="flex-1 [&>div>button]:h-9 [&>div>button]:rounded-xl [&>div>button]:border-fog [&>div>button]:bg-[#FAFBFD]">
            <CustomDropdown
              ariaLabel="Filter by gear"
              value={transmissionFilter}
              onChange={setTransmissionFilter}
              options={gearFilterOptions}
              placeholder="Gear"
            
                    size="sm"
                  />
          </div>
          <div className="w-28 [&>div>button]:h-9 [&>div>button]:rounded-xl [&>div>button]:border-fog [&>div>button]:bg-[#FAFBFD]">
            <CustomDropdown
              ariaLabel="Filter by seats"
              value={seatsFilter}
              onChange={setSeatsFilter}
              options={SEATS_FILTER_OPTIONS}
              placeholder="Seats"
            
                    size="sm"
                  />
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-fog px-2.5 text-xs font-semibold text-stone hover:text-ink"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}
      {notice && !error && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          {notice}
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-[#0B3048]/12 bg-white shadow-[0_14px_38px_-22px_rgba(11,48,72,0.28)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#0B3048]/10 bg-[#F4F7FA] text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B3048]/65">
                <th className="w-16 px-4 py-3.5">#</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Branches</th>
                <th className="px-4 py-3.5">Specs</th>
                <th className="px-4 py-3.5 text-center">Vehicles</th>
                <th className="px-4 py-3.5 text-right">Daily rate</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B3048]/8">
              {displayedCategories.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <p className="text-sm font-semibold text-[#0B3048]">
                      No matching categories
                    </p>
                    <p className="mt-1 text-xs text-stone">
                      Try clearing a filter or switching tabs.
                    </p>
                  </td>
                </tr>
              ) : (
                displayedCategories.map((cat, idx) => {
                  const isDragOver = dragOverId === cat.id && draggedId !== cat.id;
                  const thumb = cat.coverImage ?? cat.images?.[0] ?? null;

                  return (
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
                      className={`group transition-colors duration-150 ${
                        isDragOver
                          ? "bg-[#0E5468]/10 ring-1 ring-inset ring-[#0E5468]/40"
                          : "hover:bg-[#F8FAFC]"
                      } ${draggedId === cat.id ? "opacity-50" : ""}`}
                    >
                      <td className="px-4 py-4 text-xs font-medium tabular-nums text-[#0B3048]/50">
                        <div className="inline-flex items-center gap-1.5">
                          {canDragRows && (
                            <span
                              title="Drag row to reorder"
                              aria-label={`Drag ${cat.name} to reorder`}
                              className="cursor-grab rounded-md px-1 py-0.5 text-sm leading-none text-[#0B3048]/35 transition-colors hover:bg-[#0B3048]/8 hover:text-[#0B3048] active:cursor-grabbing"
                            >
                              &#8942;&#8942;
                            </span>
                          )}
                          <span>{idx + 1}</span>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3.5">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={cat.name}
                              className="h-12 w-[4.75rem] shrink-0 rounded-xl border border-[#0B3048]/10 bg-[#F4F7FA] object-cover shadow-2xs transition-transform duration-150 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="flex h-12 w-[4.75rem] shrink-0 items-center justify-center rounded-xl border border-dashed border-[#0B3048]/20 bg-[#F4F7FA] text-[10px] font-medium text-[#0B3048]/45">
                              No photo
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-display text-[13px] font-bold tracking-tight text-[#0B3048]">
                              {cat.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#0B3048]/50">
                              {cat.slug}
                            </p>
                            {(cat.tags ?? []).length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                {(cat.tags ?? []).map((t) => (
                                  <span
                                    key={t.id}
                                    style={{
                                      backgroundColor: t.bgColor,
                                      color: t.textColor,
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] shadow-2xs"
                                  >
                                    <span className="h-1 w-1 rounded-full bg-current opacity-75" />
                                    {t.label}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(cat.branchNames ?? []).length > 0 ? (
                            cat.branchNames!.map((branch) => (
                              <span
                                key={branch}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#0B3048]/15 bg-[#F4F7FA] px-2.5 py-1 text-[11px] font-semibold text-[#0B3048]"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-[#0E5468]" />
                                {branch}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                              Unassigned
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-lg bg-[#0B3048]/6 px-2 py-0.5 font-semibold text-[#0B3048]">
                            {cat.vehicleType}
                          </span>
                          <span className="rounded-lg border border-[#0B3048]/10 bg-white px-2 py-0.5 font-medium text-[#0B3048]/75">
                            {cat.seats} seats
                          </span>
                          <span className="rounded-lg border border-[#0B3048]/10 bg-white px-2 py-0.5 font-medium text-[#0B3048]/75">
                            {cat.transmission}
                          </span>
                          <span className="rounded-lg border border-[#0B3048]/10 bg-white px-2 py-0.5 font-medium text-[#0B3048]/75">
                            {cat.fuelType}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-center">
                        {cat.vehicleCount > 0 ? (
                          <Link
                            href={`/admin/vehicles?category=${cat.slug}`}
                            className="inline-flex h-7 min-w-8 items-center justify-center rounded-full bg-[#0B3048]/8 px-2.5 text-xs font-bold tabular-nums text-[#0B3048] transition-colors hover:bg-[#0B3048] hover:text-[#B9F12F]"
                          >
                            {cat.vehicleCount}
                          </Link>
                        ) : (
                          <span className="inline-flex h-7 min-w-8 items-center justify-center rounded-full bg-[#F4F7FA] px-2.5 text-xs font-medium tabular-nums text-[#0B3048]/40">
                            0
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-right">
                        <span className="font-display text-[13px] font-bold tabular-nums text-[#0B3048]">
                          {formatNZD(cat.defaultDailyRate)}
                        </span>
                        <span className="block text-[10px] font-medium text-[#0B3048]/45">
                          per day
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setDrawer({ kind: "edit", category: cat });
                            }}
                            className="inline-flex h-8 items-center rounded-full bg-[#0B3048] px-3.5 text-[11px] font-bold text-[#B9F12F] shadow-2xs transition-all hover:opacity-90"
                          >
                            Edit
                          </button>
                          <a
                            href={`${baseUrl}/fleet/${cat.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center rounded-full border border-[#0B3048]/15 bg-white px-3 text-[11px] font-semibold text-[#0B3048] transition-colors hover:border-[#0B3048]/40 hover:bg-[#F4F7FA]"
                          >
                            View &rarr;
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setDeleteTarget(cat);
                            }}
                            className="inline-flex h-8 items-center rounded-full border border-rose-200 bg-rose-50/70 px-3 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#0B3048]/10 bg-[#F4F7FA] px-5 py-3 text-xs text-[#0B3048]/70">
          <span>
            Showing <strong className="font-semibold text-[#0B3048] tabular-nums">{displayedCategories.length}</strong>{" "}
            {displayedCategories.length === 1 ? "category" : "categories"} in{" "}
            <span className="font-semibold text-[#0B3048]">{tab}</span>
          </span>
          <span className="tabular-nums">
            Total vehicles:{" "}
            <strong className="font-semibold text-[#0B3048]">
              {displayedCategories.reduce((sum, c) => sum + (c.vehicleCount ?? 0), 0)}
            </strong>
          </span>
        </div>
      </div>

      {drawer.kind !== "closed" && (
        <CategoryDrawer
          mode={drawer}
          tags={tags}
          locations={locations}
          onClose={() => setDrawer({ kind: "closed" })}
          onSaved={(msg) => {
            setDrawer({ kind: "closed" });
            setNotice(msg);
            router.refresh();
          }}
        />
      )}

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
            setNotice("Category deleted.");
            router.refresh();
          });
        }}
      />
    </div>
  );
}
