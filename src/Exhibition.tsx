import { useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent } from "react";
import {
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Image,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { api, attachmentUrl } from "./api";
import "./exhibition.css";

type Kind = "floor-plan" | "booth-design" | "render";
type View = Kind;
type Placement = {
  sponsorId: string;
  x: number;
  y: number;
  designGroup: string;
};
type Asset = {
  id: string;
  seriesId: string;
  kind: Kind;
  title: string;
  group: string;
  sourceDate: string;
  approval: "preliminary" | "approved";
  version: number;
  revision: number;
  current: boolean;
  createdAt: string;
  filename: string;
  mime: string;
  size: number;
  url: string;
  previewUrl: string | null;
  placements: Placement[];
};
type Library = { assets: Asset[] };
type Sponsor = {
  id: string;
  name: string;
  boothSize?: string;
  boothLocation?: string;
};
type UploadMode = { kind: Kind; previous?: Asset };
type PinDraft = { plan: Asset; placements: Placement[] };
const views: { id: View; label: string }[] = [
  { id: "floor-plan", label: "Floor plan" },
  { id: "booth-design", label: "Booth designs" },
  { id: "render", label: "Renders" },
];
const itemNames: Record<Kind, string> = {
  "floor-plan": "floor plan",
  "booth-design": "booth design",
  render: "render",
};
const images = "image/jpeg,image/png,image/webp";
const displayDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Riyadh",
});
function dateLabel(value: string) {
  return value ? displayDate.format(new Date(value)) : "Source date not set";
}
function downloadUrl(asset: Asset) {
  if (asset.url.startsWith("/")) {
    const url = new URL(asset.url, window.location.origin);
    url.searchParams.set("download", "1");
    return url.pathname + url.search;
  }
  return attachmentUrl(
    { id: asset.id, name: asset.filename, url: asset.url },
    true,
  );
}

function FileDetails({
  asset,
  assets,
  editable,
  onReplace,
}: {
  asset: Asset;
  assets: Asset[];
  editable: boolean;
  onReplace: () => void;
}) {
  const history = assets
    .filter((item) => item.seriesId === asset.seriesId && !item.current)
    .sort((a, b) => b.version - a.version);
  return (
    <div className="expo-file-details">
      <div className="expo-file-meta">
        <span>{dateLabel(asset.sourceDate)}</span>
        <span>Version {asset.version}</span>
        <span
          className={
            "badge " + (asset.approval === "approved" ? "green" : "amber")
          }
        >
          {asset.approval === "approved" ? "Approved" : "Preliminary"}
        </span>
      </div>
      <div className="expo-actions">
        <a
          className="secondary"
          href={asset.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={15} /> Open original
        </a>
        <a
          className="secondary"
          href={downloadUrl(asset)}
          download={asset.filename}
        >
          <Download size={15} /> Download
        </a>
        {editable && (
          <button type="button" className="secondary" onClick={onReplace}>
            <Upload size={15} /> Replace file
          </button>
        )}
      </div>
      {history.length > 0 && (
        <details className="expo-history">
          <summary>Version history ({history.length})</summary>
          <ul>
            {history.map((item) => (
              <li key={item.id}>
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  Version {item.version} · {dateLabel(item.sourceDate)} ·{" "}
                  {item.filename}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
function UploadForm({
  mode,
  close,
  saved,
}: {
  mode: UploadMode;
  close: () => void;
  saved: (library: Library) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [selectedTogether, setSelectedTogether] = useState(false);
  const [preview, setPreview] = useState<File>();
  const [title, setTitle] = useState(mode.previous?.title ?? "");
  const [group, setGroup] = useState(mode.previous?.group ?? "");
  const [date, setDate] = useState("");
  const [approval, setApproval] = useState<Asset["approval"]>("preliminary");
  const [keepPins, setKeepPins] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const batch = !mode.previous && mode.kind !== "floor-plan";
  const several = batch && selectedTogether;
  const canPreview = mode.kind !== "render";
  const pdfPlan =
    mode.kind === "floor-plan" &&
    files.some(
      (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name),
    );
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!files.length || progress) return;
    setError("");
    let i = 0;
    try {
      while (i < files.length) {
        const file = files[i];
        setProgress(
          files.length > 1
            ? `Uploading ${i + 1} of ${files.length}…`
            : "Uploading…",
        );
        const data = new FormData();
        data.set("file", file);
        if (preview && !several) data.set("preview", preview);
        const filenameTitle = file.name.replace(/\.[^.]+$/, "").slice(0, 160);
        const assetTitle = several
          ? filenameTitle
          : title.trim() || filenameTitle;
        const assetGroup =
          mode.kind === "booth-design"
            ? ((!several && group.trim()) || assetTitle).slice(0, 100)
            : group.trim();
        data.set("kind", mode.kind);
        data.set("title", assetTitle);
        data.set("group", assetGroup);
        data.set("sourceDate", date);
        data.set("approval", approval);
        if (mode.previous) {
          data.set("revision", String(mode.previous.revision));
          if (keepPins)
            data.set("placements", JSON.stringify(mode.previous.placements));
        }
        const library = await api<Library>(
          mode.previous
            ? `/exhibition/${mode.previous.id}/replace`
            : "/exhibition",
          "POST",
          data,
        );
        saved(library);
        i++;
      }
      close();
    } catch (err) {
      setFiles(files.slice(i));
      setError((i ? `${i} file(s) saved. ` : "") + (err as Error).message);
    } finally {
      setProgress("");
    }
  };
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  return (
    <form
      className="expo-form"
      aria-label={
        mode.previous ? "Replace exhibition file" : "Add exhibition file"
      }
      onSubmit={submit}
    >
      <div className="expo-toolbar">
        <h3>
          {mode.previous ? "Replace" : "Add"} {itemNames[mode.kind]}
        </h3>
        <button
          className="secondary"
          type="button"
          disabled={!!progress}
          onClick={close}
        >
          <X size={15} /> Cancel
        </button>
      </div>
      {mode.previous && <p>The previous file stays in version history.</p>}
      {several && (
        <p>
          Each file uses its filename as its title
          {mode.kind === "booth-design" ? " and design group" : ""}.
        </p>
      )}
      <fieldset disabled={!!progress}>
        <div className="expo-form-fields">
          <label className="field">
            <span>Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required={!batch}
              disabled={several}
              maxLength={160}
              placeholder={batch ? "Use file name if blank" : undefined}
            />
          </label>
          <label className="field">
            <span>
              {mode.kind === "booth-design" ? "Design group" : "Group"}
            </span>
            <input
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              disabled={several && mode.kind === "booth-design"}
              maxLength={100}
              placeholder={mode.kind === "render" ? "e.g. Stage" : undefined}
            />
          </label>
          <label className="field">
            <span>Source date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Approval</span>
            <select
              value={approval}
              onChange={(e) => setApproval(e.target.value as Asset["approval"])}
            >
              <option value="preliminary">Preliminary</option>
              <option value="approved">Approved</option>
            </select>
          </label>
          <label className="field">
            <span>{batch ? "Original files" : "Original file"}</span>
            <input
              ref={inputRef}
              type="file"
              accept={images + (canPreview ? ",application/pdf" : "")}
              multiple={batch}
              onChange={(e) => {
                const selected = Array.from(e.currentTarget.files ?? []);
                setFiles(selected);
                setSelectedTogether(selected.length > 1);
              }}
            />
            <small>
              {files.length
                ? files.map((file) => file.name).join(" · ")
                : "Up to 10 MB per file"}
            </small>
          </label>
          {canPreview && !several && (
            <label className="field">
              <span>
                Preview image{pdfPlan ? " (required for PDF)" : " (optional)"}
              </span>
              <input
                type="file"
                accept={images}
                required={pdfPlan}
                onChange={(e) => setPreview(e.currentTarget.files?.[0])}
              />
              {mode.kind === "floor-plan" && (
                <small>
                  Use an image of the same layout as the original plan.
                </small>
              )}
            </label>
          )}
        </div>
        {mode.previous?.kind === "floor-plan" &&
          mode.previous.placements.length > 0 && (
            <label className="expo-checkbox">
              <input
                type="checkbox"
                checked={keepPins}
                onChange={(e) => setKeepPins(e.target.checked)}
              />
              Keep booth positions if the new preview uses the same layout
            </label>
          )}
      </fieldset>
      {error && (
        <p className="expo-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="primary"
        type="submit"
        disabled={!files.length || !!progress || (pdfPlan && !preview)}
      >
        {progress || (mode.previous ? "Save new version" : "Upload files")}
      </button>
    </form>
  );
}

export default function Exhibition({
  sponsors,
  editable,
}: {
  sponsors: Sponsor[];
  editable: boolean;
}) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<View>("floor-plan");
  const [selectedSponsor, setSelectedSponsor] = useState("");
  const [selectedDesign, setSelectedDesign] = useState("");
  const [selectedRender, setSelectedRender] = useState("");
  const [renderGroup, setRenderGroup] = useState("");
  const [upload, setUpload] = useState<UploadMode | null>(null);
  const [pins, setPins] = useState<PinDraft | null>(null);
  const [pinSponsor, setPinSponsor] = useState("");
  const [pinGroup, setPinGroup] = useState("");
  const [pinX, setPinX] = useState("");
  const [pinY, setPinY] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinBusy, setPinBusy] = useState(false);

  function refresh() {
    setLoading(true);
    setLoadError("");
    api<Library>("/exhibition")
      .then(({ assets: records }) => setAssets(records))
      .catch((err: Error) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }
  useEffect(refresh, []);
  const current = assets.filter((item) => item.current);
  const plan = current.find((item) => item.kind === "floor-plan");
  const guides = current.filter((item) => item.kind === "booth-design");
  const allRenders = current.filter((item) => item.kind === "render");
  const groups = Array.from(
    new Set(allRenders.map((item) => item.group).filter(Boolean)),
  );
  const renders = allRenders.filter(
    (item) => !renderGroup || item.group === renderGroup,
  );
  const design = guides.find((item) => item.id === selectedDesign) ?? guides[0];
  const render =
    renders.find((item) => item.id === selectedRender) ?? renders[0];
  const visiblePins = (pins?.placements ?? plan?.placements ?? []).filter(
    (point) => sponsors.some((sponsor) => sponsor.id === point.sponsorId),
  );
  const chosenPin =
    visiblePins.find((point) => point.sponsorId === selectedSponsor) ??
    visiblePins[0];
  const chosenSponsor = sponsors.find(
    (sponsor) => sponsor.id === chosenPin?.sponsorId,
  );
  const linkedGuide = guides.find(
    (item) => item.group && item.group === chosenPin?.designGroup,
  );
  const mapImage =
    plan && (plan.previewUrl || (plan.mime.startsWith("image/") && plan.url));

  function selectPinSponsor(id: string, list: Placement[]) {
    const point = list.find((item) => item.sponsorId === id);
    setPinSponsor(id);
    setPinGroup(point?.designGroup ?? "");
    setPinX(point ? String(Number((point.x * 100).toFixed(2))) : "");
    setPinY(point ? String(Number((point.y * 100).toFixed(2))) : "");
    setPinError("");
  }
  function startPins() {
    if (!plan) return;
    const placements = plan.placements.filter((point) =>
      sponsors.some((sponsor) => sponsor.id === point.sponsorId),
    );
    setPins({ plan, placements });
    selectPinSponsor(chosenSponsor?.id || sponsors[0]?.id || "", placements);
  }
  function setPoint(x: number, y: number) {
    if (
      !pins ||
      !pinSponsor ||
      ![x, y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
    ) {
      setPinError("Select a sponsor and enter a position between 0 and 100%.");
      return;
    }
    const next = { sponsorId: pinSponsor, x, y, designGroup: pinGroup };
    setPins({
      ...pins,
      placements: [
        ...pins.placements.filter((item) => item.sponsorId !== pinSponsor),
        next,
      ],
    });
    setPinX(String(Number((x * 100).toFixed(2))));
    setPinY(String(Number((y * 100).toFixed(2))));
    setPinError("");
  }
  function clickPlan(event: MouseEvent<HTMLButtonElement>) {
    if (!pins || pinBusy) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setPoint(
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
    );
  }
  async function savePins() {
    if (!pins || pinBusy) return;
    setPinBusy(true);
    setPinError("");
    try {
      const result = await api<Library>(
        `/exhibition/${pins.plan.id}/placements`,
        "PUT",
        {
          revision: pins.plan.revision,
          placements: pins.placements,
        },
      );
      setAssets(result.assets);
      setPins(null);
    } catch (err) {
      setPinError((err as Error).message);
    } finally {
      setPinBusy(false);
    }
  }

  const empty = (type: Kind) => (
    <div className="expo-empty">
      {type === "floor-plan" ? <MapPin size={24} /> : <Image size={24} />}
      <p>
        {type === "floor-plan"
          ? "No floor plan uploaded."
          : `No ${type === "render" ? "renders" : "booth designs"} uploaded.`}
      </p>
      {editable && !upload && (
        <button
          type="button"
          className="primary"
          onClick={() => setUpload({ kind: type })}
        >
          <Plus size={15} /> Add {itemNames[type]}
        </button>
      )}
    </div>
  );
  const fileDetails = (asset: Asset) => (
    <FileDetails
      asset={asset}
      assets={assets}
      editable={editable && !pins && !upload}
      onReplace={() => setUpload({ kind: asset.kind, previous: asset })}
    />
  );
  return (
    <section className="exhibition" aria-labelledby="exhibition-title">
      <div className="expo-heading">
        <div>
          <h1 id="exhibition-title">Exhibition</h1>
          <p>Saudi Digital Exhibition</p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={refresh}
          disabled={loading || !!pins || !!upload}
        >
          <RefreshCw size={15} /> Refresh files
        </button>
      </div>
      <nav className="expo-tabs" aria-label="Exhibition views">
        {views.map((tab) => (
          <button
            type="button"
            key={tab.id}
            aria-pressed={tab.id === view}
            disabled={!!pins || !!upload}
            onClick={() => setView(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {loading ? (
        <p role="status">Loading exhibition files…</p>
      ) : loadError ? (
        <p className="expo-error" role="alert">
          {loadError}
        </p>
      ) : (
        <>
          {upload && (
            <UploadForm
              key={upload.previous?.id || upload.kind}
              mode={upload}
              close={() => setUpload(null)}
              saved={(library) => setAssets(library.assets)}
            />
          )}
          {view === "floor-plan" &&
            (plan ? (
              <div className="expo-panel">
                <div className="expo-toolbar">
                  <div>
                    <h2>{plan.title}</h2>
                    {fileDetails(plan)}
                  </div>
                  {editable && mapImage && !pins && !upload && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={startPins}
                    >
                      <Pencil size={15} /> Edit booth positions
                    </button>
                  )}
                </div>
                {mapImage && (
                  <div className="expo-plan-grid">
                    <div className="expo-map">
                      <img src={mapImage} alt="Exhibition floor plan" />
                      {pins && (
                        <button
                          type="button"
                          className="expo-map-target"
                          aria-label="Set pin on map"
                          onClick={clickPlan}
                          disabled={pinBusy}
                        />
                      )}
                      {visiblePins.map((point) => {
                        const sponsor = sponsors.find(
                          (item) => item.id === point.sponsorId,
                        );
                        const selected =
                          (pins ? pinSponsor : chosenPin?.sponsorId) ===
                          point.sponsorId;
                        return (
                          <button
                            key={point.sponsorId}
                            type="button"
                            className="expo-pin"
                            title={sponsor?.name}
                            aria-label={`Select ${sponsor?.name}`}
                            aria-pressed={selected}
                            style={{
                              left: `${point.x * 100}%`,
                              top: `${point.y * 100}%`,
                            }}
                            onClick={() =>
                              pins
                                ? selectPinSponsor(
                                    point.sponsorId,
                                    pins.placements,
                                  )
                                : setSelectedSponsor(point.sponsorId)
                            }
                          >
                            <MapPin size={18} aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                    {pins ? (
                      <div
                        className="expo-inspector"
                        aria-label="Booth position editor"
                      >
                        <h3>Booth positions</h3>
                        <p>
                          Select a sponsor, then click its position on the map
                          or enter coordinates.
                        </p>
                        <fieldset disabled={pinBusy}>
                          <label className="field">
                            <span>Sponsor</span>
                            <select
                              value={pinSponsor}
                              onChange={(e) =>
                                selectPinSponsor(
                                  e.target.value,
                                  pins.placements,
                                )
                              }
                            >
                              {sponsors.map((sponsor) => (
                                <option key={sponsor.id} value={sponsor.id}>
                                  {sponsor.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field">
                            <span>Design guide</span>
                            <select
                              value={pinGroup}
                              onChange={(e) => setPinGroup(e.target.value)}
                            >
                              <option value="">No guide linked</option>
                              {guides.map((guide) => (
                                <option key={guide.id} value={guide.group}>
                                  {guide.title}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="expo-position">
                            <label className="field">
                              <span>From left (%)</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                value={pinX}
                                onChange={(e) => setPinX(e.target.value)}
                              />
                            </label>
                            <label className="field">
                              <span>From top (%)</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                value={pinY}
                                onChange={(e) => setPinY(e.target.value)}
                              />
                            </label>
                          </div>
                          <div className="expo-actions">
                            <button
                              type="button"
                              className="secondary"
                              disabled={!pinX || !pinY}
                              onClick={() =>
                                setPoint(Number(pinX) / 100, Number(pinY) / 100)
                              }
                            >
                              Place pin
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              disabled={
                                !pins.placements.some(
                                  (point) => point.sponsorId === pinSponsor,
                                )
                              }
                              onClick={() => {
                                setPins({
                                  ...pins,
                                  placements: pins.placements.filter(
                                    (point) => point.sponsorId !== pinSponsor,
                                  ),
                                });
                                setPinX("");
                                setPinY("");
                              }}
                            >
                              Remove pin
                            </button>
                          </div>
                        </fieldset>
                        <div className="expo-actions">
                          <button
                            type="button"
                            className="primary"
                            disabled={pinBusy}
                            onClick={() => void savePins()}
                          >
                            {pinBusy ? "Saving…" : "Save positions"}
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            disabled={pinBusy}
                            onClick={() => setPins(null)}
                          >
                            Cancel
                          </button>
                        </div>
                        {pinError && (
                          <p role="alert" className="expo-error">
                            {pinError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="expo-inspector">
                        {visiblePins.length ? (
                          <>
                            <label className="field">
                              <span>Find a booth</span>
                              <select
                                value={chosenPin?.sponsorId ?? ""}
                                onChange={(e) =>
                                  setSelectedSponsor(e.target.value)
                                }
                              >
                                {visiblePins.map((point) => (
                                  <option
                                    key={point.sponsorId}
                                    value={point.sponsorId}
                                  >
                                    {
                                      sponsors.find(
                                        (item) => item.id === point.sponsorId,
                                      )?.name
                                    }
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div
                              className="expo-booth-summary"
                              aria-live="polite"
                            >
                              <h3>{chosenSponsor?.name}</h3>
                              {chosenSponsor?.boothLocation && (
                                <p>{chosenSponsor.boothLocation}</p>
                              )}
                              {chosenSponsor?.boothSize && (
                                <p className="expo-booth-size">
                                  {chosenSponsor.boothSize}
                                </p>
                              )}
                              {linkedGuide && (
                                <button
                                  type="button"
                                  className="primary"
                                  disabled={!!upload}
                                  onClick={() => {
                                    setSelectedDesign(linkedGuide.id);
                                    setView("booth-design");
                                  }}
                                >
                                  View booth design
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <p>No booth positions mapped to this version.</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              empty("floor-plan")
            ))}
          {view === "booth-design" &&
            (design ? (
              <div className="expo-panel">
                <div className="expo-toolbar">
                  <label className="field">
                    <span>Design guide</span>
                    <select
                      value={design.id}
                      disabled={!!upload}
                      onChange={(e) => setSelectedDesign(e.target.value)}
                    >
                      {guides.map((guide) => (
                        <option key={guide.id} value={guide.id}>
                          {guide.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {editable && !upload && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => setUpload({ kind: "booth-design" })}
                    >
                      <Plus size={15} /> Add booth design
                    </button>
                  )}
                </div>
                <div className="expo-design-grid">
                  {design.previewUrl || design.mime.startsWith("image/") ? (
                    <div className="expo-guide-image">
                      <img
                        src={design.previewUrl || design.url}
                        alt={design.title}
                      />
                    </div>
                  ) : (
                    <iframe
                      className="expo-guide-frame"
                      src={design.url}
                      title={design.title}
                    />
                  )}
                  <aside className="expo-inspector">
                    <FileText size={20} aria-hidden="true" />
                    <h3>{design.title}</h3>
                    {fileDetails(design)}
                  </aside>
                </div>
              </div>
            ) : (
              empty("booth-design")
            ))}
          {view === "render" &&
            (allRenders.length ? (
              <div className="expo-panel">
                <div className="expo-toolbar">
                  <label className="field">
                    <span>Render view</span>
                    <select
                      value={renderGroup}
                      disabled={!!upload}
                      onChange={(e) => setRenderGroup(e.target.value)}
                    >
                      <option value="">All views</option>
                      {groups.map((group) => (
                        <option key={group}>{group}</option>
                      ))}
                    </select>
                  </label>
                  {editable && !upload && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => setUpload({ kind: "render" })}
                    >
                      <FileImage size={16} /> Add renders
                    </button>
                  )}
                </div>
                {render && (
                  <>
                    <figure className="expo-render">
                      <img src={render.url} alt={render.title} />
                      <figcaption>
                        <h3>{render.title}</h3>
                        {fileDetails(render)}
                      </figcaption>
                    </figure>
                    <div
                      className="expo-render-grid"
                      aria-label="Render thumbnails"
                    >
                      {renders.map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          aria-pressed={item.id === render.id}
                          onClick={() => setSelectedRender(item.id)}
                          disabled={!!upload}
                        >
                          <img
                            src={item.url}
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                          <span>{item.title}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              empty("render")
            ))}
        </>
      )}
    </section>
  );
}
