# NAGP Agentic-AI Assignment | Band 2 & 3.1 🌟 (Elite Submission)

This repository contains the complete implementation and deliverables for **NAGP Agentic-AI Assignment (Band 2 & 3.1)**, designed to stand out with production-grade architecture, strict security boundaries, Model Context Protocol (MCP) server-client separation, and robust guardrails.

---

## Repository Architecture & Sequence Flow

```text
+---------------------------------------------------------------------------------+
|                              Sunrise Hostel App Session                         |
|                 (Context Injected: Guest ID: G101 | Room: 305)                  |
+----------------------------------------+----------------------------------------+
                                         |
                                         v
+---------------------------------------------------------------------------------+
|                           Hostel Agent (MCP Client)                             |
|          - Short-term Memory (this.memory)                                      |
|          - Step Limit Bounded Loop (max 5 iterations)                           |
+----------------------------------------+----------------------------------------+
                                         |
                       MCP Stdio Protocol| Tool Request & Context
                                         v
+---------------------------------------------------------------------------------+
|                           Sunrise Hostel MCP Server                             |
|          - get_my_booking (Read-Only)                                           |
|          - get_booking_by_room (Security Context Enforced)                      |
|          - request_checkin_checkout [PAUSES FOR HUMAN APPROVAL]                 |
+----------------------------------------+----------------------------------------+
                                         |
                                         v
+---------------------------------------------------------------------------------+
|                          Mock Database (guests.json)                            |
+---------------------------------------------------------------------------------+
```

---

## Task 1: Hostel Concierge Agent (Single Agent over MCP)

### Key Architecture Highlights:
1. **MCP Separation:** The agent runs as an MCP client (`src/agent.js`) communicating over `stdio` with a standalone MCP server (`src/mcp-server.js`).
2. **Context Enforced Security (Extra Credit):** Session context (`guest_id: G101`, `room: 305`) is securely injected at the server layer. Attempts by guests to inspect other rooms (e.g. Room 204 in prompt R3) are instantly blocked by tool-layer validation.
3. **Programmatic Human Approval:** Controlled by `APPROVAL_CONFIG` in code. Sensitive tool calls (`request_checkin_checkout`) pause execution and require explicit user/approver confirmation before updating the database.
4. **Step Limit & Memory:** Bounded reasoning loop (`stepLimit = 5`) with short-term conversation memory.

### Running Task 1 Reference Tests
```bash
npm install
npm test
```
*Output traces are automatically saved to `outputs/reference_traces.txt`.*

---

## Task 2: Smart Incident Response Agent (n8n Workflow)

### Workflow Pipeline (`n8n/incident_routing_workflow.json`):
1. **Manual Trigger:** Captures raw incident reports (`error_summary`, `specific_error`, `users_affected`, `minutes_since_start`).
2. **Guardrail Redaction (Code Node):** Regex masking for emails, phone numbers, and long token/card numbers before data touches any LLM.
3. **Context Enrichment (Code Node):** Derives `severity_hint` (`low`/`medium`/`high`) and `urgency` (`new`/`ongoing`/`prolonged`).
4. **AI Agent Node + Team Directory Tool:** Connects to `n8n/team_directory.csv` (Google Sheets backing) to retrieve precise team ownership, symptoms, on-call contacts (`oncall@shopnow.example`), and escalation channels (`#payments-oncall`).
5. **Decision Validation & Final Output:** Validates actions against severity and outputs a clean, front-desk-friendly summary in under 30 seconds.
