import { z } from "zod";

const label = (length) =>
  z
    .string()
    .trim()
    .max(length)
    .refine(
      (value) => !/[\u0000-\u001f\u007f]/.test(value),
      "Labels cannot contain control characters.",
    );

const date = z
  .string()
  .refine(
    (value) =>
      value === "" ||
      (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value),
    "Enter a valid date.",
  );

const revision = z.number().int().positive().max(2147483646);
const position = z.number().finite().min(0).max(1);

export const exhibitionPlacementSchema = z
  .object({
    sponsorId: z
      .string()
      .uuid()
      .transform((value) => value.toLowerCase()),
    x: position,
    y: position,
    designGroup: label(100).default(""),
  })
  .strict();

const placements = z
  .array(exhibitionPlacementSchema)
  .max(300)
  .refine(
    (pins) => new Set(pins.map((pin) => pin.sponsorId)).size === pins.length,
    "Place each sponsor only once on a floor plan.",
  );

const exhibitionFields = z.object({
  kind: z.enum(["floor-plan", "booth-design", "render"]),
  title: label(200).refine(
    (value) => value.length > 0,
    "Enter an asset title.",
  ),
  group: label(100).default(""),
  sourceDate: date.default(""),
  approval: z.enum(["preliminary", "approved"]),
});

const replacementRevision = z
  .string()
  .regex(/^[1-9]\d{0,9}$/)
  .transform(Number)
  .pipe(revision);
const placementField = z
  .string()
  .max(100000)
  .transform((value, context) => {
    if (value === "") return [];
    try {
      return JSON.parse(value);
    } catch {
      context.addIssue({
        code: "custom",
        message: "Enter a valid placement list.",
      });
      return z.NEVER;
    }
  })
  .pipe(placements);

export const exhibitionPlacementUpdateSchema = z
  .object({ revision, placements })
  .strict();

export function parseExhibitionFields(fields, { replacement = false } = {}) {
  const asset = exhibitionFields.parse(fields);
  const pins = placementField.parse(fields.placements ?? "");
  if (pins.length && asset.kind !== "floor-plan") {
    throw Object.assign(
      new Error("Only floor plans can have sponsor placements."),
      { status: 400 },
    );
  }
  return {
    ...asset,
    placements: pins,
    ...(replacement
      ? { revision: replacementRevision.parse(fields.revision) }
      : {}),
  };
}

export function parseExhibitionForm(form, options) {
  return parseExhibitionFields(Object.fromEntries(form), options);
}
