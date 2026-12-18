import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { CreateDocumentForm } from "@/components/documents/create-document-form";
import { DocumentList } from "@/components/documents/document-list";
import { DraftPanel } from "@/components/agent/draft-panel";
import { UploadPanel } from "@/components/files/upload-panel";

export const Route = createFileRoute("/_authed/documents")({
    loader: ({ context: { queryClient, trpc } }) =>
        queryClient.ensureQueryData(trpc.documents.list.queryOptions()),
    component: DocumentsPage,
});

function DocumentsPage() {
    const { t } = useTranslation();
    return (
        <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
            <section className="flex flex-col gap-4">
                <h1 className="text-xl font-semibold">{t("documents.title")}</h1>
                <DocumentList />
            </section>
            <aside className="flex flex-col gap-6">
                <CreateDocumentForm />
                <UploadPanel />
                <DraftPanel />
            </aside>
        </div>
    );
}
