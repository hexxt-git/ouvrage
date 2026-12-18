import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FileInput, FileInputDropzone, FileInputTrigger } from "@ui-sdk/react/file-input";
import { buttonClass } from "@ouvrage/ui/button";
import { useTRPC } from "@/trpc";

/** Files go straight from the browser to storage on a presigned link; the API never holds the bytes. */
export function UploadPanel() {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [uploaded, setUploaded] = useState<{ name: string; url: string }[]>([]);
    const [failed, setFailed] = useState(false);
    const createUpload = useMutation(trpc.files.createUpload.mutationOptions());

    async function upload(file: File) {
        setFailed(false);
        try {
            const contentType = file.type || "application/octet-stream";
            const { key, url } = await createUpload.mutateAsync({
                name: file.name,
                contentType,
                size: file.size,
            });
            const response = await fetch(url, {
                method: "PUT",
                body: file,
                headers: { "Content-Type": contentType },
            });
            if (!response.ok) throw new Error(`upload: HTTP ${response.status}`);
            const link = await queryClient.fetchQuery(trpc.files.downloadUrl.queryOptions({ key }));
            setUploaded((current) => [...current, { name: file.name, url: link.url }]);
        } catch {
            setFailed(true);
        }
    }

    return (
        <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
            <h2 className="font-semibold">{t("files.title")}</h2>
            <FileInput
                value={[]}
                onValueChange={(_, details) => {
                    for (const file of details.added) void upload(file);
                }}
            >
                <FileInputDropzone className="flex flex-col items-center gap-2 rounded-control border border-dashed border-line p-4 data-dragging:border-brand">
                    <FileInputTrigger className={buttonClass("secondary")}>
                        {t("files.upload")}
                    </FileInputTrigger>
                </FileInputDropzone>
            </FileInput>
            {failed && (
                <p role="alert" className="text-sm text-danger">
                    {t("files.failed")}
                </p>
            )}
            <ul className="flex flex-col gap-1 text-sm">
                {uploaded.map((file) => (
                    <li key={file.url}>
                        <a className="text-brand underline" href={file.url} target="_blank" rel="noreferrer">
                            {t("files.uploaded", { name: file.name })}
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );
}
