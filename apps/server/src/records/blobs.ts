/**
 * Storage for photos and videos, addressed by their SHA-256 hash.
 * Two real implementations: a directory on disk and an S3 compatible bucket.
 * The memory one is for tests.
 */
import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { S3Config } from '../config.js';

export interface ByteRange {
  start: number;
  /** Inclusive. */
  end: number;
}

export interface BlobStore {
  readonly kind: string;
  put(hash: string, bytes: Uint8Array, mimeType: string): Promise<void>;
  /** Whole file or a range, as a web stream. Null when missing. */
  get(hash: string, range?: ByteRange): Promise<ReadableStream<Uint8Array> | null>;
  has(hash: string): Promise<boolean>;
  delete(hash: string): Promise<void>;
}

function assertHash(hash: string) {
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('Neplatný otisk souboru.');
}

export class DiskBlobStore implements BlobStore {
  readonly kind = 'disk';
  constructor(private readonly dir: string) {}

  private path(hash: string) {
    assertHash(hash);
    return join(this.dir, hash.slice(0, 2), hash);
  }

  async put(hash: string, bytes: Uint8Array): Promise<void> {
    const target = this.path(hash);
    await mkdir(join(this.dir, hash.slice(0, 2)), { recursive: true });
    const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temp, bytes);
    await rename(temp, target);
  }

  async get(hash: string, range?: ByteRange): Promise<ReadableStream<Uint8Array> | null> {
    if (!(await this.has(hash))) return null;
    const stream = createReadStream(
      this.path(hash),
      range ? { start: range.start, end: range.end } : {},
    );
    return Readable.toWeb(stream) as ReadableStream<Uint8Array>;
  }

  async has(hash: string): Promise<boolean> {
    try {
      return (await stat(this.path(hash))).isFile();
    } catch {
      return false;
    }
  }

  async delete(hash: string): Promise<void> {
    await rm(this.path(hash), { force: true });
  }
}

export class S3BlobStore implements BlobStore {
  readonly kind = 's3';
  private readonly client: S3Client;

  constructor(
    private readonly config: S3Config,
    client?: S3Client,
  ) {
    this.client =
      client ??
      new S3Client({
        region: config.region,
        endpoint: config.endpoint,
        forcePathStyle: config.forcePathStyle,
        credentials:
          config.accessKeyId && config.secretAccessKey
            ? { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
            : undefined,
      });
  }

  private key(hash: string) {
    assertHash(hash);
    return `${this.config.prefix}${hash}`;
  }

  async put(hash: string, bytes: Uint8Array, mimeType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: this.key(hash),
        Body: bytes,
        ContentType: mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  async get(hash: string, range?: ByteRange): Promise<ReadableStream<Uint8Array> | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: this.key(hash),
          Range: range ? `bytes=${range.start}-${range.end}` : undefined,
        }),
      );
      return result.Body
        ? (result.Body.transformToWebStream() as ReadableStream<Uint8Array>)
        : null;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async has(hash: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.config.bucket, Key: this.key(hash) }),
      );
      return true;
    } catch (error) {
      if (isNotFound(error)) return false;
      throw error;
    }
  }

  async delete(hash: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.config.bucket, Key: this.key(hash) }),
    );
  }
}

function isNotFound(error: unknown): boolean {
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === 'NoSuchKey' || e?.name === 'NotFound' || e?.$metadata?.httpStatusCode === 404;
}

export class MemoryBlobStore implements BlobStore {
  readonly kind = 'memory';
  readonly files = new Map<string, Uint8Array>();

  async put(hash: string, bytes: Uint8Array): Promise<void> {
    assertHash(hash);
    this.files.set(hash, bytes.slice());
  }

  async get(hash: string, range?: ByteRange): Promise<ReadableStream<Uint8Array> | null> {
    const bytes = this.files.get(hash);
    if (!bytes) return null;
    const part = range ? bytes.slice(range.start, range.end + 1) : bytes;
    return new ReadableStream({
      start(controller) {
        controller.enqueue(part);
        controller.close();
      },
    });
  }

  async has(hash: string): Promise<boolean> {
    return this.files.has(hash);
  }

  async delete(hash: string): Promise<void> {
    this.files.delete(hash);
  }
}
