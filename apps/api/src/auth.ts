import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { sha256Hex } from "@ff/shared";
import { prisma } from "./prisma.js";

declare module "fastify" {
  interface FastifyRequest {
    auth?: {
      projectId: string;
      apiKeyId: string;
      allowedEnvs: Array<"dev" | "staging" | "prod">; // empty = all
    };
  }
}

const authPlugin: FastifyPluginAsync = async (app) => {
  app.addHook("preHandler", async (req, reply) => {
    if (!req.url.startsWith("/v1")) return;

    const header = req.headers["authorization"];
    if (!header?.startsWith("ApiKey ")) {
      return reply.code(401).send({ error: "Use Authorization: ApiKey <key>" });
    }

    const plaintext = header.slice("ApiKey ".length).trim();
    const keyHash = sha256Hex(plaintext);

    const key = await prisma.apiKey.findUnique({
      where: { keyHash },
      select: { id: true, projectId: true, revokedAt: true, allowedEnvs: true },
    });

    if (!key || key.revokedAt) {
      return reply.code(401).send({ error: "Invalid or revoked API key" });
    }

    req.auth = {
      projectId: key.projectId,
      apiKeyId: key.id,
      allowedEnvs: key.allowedEnvs as any,
    };
  });
};

export default fp(authPlugin);
