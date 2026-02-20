import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { evaluateOne } from "../eval/engine.js";

const Body = z.object({
  projectId: z.string().min(1),
  environment: z.enum(["dev", "staging", "prod"]),
  user: z.object({ id: z.string().optional() }).passthrough(),
  keys: z.array(z.string().min(1)).min(1).max(200),
});

export const evaluateRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/evaluate", async (req, reply) => {
    const parsed = Body.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({ error: parsed.error.flatten() });

    const { projectId, environment, user, keys } = parsed.data;

    if (!req.auth || req.auth.projectId !== projectId) {
      return reply.code(403).send({ error: "Not authorized for this project" });
    }
    if (
      req.auth.allowedEnvs.length > 0 &&
      !req.auth.allowedEnvs.includes(environment)
    ) {
      return reply
        .code(403)
        .send({ error: "Not authorized for this environment" });
    }

    const envRow = await prisma.environment.findUnique({
      where: { projectId_name: { projectId, name: environment } },
      select: { id: true },
    });
    if (!envRow)
      return reply.code(404).send({ error: "Environment not found" });

    const flags = await prisma.flag.findMany({
      where: { projectId, key: { in: keys } },
      select: {
        key: true,
        type: true,
        defaultValue: true,
        envStates: {
          where: { environmentId: envRow.id },
          select: { enabled: true },
        },
        rules: {
          where: { environmentId: envRow.id },
          select: {
            id: true,
            type: true,
            priority: true,
            targetingJson: true,
            rolloutPercentage: true,
            rolloutSeed: true,
            value: true,
          },
        },
      },
    });

    const byKey = new Map(flags.map((f) => [f.key, f]));
    const results: Record<string, any> = {};

    for (const key of keys) {
      const f = byKey.get(key);
      if (!f) {
        results[key] = { value: null, reason: "not_found" };
        continue;
      }
      const enabled = f.envStates[0]?.enabled ?? true;
      results[key] = evaluateOne(
        {
          key: f.key,
          type: f.type as any,
          defaultValue: f.defaultValue,
          enabled,
          rules: f.rules as any,
        },
        user,
      );
    }

    return reply.send({ results });
  });
};
