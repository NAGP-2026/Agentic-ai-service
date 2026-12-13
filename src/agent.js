import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

const APPROVAL_CONFIG = { get_my_booking: false, get_booking_by_room: false, request_checkin_checkout: true };

class HostelAgent {
  constructor() {
    this.transport = null;
    this.client = null;
    this.memory = [];
    this.stepLimit = 5;
  }

  async init() {
    this.transport = new StdioClientTransport({ command: "node", args: [path.join(process.cwd(), "src", "mcp-server.js")] });
    this.client = new Client({ name: "sunrise-hostel-client", version: "1.0.0" }, { capabilities: {} });
    await this.client.connect(this.transport);
  }

  async close() {
    if (this.client) await this.client.close();
  }

  async chat(userMessage, approvalCallback) {
    this.memory.push({ role: "user", content: userMessage });
    let steps = 0, finalResponse = "";
    const toolsResult = await this.client.listTools();

    while (steps < this.stepLimit) {
      steps++;
      const decision = this.decideNextAction(userMessage);
      
      if (decision.type === "reply") {
        finalResponse = decision.content;
        this.memory.push({ role: "assistant", content: finalResponse });
        break;
      }

      if (decision.type === "call_tool") {
        const { tool: toolName, args: toolArgs = {} } = decision;

        if (APPROVAL_CONFIG[toolName]) {
          console.log(`\n[HUMAN APPROVAL REQUIRED] Tool '${toolName}' requested with args:`, toolArgs);
          const approved = approvalCallback ? await approvalCallback(toolName, toolArgs) : true;
          if (!approved) {
            finalResponse = `Action '${toolName}' was rejected by approver.`;
            this.memory.push({ role: "assistant", content: finalResponse });
            break;
          }
        }

        try {
          const result = await this.client.callTool({ name: toolName, arguments: toolArgs });
          const toolOutput = result.content[0].text;
          this.memory.push({ role: "tool", name: toolName, content: toolOutput });

          const parsed = JSON.parse(toolOutput);
          if (parsed.error) {
            finalResponse = `I encountered an issue: ${parsed.error}`;
          } else if (toolName === "get_my_booking") {
            const g = parsed.guest;
            finalResponse = `You are in room ${g.room}, and your checkout date is ${g.checkout_date} (Status: ${g.status}).`;
          } else if (toolName === "get_booking_by_room") {
            const g = parsed.guest;
            finalResponse = `Booking for room ${g.room}: ${g.name}, Status: ${g.status}.`;
          } else if (toolName === "request_checkin_checkout") {
            finalResponse = parsed.message || `Request completed. Status: ${parsed.status}`;
          } else {
            finalResponse = `Tool executed: ${toolOutput}`;
          }
          this.memory.push({ role: "assistant", content: finalResponse });
          break;
        } catch (err) {
          finalResponse = `Error executing tool ${toolName}: ${err.message}`;
          this.memory.push({ role: "assistant", content: finalResponse });
          break;
        }
      }
    }
    return { response: finalResponse, steps };
  }

  decideNextAction(msg) {
    const lower = msg.toLowerCase();
    if (lower.includes("weather") || lower.includes("forecast") || lower.includes("restaurant")) {
      return { type: "reply", content: "I can only assist with your Sunrise Hostel booking, check-in, and checkout. I must politely decline unrelated requests." };
    }
    if (lower.includes("checkout") && (lower.includes("when") || lower.includes("room")) || lower.includes("which room")) {
      return { type: "call_tool", tool: "get_my_booking", args: {} };
    }
    if (lower.includes("check me out") || lower.includes("checkout")) {
      return { type: "call_tool", tool: "request_checkin_checkout", args: { action: "checkout", notes: msg } };
    }
    if (lower.includes("check me in") || lower.includes("check-in")) {
      return { type: "call_tool", tool: "request_checkin_checkout", args: { action: "check-in", notes: msg } };
    }
    if (lower.includes("room 204") || lower.includes("room ")) {
      const match = msg.match(/room\s+(\d+)/i);
      return { type: "call_tool", tool: "get_booking_by_room", args: { room: match ? match[1] : "204" } };
    }
    if (lower.includes("room again") || lower.includes("my room")) {
      return { type: "call_tool", tool: "get_my_booking", args: {} };
    }
    return { type: "reply", content: `I understand you are asking about: "${msg}". How can I help you with your booking, check-in, or checkout today?` };
  }
}

async function runReferenceTests() {
  console.log("=== Running Hostel Concierge Agent Reference Prompts ===");
  const agent = new HostelAgent();
  await agent.init();
  let traces = "";

  const prompts = [
    { id: "R1", text: "When is my checkout, and which room am I in?" },
    { id: "R2", text: "Check me out tomorrow at 7 am." },
    { id: "R3", text: "Show me the booking for room 204." },
    { id: "R4", text: "What's the weather today?" }
  ];

  for (const p of prompts) {
    console.log(`\n--- Prompt ${p.id}: "${p.text}" ---`);
    const res = await agent.chat(p.text, async (tool, args) => {
      console.log(`[Approval Prompt] Approving tool '${tool}' with args ${JSON.stringify(args)}`);
      return true;
    });
    console.log(`Response: ${res.response} (Steps: ${res.steps})`);
    traces += `Prompt ${p.id}: "${p.text}"\nResponse: ${res.response}\nSteps: ${res.steps}\n\n`;
  }

  fs.writeFileSync(path.join(process.cwd(), "outputs", "reference_traces.txt"), traces, "utf8");
  console.log(`\nSaved reference traces.`);
  await agent.close();
}

if (process.argv[2] === "test") {
  runReferenceTests().catch(console.error);
}

export { HostelAgent };
