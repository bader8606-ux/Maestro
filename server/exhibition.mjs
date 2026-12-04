import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import {
  exhibitionPlacementUpdateSchema,
  parseExhibitionFields,
} from "../supabase/functions/maestro-api/exhibition-validation.mjs";

function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

function publicAsset(row) {
  const url = "/api/exhibition/files/" + row.id;
  return {
    id: row.id,
    seriesId: row.family_id,
    kind: row.kind,
    title: row.title,
    group: row.asset_group,
    sourceDate: row.source_date,
    approval: row.approval,
    version: row.version,
    revision: row.revision,
    current: Boolean(row.current),
    createdAt: row.created_at,
    filename: row.filename,
    mime: row.mime,
    size: row.size,
    url,
    previewUrl: row.preview_file ? url + "?preview=1" : null,
    placements: JSON.parse(row.placements),
  };
}

export function registerExhibitionRoutes(
  app,
  { db, edit, upload, uploadDir, saveFile, writeFile },
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS exhibition_assets (
      id TEXT PRIMARY KEY,
      family_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      asset_group TEXT NOT NULL,
      source_date TEXT NOT NULL,
      approval TEXT NOT NULL,
      version INTEGER NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      current INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL,
      file TEXT NOT NULL,
      preview_file TEXT,
      preview_mime TEXT,
      placements TEXT NOT NULL,
      UNIQUE (family_id, version)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS exhibition_current
      ON exhibition_assets (family_id) WHERE current = 1;
    CREATE UNIQUE INDEX IF NOT EXISTS exhibition_current_floor_plan
      ON exhibition_assets (kind) WHERE current = 1 AND kind = 'floor-plan';
    CREATE UNIQUE INDEX IF NOT EXISTS exhibition_current_guide
      ON exhibition_assets (lower(asset_group))
      WHERE current = 1 AND kind = 'booth-design' AND asset_group != '';
  `);
  const fileFields = upload.fields([
    { name: "file", maxCount: 1 },
    { name: "preview", maxCount: 1 },
  ]);
  const findAsset = db.prepare("SELECT * FROM exhibition_assets WHERE id = ?");
  const findSponsor = db.prepare("SELECT id FROM sponsors WHERE id = ?");
  const findCurrentPlan = db.prepare(
    "SELECT id FROM exhibition_assets WHERE kind = 'floor-plan' AND current = 1",
  );
  const findCurrentGuide = db.prepare(`
    SELECT id FROM exhibition_assets
    WHERE current = 1 AND kind = 'booth-design' AND lower(asset_group) = lower(?)
  `);
  const listAssets = db.prepare(
    "SELECT * FROM exhibition_assets ORDER BY created_at DESC, version DESC, id",
  );
  const addAsset = db.prepare(`
    INSERT INTO exhibition_assets (
      id, family_id, kind, title, asset_group, source_date, approval, version,
      created_at, filename, mime, size, file, preview_file, preview_mime, placements
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  const retireAsset = db.prepare(
    "UPDATE exhibition_assets SET current = 0 WHERE id = ?",
  );
  const savePlacements = db.prepare(
    "UPDATE exhibition_assets SET placements = ?, revision = revision + 1 WHERE id = ?",
  );
  const result = () => ({ assets: listAssets.all().map(publicAsset) });

  function currentAsset(id, revision) {
    const asset = findAsset.get(id);
    if (!asset) throw failure(404, "Exhibition file not found.");
    if (!asset.current || asset.revision !== revision)
      throw failure(
        409,
        "This exhibition file changed. Refresh before saving.",
      );
    return asset;
  }

  function checkPlacements(placements) {
    for (const pin of placements) {
      if (!findSponsor.get(pin.sponsorId))
        throw failure(400, "Place only sponsors that exist in the workspace.");
    }
  }

  function saveVersion(req, res, replacement = false) {
    const input = parseExhibitionFields(req.body || {}, { replacement });
    const original = req.files?.file?.[0];
    const preview = req.files?.preview?.[0];
    if (!original) throw failure(400, "Select an exhibition file.");
    const source = saveFile(original);
    const previewMeta = preview ? saveFile(preview) : null;
    if (input.kind === "render" && !source.mime.startsWith("image/"))
      throw failure(400, "Renders must be PNG, JPEG or WebP images.");
    if (
      previewMeta &&
      (input.kind === "render" || !previewMeta.mime.startsWith("image/"))
    )
      throw failure(
        400,
        "Only floor plans and booth designs can have an additional image preview.",
      );
    if (
      input.kind === "floor-plan" &&
      source.mime === "application/pdf" &&
      !previewMeta
    )
      throw failure(400, "Upload a map image alongside a PDF floor plan.");

    const id = randomUUID();
    db.exec("BEGIN IMMEDIATE");
    try {
      const previous = replacement
        ? currentAsset(req.params.id, input.revision)
        : null;
      if (previous && previous.kind !== input.kind)
        throw failure(
          400,
          "A replacement must keep the same exhibition file type.",
        );
      if (!previous && input.kind === "floor-plan" && findCurrentPlan.get())
        throw failure(
          409,
          "Replace the current floor plan to publish a newer version.",
        );
      if (input.kind === "booth-design" && input.group) {
        const matching = findCurrentGuide.get(input.group);
        if (matching && matching.id !== previous?.id)
          throw failure(
            409,
            "Replace the current guide for this design group.",
          );
      }
      checkPlacements(input.placements);
      if (previous) retireAsset.run(previous.id);
      writeFile(source, original);
      if (previewMeta) writeFile(previewMeta, preview);
      addAsset.run(
        id,
        previous?.family_id || id,
        input.kind,
        input.title,
        input.group,
        input.sourceDate,
        input.approval,
        (previous?.version || 0) + 1,
        new Date().toISOString(),
        source.name,
        source.mime,
        source.size,
        source.file,
        previewMeta?.file || null,
        previewMeta?.mime || null,
        JSON.stringify(input.placements),
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      rmSync(path.join(uploadDir, source.file), { force: true });
      if (previewMeta)
        rmSync(path.join(uploadDir, previewMeta.file), { force: true });
      throw error;
    }
    res.status(201).json(result());
  }

  app.get("/api/exhibition", (req, res) => res.json(result()));
  app.get("/api/exhibition/files/:id", (req, res) => {
    const asset = findAsset.get(req.params.id);
    const preview = req.query.preview === "1";
    const requested = preview ? asset?.preview_file : asset?.file;
    if (!requested) throw failure(404, "Exhibition file not found.");
    if (!preview && req.query.download === "1") res.attachment(asset.filename);
    else if (!preview)
      res.set(
        "Content-Disposition",
        "inline; filename*=UTF-8''" + encodeURIComponent(asset.filename),
      );
    res.type(preview ? asset.preview_mime : asset.mime);
    res.sendFile(path.join(uploadDir, requested));
  });
  app.post("/api/exhibition", edit, fileFields, (req, res) =>
    saveVersion(req, res),
  );
  app.post("/api/exhibition/:id/replace", edit, fileFields, (req, res) =>
    saveVersion(req, res, true),
  );
  app.put("/api/exhibition/:id/placements", edit, (req, res) => {
    const { revision, placements } = exhibitionPlacementUpdateSchema.parse(
      req.body,
    );
    db.exec("BEGIN IMMEDIATE");
    try {
      const asset = currentAsset(req.params.id, revision);
      if (asset.kind !== "floor-plan")
        throw failure(400, "Only floor plans can have sponsor placements.");
      checkPlacements(placements);
      savePlacements.run(JSON.stringify(placements), asset.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    res.json(result());
  });
}
