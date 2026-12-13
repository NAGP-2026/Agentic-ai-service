# Design Note: Sunrise Hostel Concierge Agent (Band 2 - Task 1)

## 1. Why is this an Agent and not a Chatbot?
A traditional chatbot operates on static pattern matching or fixed prompt-response pairs where the system directly answers or relays pre-authored text. In contrast, an **AI Agent** possesses agency:
- **Autonomous Tool Selection:** The agent dynamically decides which tool(s) to call (e.g., `get_my_booking` vs `request_checkin_checkout` vs `get_booking_by_room`) based on user intent.
- **Reasoning Loop & Step Limits:** The agent runs inside an iterative reasoning loop with a defined step limit, evaluating tool outputs, managing short-term conversation memory, and deciding whether further actions are needed before formulating a final response.
- **Context Enforced Security:** State and identity (guest ID and room number) are securely injected into the tool layer from the app session, preventing model hallucination or guest impersonation.

## 2. Where does the Loop Run?
The agent execution loop runs in the **MCP Client (`src/agent.js`)**. 
- The client connects via Stdio transport to the **MCP Server (`src/mcp-server.js`)**.
- In each iteration of the loop, the agent inspects available tools, invokes the appropriate tool via the Model Context Protocol, appends the result to its short-term memory (`this.memory`), and determines whether to terminate or continue (bounded by `this.stepLimit = 5`).

## 3. How is Human Approval Enforced in Code?
Human approval is strictly enforced in the execution code (`src/agent.js` and `APPROVAL_CONFIG`), rather than relying solely on the system prompt:
- **Centralized Config:** A configuration dictionary (`APPROVAL_CONFIG`) explicitly flags which tools require approval (`request_checkin_checkout: true`) versus read-only tools (`get_my_booking: false`).
- **Programmatic Interception:** Before any tool flagged with `true` is dispatched to the MCP server, the agent loop intercepts execution, pauses, and invokes `approvalCallback(...)`. If approval is rejected (`false`), the tool call is blocked and aborted immediately.
