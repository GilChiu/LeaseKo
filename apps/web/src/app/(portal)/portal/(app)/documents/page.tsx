import { DocumentList } from "./_components/document-list";

export default function PortalDocumentsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Documents</h1>
        <p className="text-sm text-slate-500 mt-1">
          Lease documents your landlord has shared with you.
        </p>
      </div>
      <DocumentList />
    </div>
  );
}
