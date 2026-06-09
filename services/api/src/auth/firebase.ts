import admin from "firebase-admin";
import type { FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";

let initialized = false;
function ensureAdmin(): boolean {
  if (initialized) return admin.apps.length > 0;
  initialized = true;
  if (config.firebase.projectId && config.firebase.clientEmail && config.firebase.privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: config.firebase.projectId,
        clientEmail: config.firebase.clientEmail,
        privateKey: config.firebase.privateKey,
      }),
    });
    return true;
  }
  return false;
}

export interface AuthedRequest extends FastifyRequest {
  userId: string;
  firebaseUid: string;
}

/**
 * Verify the Firebase ID token in the Authorization header, upsert the local
 * User, and attach userId/firebaseUid to the request.
 *
 * In dev with no Firebase creds and DEV_AUTH_BYPASS=true, the bearer token is
 * trusted verbatim as the uid so the app is testable without Firebase.
 */
export async function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) {
    await reply.code(401).send({ error: "Missing bearer token" });
    return;
  }

  let firebaseUid: string;
  let phone: string | undefined;

  const haveAdmin = ensureAdmin();
  if (haveAdmin) {
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      firebaseUid = decoded.uid;
      phone = decoded.phone_number;
    } catch {
      await reply.code(401).send({ error: "Invalid token" });
      return;
    }
  } else if (config.devAuthBypass) {
    // Dev mode: treat the token string as the uid.
    firebaseUid = token;
  } else {
    await reply.code(503).send({ error: "Auth not configured" });
    return;
  }

  const user = await prisma.user.upsert({
    where: { firebaseUid },
    update: phone ? { phone } : {},
    create: {
      firebaseUid,
      phone,
      quota: { create: {} },
    },
  });

  (req as AuthedRequest).userId = user.id;
  (req as AuthedRequest).firebaseUid = firebaseUid;
}
