# NAGP Agentic-AI Assignment | Band 2 & 3.1

This repository contains the complete implementation, mock data, workflow exports, execution traces, screenshots, and design notes for **NAGP Agentic-AI Assignment (Band 2 & 3.1)**.

---

## 📺 Demo Videos
- **[Task 1: Hostel Concierge Agent](https://drive.google.com/file/d/1iB0Q2nyEN1fPKKqbIMY5r5s_oXy393mr/view?usp=sharing)**
- **[Task 2: Smart Incident Response Agent](https://drive.google.com/file/d/1-HP04dHKZfMZq9jUN5fPA7Mv0rUZ20Vh/view?usp=sharing)**

---

---

## Repository Structure
```text
Agentic_AI/
├── data/guests.json                  # Mock guests database (5 guests: checked-out & unarrived included)
├── docs/design_note.md               # Design note (Agent vs Chatbot, loop, approval enforcement)
├── n8n/incident_routing_workflow.json # n8n workflow export for Task 2
├── n8n/team_directory.csv           # Team Directory CSV for Google Sheets
├── outputs/
    ├── reference_traces.txt         # Execution output traces for reference prompts R1 - R4
    └── screenshots/
        ├── n8n_execution.png        # Successful end-to-end n8n workflow execution screenshot
        └── execution_screenshot_view.md # Formatted terminal execution trace view
├── src/mcp-server.js                # MCP Server exposing basic & approval-required tools
├── src/agent.js                     # MCP Client / Agent loop with memory & approval config
├── .env.example                     # Environment configuration template
└── README.md                        # Project documentation
```

---

# Task 1: Hostel Concierge Agent (Single Agent over MCP)

## Architecture & Sequence Flow
```text
[App Session (Room 305)] ---> [MCP Client Agent] ---> (stdio) ---> [MCP Server] ---> [guests.json]
                                                                     |
                                                                     +--> get_my_booking (Read-Only)
                                                                     +--> get_booking_by_room (Context Secured)
                                                                     +--> request_checkin_checkout [APPROVAL GATE]
```

## Technical Implementation Details
1. **MCP Separation:** Standalone MCP server (`src/mcp-server.js`) and client agent (`src/agent.js`) communicating over `stdio`.
2. **Context Enforced Security (Extra Credit):** Session context (`guest_id: G101`, `room: 305`) is securely injected at the server layer. Unauthorized room lookups (e.g. Room 204 in Prompt R3) are blocked instantly ("Access Denied").
3. **Programmatic Human Approval:** Controlled by `APPROVAL_CONFIG` in code. Sensitive tool calls (`request_checkin_checkout`) pause execution and require confirmation before modifying data.
4. **Step Limit & Memory:** Bounded reasoning loop (`stepLimit = 5`) with short-term conversation memory.

## Running Task 1 Reference Tests
```bash
npm install
npm test
```
*Output traces are automatically saved to `outputs/reference_traces.txt`.*

---

# Task 2: Smart Incident Response Agent (n8n Workflow)

## Workflow Pipeline (`n8n/incident_routing_workflow.json`)
1. **Manual Trigger (Input Collection):** Captures `error_summary`, `specific_error`, `users_affected`, and `minutes_since_start`.
2. **Guardrail Redaction (Code Node):** Regex masking for emails, phone numbers, and tokens/card numbers before data reaches the LLM.
3. **Context Enrichment (Code Node):** Derives `severity_hint` (`low`/`medium`/`high`) and `urgency` (`new`/`ongoing`/`prolonged`).
4. **AI Agent Node + Team Directory Tool:** Connects to `n8n/team_directory.csv` (Google Sheets backing) to fetch team ownership, on-call contacts (`oncall@shopnow.example`), and escalation channels (`#payments-oncall`).
5. **Decision Validation & Final Output:** Validates actions against severity and outputs a clean front-desk summary in under 30 seconds.

## How to Set Up & Run Task 2 in n8n
1. Import `n8n/incident_routing_workflow.json` into n8n.
2. Create Google Sheet **"ShopNow Support Data"** with tab **"Team Directory"** using headers and data from `n8n/team_directory.csv`.
3. Configure your LLM node (OpenAI/Azure/Gemini) with API credentials.
4. Run workflow manually with sample incident inputs.




<!-- Last updated: 2026-12-13 -->
