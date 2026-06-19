# Local UI Setup & Testing Guide

This guide provides detailed instructions on how to set up, launch, and test the local Human-in-the-Loop (HITL) UI for the Social Media Agent. The local UI replaces the need for an external AgentInbox, ensuring your workflows remain completely private and self-contained.

## Overview

The architecture consists of:
1. **LangGraph API Server (Port 54367)**: Runs the LangGraph AI agent workflows.
2. **Social Media Auth Server (Port 3000)**: Handles Twitter and LinkedIn OAuth logins.
3. **Local UI Server (Port 8080)**: Hosts the frontend and proxies requests to the LangGraph API.

## 1. Setup

Before starting, ensure you have completed the prerequisite setup in the main `README.md` (cloning, installing dependencies, and configuring `.env`).

```bash
# 1. Install dependencies if you haven't already
yarn install

# 2. Setup your .env file
cp .env.full.example .env
# Edit .env with your LLM API keys and social media credentials
```

## 2. Launch the Application

You will need to open three separate terminal windows to run all components of the system.

### Terminal 1: Start the LangGraph Server
This server handles the underlying agent workflows and exposes the LangGraph API.

```bash
yarn langgraph:in_mem:up
```

### Terminal 2: Start the Local UI Server
This command starts an Express server on port `8080` which serves the HTML/JS frontend and proxies API requests to LangGraph.

```bash
yarn start:ui
```
*You can now view the UI at [http://localhost:8080](http://localhost:8080), but it will be empty until a graph is invoked.*

### Terminal 3: Start the Auth Server (Optional)
If you are posting to Twitter or LinkedIn using your own Developer accounts (not Arcade), you need to run the Auth server to log in and get your access tokens.

```bash
yarn start:auth
```
*Visit [http://localhost:3000](http://localhost:3000) to log in and authorize the app. Once authorized, update your `.env` file with the tokens logged in the console.*

---

## 3. Test the Workflow

To test the end-to-end flow with the local UI, follow these steps:

### Step 1: Trigger the Graph
In a new terminal (or re-using Terminal 3 if auth is complete), invoke the script that generates a post:

```bash
yarn generate_post
```
This script kicks off the `generate_post` workflow using a LangChain blog post URL as an example. The agent will read the URL, draft a post, and pause (interrupt) execution to await human approval.

### Step 2: Open the Local UI
1. Navigate to [http://localhost:8080](http://localhost:8080) in your web browser.
2. In the left sidebar, you will see the active, interrupted thread representing the post generation you just triggered.
3. Click on the thread.

### Step 3: Review and Respond
The main content area will populate with the generated post, any generated images, and scheduling options.

You can take the following actions directly within the UI:
- **Accept**: If the post looks good, click **Accept**. The workflow will resume, and the post will be scheduled/published immediately.
- **Edit & Save**: Make direct changes to the text area or the scheduled date input, then click **Edit & Save** to resume with your modifications.
- **Send Response**: If you want the LLM to rewrite the post (e.g., "Make this sound more professional" or "Change the date to next Monday"), type your feedback in the response box and click **Send Response**. The agent will rewrite it and re-interrupt for another review.
- **Ignore**: Click **Ignore** to discard the generated post and end the thread.

### Step 4: Verify Success
Once you submit a response, the thread will disappear from the sidebar. You can monitor the LangGraph Server terminal to verify that the workflow successfully resumed and completed the final steps (e.g., publishing to Twitter/LinkedIn).
