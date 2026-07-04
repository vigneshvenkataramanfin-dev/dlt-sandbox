import { createApp } from "./app";

const port = process.env.BACKEND_PORT ?? 4000;
const app = createApp();

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
