import {
    CreateBucketCommand,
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
    downloadUrl(key: string, expiresIn: number): Promise<string>;
    exists(key: string): Promise<boolean>;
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
    downloadUrl(key, expiresIn) {
        return getSignedUrl(s3().signer, new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }), {
            expiresIn,
        });
    },
    async exists(key) {
        try {
            await s3().client.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
            return true;
        } catch (error) {
            if (statusOf(error) === 404) return false;
            throw error;
        }
    },
    async put(key, body, contentType) {
        await s3().client.send(
            new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
        );
    },
};
