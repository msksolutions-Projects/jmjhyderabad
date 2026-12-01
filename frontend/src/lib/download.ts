import type { MouseEvent } from "react";

const fromOtherSite = (url: string) => {
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
};

/**
 * Click handler for a "Download" link. Browsers ignore the `download` attribute for files on another site
 * (e.g. PDFs added through the admin, which are stored on Cloudinary) and simply open them. For those,
 * fetch the file and save it under `name`; if that is not possible, open it in a new tab.
 * Files on this website are left to the browser's normal download.
 */
export async function downloadFile(event: MouseEvent<HTMLAnchorElement>, file: string, name: string) {
  if (!fromOtherSite(file)) return;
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
