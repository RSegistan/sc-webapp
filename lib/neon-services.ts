import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getDb } from "./db";
import { user } from "./db/auth-schema";
import { invitations } from "./db/rsvp-schema";
import { getNeonStorageEnv } from "./env";

export async function verifyNeonServices() {
  await getDb().transaction(async (tx) => {
    await tx.select({ id: invitations.id, revision: invitations.editRevision }).from(invitations).limit(0);
    await tx.select({ id: user.id }).from(user).limit(0);
  });
  console.log("Postgres check passed: Drizzle transaction can read the invitation and auth schemas.");

  const env = getNeonStorageEnv();
  const client = new S3Client({
    endpoint: env.AWS_ENDPOINT_URL_S3,
    region: env.AWS_REGION,
    credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const body = randomUUID();
  const object = { Bucket: "uploads", Key: `service-checks/${body}.txt` };

  try {
    await client.send(new PutObjectCommand({ ...object, Body: body, ContentType: "text/plain" }), {
      abortSignal: AbortSignal.timeout(20_000),
    });
    const response = await client.send(new GetObjectCommand(object), { abortSignal: AbortSignal.timeout(20_000) });
    if ((await response.Body?.transformToString()) !== body) {
      throw new Error("Neon Object Storage returned unexpected content.");
    }
  } finally {
    try {
      await client.send(new DeleteObjectCommand(object), { abortSignal: AbortSignal.timeout(20_000) });
    } finally {
      client.destroy();
    }
  }
  console.log("Object Storage check passed: uploaded, read back, and deleted a temporary object in uploads.");
}
