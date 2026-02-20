import { randomBytes } from "node:crypto";
import { sha256Hex } from "@ff/shared";
import { prisma } from "./prisma.js";

function newApiKey(): { plaintext: string; hash: string } {
  const plaintext = `ff_${randomBytes(24).toString("hex")}`;
  return { plaintext, hash: sha256Hex(plaintext) };
}

async function main() {
  // DEV ONLY: wipe tables (order matters)
  await prisma.rule.deleteMany();
  await prisma.flagEnvState.deleteMany();
  await prisma.flag.deleteMany();
  await prisma.apiKey.deleteMany();
  await prisma.environment.deleteMany();
  await prisma.project.deleteMany();

  const project = await prisma.project.create({
    data: { name: "Demo Project" }
  });

  await prisma.environment.createMany({
    data: [
      { projectId: project.id, name: "dev" },
      { projectId: project.id, name: "staging" },
      { projectId: project.id, name: "prod" }
    ]
  });

  const { plaintext, hash } = newApiKey();
  await prisma.apiKey.create({
    data: { projectId: project.id, keyHash: hash, label: "demo-key", allowedEnvs: [] }
  });

  const flag = await prisma.flag.create({
    data: {
      projectId: project.id,
      key: "new_checkout",
      name: "New Checkout",
      type: "boolean",
      defaultValue: "false"
    }
  });

  const prodEnv = await prisma.environment.findUniqueOrThrow({
    where: { projectId_name: { projectId: project.id, name: "prod" } }
  });

  await prisma.flagEnvState.create({
    data: { flagId: flag.id, environmentId: prodEnv.id, enabled: true }
  });

  // Target CA users => true
  await prisma.rule.create({
    data: {
      flagId: flag.id,
      environmentId: prodEnv.id,
      type: "targeting",
      priority: 0,
      targetingJson: { attribute: "country", op: "eq", value: "CA" },
      value: "true"
    }
  });

  // 25% rollout => true (non-CA users)
  await prisma.rule.create({
    data: {
      flagId: flag.id,
      environmentId: prodEnv.id,
      type: "rollout",
      priority: 1,
      rolloutPercentage: 25,
      rolloutSeed: "seed_v1",
      value: "true"
    }
  });

  console.log("Seed complete:");
  console.log("projectId:", project.id);
  console.log("apiKey:", plaintext);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
