import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { PageShell } from "@/components/common/PageShell";
import { DocumentCard } from "@/components/common/DocumentCard";
import { Seo } from "@/components/seo/Seo";
import { safeguardingDocuments } from "@/data/safeguardingDocuments";
import { fetchSafeguardingDocs } from "@/features/safeguarding/safeguarding.service";

export function SafeguardingPage() {
  // Documents added later through Admin → Safeguarding. If the server is unreachable, the five official ones still show.
  const { data: uploaded = [] } = useQuery({
    queryKey: ["public-safeguarding"],
    queryFn: ({ signal }) => fetchSafeguardingDocs(signal),
    retry: 1,
  });

  return (
    <>
      <Seo
        title="Safeguarding Policy and Forms"
        description="Approved safeguarding policy, annexure forms and other safeguarding documents of JMJ Hyderabad Province."
        path="/ministries/safeguarding"
      />
      <PageHeader
        eyebrow="Mission"
        title="Safeguarding"
        description="Access the approved safeguarding policy and accompanying annexure forms."
        breadcrumbs={[{ label: "Mission", href: "/ministries/education" }]}
      />
      <PageShell>
        <p className="text-muted" style={{ maxWidth: 760 }}>
          All documents are available to view or download as PDFs. These are the documents supplied by the
          Province for publication; their content has not been changed.
        </p>
        <p className="text-muted" style={{ maxWidth: 760 }}>
          Safeguarding is a responsibility shared throughout the Congregation. For the wider Congregation's guidance,
          see its <a href="https://congregationjmj.org/safeguarding" target="_blank" rel="noopener noreferrer">Safeguarding information</a>.
          The policy and forms below are the Hyderabad Province's own published resources.
        </p>
        <h2 className="visually-hidden">Safeguarding documents</h2>
        <ul className="reset-list grid grid--2">
          {safeguardingDocuments.map((document) => (
            <li key={document.file}>
              <DocumentCard title={document.title} file={document.file} bytes={document.bytes} description={document.description} thumbnail={document.thumbnail} />
            </li>
          ))}
          {uploaded.map((document) => (
            <li key={document.key}>
              <DocumentCard title={document.title} file={document.file} bytes={document.bytes} description={document.description} thumbnail={document.thumbnail} downloadName={document.downloadName} />
            </li>
          ))}
        </ul>
        <p className="small text-muted" style={{ marginTop: 20 }}>
          For more Province resources, visit <Link to="/publications">Publications</Link>.
        </p>
      </PageShell>
    </>
  );
}
