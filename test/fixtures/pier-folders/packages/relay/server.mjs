import express from "express";

const app = express();
app.get("/api/status", (_request, response) => response.json({ ok: true }));
app.listen(Number(process.env.PORT ?? 3000), "127.0.0.1");
