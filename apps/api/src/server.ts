import Fastify from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import authPlugin from "./auth.js";
import { evaluateRoutes } from "./routes/evaluate.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });
await app.register(sensible);

await app.register(authPlugin);
await app.register(evaluateRoutes);

app.get("/health", async () => ({ ok: true }));

const port = Number(process.env.API_PORT ?? 3001);
await app.listen({ port, host: "0.0.0.0" });
