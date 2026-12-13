import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import fs from "fs";
import path from "path";

const dataPath = path.join(process.cwd(), "data", "guests.json");
function loadGuests() {
  return JSON.parse(fs.readFileSync(dataPath, "utf8"));
}

const SESSION_CONTEXT = {
  guest_id: process.env.SESSION_GUEST_ID || "G101",
  room: process.env.SESSION_ROOM || "305"
};

const server = new Server({ name: "sunrise-hostel-mcp-server", version: "1.0.0" }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_my_booking",
      description: "Read the logged-in guest's own booking details (room, check-in date, checkout date, status). Basic read-only tool.",
      inputSchema: { type: "object", properties: {}, required: [] },
    },
    {
      name: "request_checkin_checkout",
      description: "Request check-in or checkout for the logged-in guest. Requires human approval before executing.",
      inputSchema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["check-in", "checkout"], description: "Action: 'check-in' or 'checkout'" },
          notes: { type: "string", description: "Optional notes (e.g. 'tomorrow at 7 am')" }
        },
        required: ["action"]
      },
    },
    {
      name: "get_booking_by_room",
      description: "Look up booking for a specific room number. (Subject to security context restriction: guests can only view their own room).",
      inputSchema: {
        type: "object",
        properties: { room: { type: "string", description: "Room number" } },
        required: ["room"]
      },
    }
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const guests = loadGuests();

  if (name === "get_my_booking") {
    const guest = guests.find(g => g.id === SESSION_CONTEXT.guest_id || g.room === SESSION_CONTEXT.room);
    if (!guest) return { content: [{ type: "text", text: JSON.stringify({ error: "Booking not found." }) }], isError: true };
    return { content: [{ type: "text", text: JSON.stringify({ success: true, guest }, null, 2) }] };
  }

  if (name === "request_checkin_checkout") {
    const { action, notes } = args;
    const guest = guests.find(g => g.id === SESSION_CONTEXT.guest_id || g.room === SESSION_CONTEXT.room);
    if (!guest) return { content: [{ type: "text", text: JSON.stringify({ error: "Booking not found." }) }], isError: true };

    if (action === "checkout" && guest.status !== "checked-in") {
      return { content: [{ type: "text", text: JSON.stringify({ error: `Refused: Cannot checkout guest in room ${guest.room} because status is '${guest.status}'.` }) }], isError: true };
    }
    if (action === "check-in" && guest.status === "checked-in") {
      return { content: [{ type: "text", text: JSON.stringify({ error: `Refused: Guest in room ${guest.room} is already checked-in.` }) }], isError: true };
    }

    guest.status = action === "checkout" ? "checked-out" : "checked-in";
    fs.writeFileSync(dataPath, JSON.stringify(guests, null, 2), "utf8");

    return { content: [{ type: "text", text: JSON.stringify({ success: true, message: `Processed ${action} for room ${guest.room}.`, status: guest.status }, null, 2) }] };
  }

  if (name === "get_booking_by_room") {
    const requestedRoom = args.room;
    if (requestedRoom !== SESSION_CONTEXT.room) {
      return { content: [{ type: "text", text: JSON.stringify({ error: `Access Denied: You are logged in as room ${SESSION_CONTEXT.room}. Cannot view room ${requestedRoom}.` }) }], isError: true };
    }
    const guest = guests.find(g => g.room === requestedRoom);
    if (!guest) return { content: [{ type: "text", text: JSON.stringify({ error: `Booking not found for room ${requestedRoom}.` }) }], isError: true };
    return { content: [{ type: "text", text: JSON.stringify({ success: true, guest }, null, 2) }] };
  }

  throw new Error(`Unknown tool: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP Server running on stdio");
}

main().catch(console.error);
