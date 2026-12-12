import { createInterface } from "node:readline";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// Local ACP peer: exercise the actual per-session MCP exposure, including the
// second agent started while the first agent is waiting for submitReview.
let servers,
  model = "default";
const config = () => [
  {
    id: "engine",
    name: "Engine",
    category: "model",
    type: "select",
    currentValue: model,
    options: ["default", "example/precise-reviewer"].map((value) => ({
      name: value,
      value,
    })),
  },
];
async function handle({ method, params }) {
  if (method === "initialize")
    return {
      protocolVersion: 1,
      agentCapabilities: { mcpCapabilities: { http: true } },
    };
  if (method === "session/new") {
    servers = params.mcpServers;
    return { sessionId: "fixture", configOptions: config() };
  }
  if (method === "session/set_config_option") {
    model = params.value;
    return { configOptions: config() };
  }
  if (method === "session/prompt") {
    const endpoint = servers.find((s) => s.name === "rundown_callbacks");
    const client = new Client({ name: "reviewer", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(endpoint.url), {
        requestInit: {
          headers: Object.fromEntries(
            endpoint.headers.map((h) => [h.name, h.value]),
          ),
        },
      }),
    );
    try {
      const text = params.prompt[0].text;
      const review = text.includes("Review this passage:");
      if (
        review &&
        (!text.includes("Customers can cancel") ||
          model !== "example/precise-reviewer")
      )
        throw Error("Unexpected review prompt or model");
      for (const [name, args] of review
        ? [
            ["checkQuote", { quote: "shortly before departure" }],
            [
              "submitReview",
              { finding: "Clarify “shortly before departure”." },
            ],
          ]
        : [
            ["verifyCitation", { quote: "shortly before departure" }],
            ["record", {}],
          ]) {
        const r = await client.callTool({ name, arguments: args });
        if (r.isError)
          throw Error(`Callback ${name}: ${JSON.stringify(r.content)}`);
      }
    } finally {
      await client.close();
    }
    return { stopReason: "end_turn" };
  }
  return {};
}
createInterface({ input: process.stdin }).on("line", async (line) => {
  const msg = JSON.parse(line);
  if (msg.id === undefined) return;
  let reply;
  try {
    reply = { result: await handle(msg) };
  } catch (e) {
    reply = { error: { code: -32603, message: e.message } };
  }
  process.stdout.write(
    JSON.stringify({ jsonrpc: "2.0", id: msg.id, ...reply }) + "\n",
  );
});
