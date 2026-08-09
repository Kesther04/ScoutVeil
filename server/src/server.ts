import "dotenv/config";
import app from "./app";
// server.ts — add alongside your app.listen
import { initScheduler } from "./config/scheduler";
initScheduler();



const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Local: http://localhost:${PORT}`);
});
