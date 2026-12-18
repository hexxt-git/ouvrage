import {
    CreateBucketCommand,
    DeleteObjectCommand,
    GetObjectCommand,
    HeadBucketCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env, publicUrl } from "../env.js";

/**
 * RustFS speaks S3. The server reaches it at S3_ENDPOINT; browsers get links signed for
 * S3_PUBLIC_ENDPOINT (default PUBLIC_URL), whose /files/ path is proxied to it. The bucket is
 * `files`, so the path a link carries is the path the proxy forwards.
 */
const clientFor = (endpoint: string) =>
    new S3Client({
        region: env.S3_REGION,
        endpoint,
        forcePathStyle: true,
        credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    });

let clients: { client: S3Client; signer: S3Client } | undefined;
function s3() {
    clients ??= {
        client: clientFor(env.S3_ENDPOINT),
        signer: clientFor(env.S3_PUBLIC_ENDPOINT ?? publicUrl()),
    };
    return clients;
}

export type Storage = {
    ensureBucket(): Promise<void>;
    uploadUrl(key: string, contentType: string, expiresIn: number): Promise<string>;
    /** `as` decides the name and type it is served under, whatever it was stored as. */
    downloadUrl(key: string, expiresIn: number, as?: { name: string; mime: string }): Promise<string>;
    exists(key: string): Promise<boolean>;
    /** In bytes; null when there is no such file. */
    size(key: string): Promise<number | null>;
    get(key: string): Promise<Uint8Array>;
    remove(key: string): Promise<void>;
    put(key: string, body: Uint8Array, contentType: string): Promise<void>;
};

const statusOf = (error: unknown) =>
    (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;

export const storage: Storage = {
    async ensureBucket() {
        try {
            await s3().client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
        } catch (error) {
            if (statusOf(error) !== 404) throw error;
            await s3().client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
        }
    },
    uploadUrl(key, contentType, expiresIn) {
        return getSignedUrl(
            s3().signer,
            new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, ContentType: contentType }),
            { expiresIn },
        );
    },
    downloadUrl(key, expiresIn, as) {
        return getSignedUrl(
            s3().signer,
            new GetObjectCommand({
                Bucket: env.S3_BUCKET,
                Key: key,
                ...(as && {
                    ResponseContentType: as.mime,
                    ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(as.name)}`,
                }),
            }),
            { expiresIn },
        );
    },
    async exists(key) {
        return (await storage.size(key)) !== null;
    },
    async size(key) {
        try {
            const { ContentLength } = await s3().client.send(
                new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }),
            );
            return ContentLength ?? 0;
        } catch (error) {
            if (statusOf(error) === 404) return null;
            throw error;
        }
    },
    async get(key) {
        const { Body } = await s3().client.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
        return Body!.transformToByteArray();
    },
    async remove(key) {
        await s3().client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    },
    async put(key, body, contentType) {
        await s3().client.send(
            new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
        );
    },
};
