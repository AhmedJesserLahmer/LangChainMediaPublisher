import express, { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 8080;
const langgraphApiUrl = process.env.LANGGRAPH_API_URL || "http://localhost:54367";

app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, "public")));

// Proxy endpoint to search for interrupted threads
app.get("/api/threads", async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${langgraphApiUrl}/threads/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "interrupted", limit: 100 })
    });
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Error fetching threads:", error);
    res.status(500).json({ error: String(error) });
  }
});

// Proxy endpoint to get a specific thread's state
app.get("/api/threads/:thread_id/state", async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${langgraphApiUrl}/threads/${req.params.thread_id}/state`);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Error fetching thread state:", error);
    res.status(500).json({ error: String(error) });
  }
});

// Proxy endpoint to resume a thread's run
app.post("/api/threads/:thread_id/resume", async (req: Request, res: Response) => {
  try {
    const runsResponse = await fetch(`${langgraphApiUrl}/threads/${req.params.thread_id}/runs`);
    const runsData = await runsResponse.json();
    // In LangGraph, interrupted runs might have status 'interrupted' or 'pending' or 'suspended'
    const activeRun = runsData.find((r: any) => r.status === "running" || r.status === "interrupted" || r.status === "pending" || r.status === "suspended");
    
    if (!activeRun) {
      // In newer SDKs, we might just use the /resume endpoint directly on the wait endpoint without run_id.
      // But let's try just posting to the thread directly if we can't find a run.
      // LangGraph has /threads/{thread_id}/runs/wait
    }

    const runId = activeRun ? activeRun.run_id : req.body.run_id;
    
    let resumeUrl = `${langgraphApiUrl}/threads/${req.params.thread_id}/runs/wait`;
    if (runId) {
      // For newer langgraph versions
      resumeUrl = `${langgraphApiUrl}/threads/${req.params.thread_id}/runs/${runId}/wait`;
    }

    // Usually, resuming involves sending a payload with action "resume" or just POSTing to the resume endpoint.
    // The typical payload for /runs/wait is to wait for the run to complete or interrupt again.
    // Actually, the endpoint is POST /threads/{thread_id}/runs/stream or POST /threads/{thread_id}/runs/{run_id}/resume
    
    // We will use the standard resume endpoint:
    const response = await fetch(`${langgraphApiUrl}/threads/${req.params.thread_id}/runs/wait`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resume", value: req.body })
    });
    
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Error resuming thread:", error);
    res.status(500).json({ error: String(error) });
  }
});

app.listen(port, () => {
  console.log(`\n========================================`);
  console.log(`🚀 UI Server running at http://localhost:${port}`);
  console.log(`🔌 Proxying to LangGraph API at ${langgraphApiUrl}`);
  console.log(`========================================\n`);
});
