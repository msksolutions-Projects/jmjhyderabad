import type { MouseEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatBytes } from "@/features/publications/publications.service";

const fromOtherSite = (url: string) => {
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
};

/**
 * Browsers ignore the `download` attribute for files on another site (e.g. PDFs added through the admin,
 * which are stored on Cloudinary) and simply open them. Fetch such a file and save it instead;
 * if that is not possible, open it in a new tab.
 */
async function saveFromOtherSite(event: MouseEvent<HTMLAnchorElement>, file: string, name: string) {
  if (!fromOtherSite(file)) return; // files on this website download normally
  event.preventDefault();
  try {
    const response = await fetch(file);
    if (!response.ok) throw new Error(String(response.status));
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    window.open(file, "_blank", "noopener");
  }
}

/**
 * A downloadable PDF. With a `thumbnail` (an image of the first page) the card shows the page preview
 * beside the title (without the file-size chip); selecting the preview opens the PDF.
 */
export function DocumentCard({
  title,
  file,
  bytes,
  description,
  thumbnail,
  downloadName,
}: {
  title: string;
  file: string;
  bytes: number;
  description?: string;
  thumbnail?: string;
  /** File name to save as, e.g. "Annexure 5.pdf" (defaults to the title). */
  downloadName?: string;
}) {
  const saveAs = downloadName || `${title}.pdf`;
  return (
    <article className={thumbnail ? "card doc-card doc-card--thumb" : "card"}>
      <div className="card__body">
        {thumbnail ? (
          <div className="doc-card__layout">
            <a className="doc-card__thumb" href={file} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true">
              <img src={thumbnail} alt="" width={636} height={900} loading="lazy" decoding="async" />
            </a>
            <div className="doc-card__info">
              <h3>{title}</h3>
              {description && <p>{description}</p>}
            </div>
          </div>
        ) : (
          <>
            <div className="row row--between" style={{ marginBottom: 12 }}>
              <span className="card__icon" style={{ marginBottom: 0 }}>
                <Icon name="file" />
              </span>
              {bytes > 0 && <span className="chip chip--outline">PDF · {formatBytes(bytes)}</span>}
            </div>
            <h3>{title}</h3>
            {description && <p>{description}</p>}
          </>
        )}
      </div>
      <div className="card__foot">
        <a className="btn btn--sm" href={file} target="_blank" rel="noopener noreferrer" aria-label={`View ${title}`}>
          <Icon name="external" /> View
        </a>
        <a
          className="btn btn--sm btn--outline"
          href={file}
          download={saveAs}
          onClick={(event) => void saveFromOtherSite(event, file, saveAs)}
          aria-label={`Download ${title}`}
        >
          <Icon name="download" /> Download
        </a>
      </div>
    </article>
  );
}
