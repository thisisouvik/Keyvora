"use client";

import Image from "next/image";
import { useState } from "react";
import "./developers.css";

const vaultOwner = "GB32T66PMLNQJOLQMSXRC2OKC3ESH4IY5S6SZY2IEIRW73HANMVEI6JO";
const vaultContract =
  "CBXSZWFRXJSGSW5OCVWU6ABHZGZTDOROKDRAUJHLIYG2VBBGK4TOMFZO";
const vaultPath = `/api/v1/accounts/${vaultOwner}/vaults/${vaultContract}`;
const clone = "git clone https://github.com/thisisouvik/Keyvora.git";
const install = `${clone}
cd Keyvora
npm ci`;
const server = "/absolute/path/to/Keyvora/apps/mcp/server.mjs";
const agents = [
  {
    id: "codex",
    name: "Codex",
    icon: "codex.png",
    vendor: "OpenAI",
    command: `codex mcp add keyvora -- node "${server}"
codex mcp list`,
    verify:
      "Start a Codex session and run /mcp to check that Keyvora is available.",
    docs: "https://developers.openai.com/codex/mcp",
  },
  {
    id: "claude-code",
    name: "Claude Code",
    icon: "claude.svg",
    vendor: "Anthropic",
    command: `claude mcp add --transport stdio keyvora -- node "${server}"
claude mcp list`,
    verify:
      "From the same project, start Claude Code and run /mcp to check the connection.",
    docs: "https://code.claude.com/docs/en/mcp",
  },
  {
    id: "cursor",
    name: "Cursor",
    icon: "cursor.svg",
    vendor: "Cursor",
    command: JSON.stringify(
      {
        mcpServers: {
          keyvora: { command: "node", args: [server] },
        },
      },
      null,
      2,
    ),
    verify:
      "Save this as .cursor/mcp.json in your project, then enable Keyvora under MCP in Cursor settings.",
    docs: "https://cursor.com/docs/context/mcp",
  },
];

function Snippet({
  label,
  code,
  absolute = false,
}: {
  label: string;
  code: string;
  absolute?: boolean;
}) {
  const [status, setStatus] = useState("");
  return (
    <div className="dev-code">
      <div>
        <span>{label}</span>
        <button
          type="button"
          aria-live="polite"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                absolute ? location.origin + code : code,
              );
              setStatus("Copied");
            } catch {
              setStatus("Copy unavailable");
            }
          }}
        >
          {status || (absolute ? "Copy URL" : "Copy")}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function AgentLinks() {
  return (
    <div className="dev-agents">
      {agents.map((agent) => (
        <a key={agent.id} href={`/developers/agents#${agent.id}`}>
          <Image
            unoptimized
            width={34}
            height={34}
            src={`/agents/${agent.icon}`}
            alt=""
          />
          <span>
            <strong>{agent.name}</strong>
            <small>{agent.vendor}</small>
          </span>
          <span aria-hidden="true">↗</span>
        </a>
      ))}
    </div>
  );
}

export function DeveloperDocs({ address }: { address: string }) {
  const endpoint = `/api/v1/accounts/${address}/live`;
  return (
    <div className="dev-docs" id="developers">
      <div className="dev-hero">
        <div>
          <span className="network">
            <i /> Stellar testnet
          </span>
          <h1>
            Developer <em>docs.</em>
          </h1>
          <p>
            Read proof-of-possession records in your app, CI workflow or coding
            agent.
          </p>
          <div className="dev-actions">
            <a
              className="primary"
              href={endpoint}
              target="_blank"
              rel="noreferrer"
            >
              Open live response ↗
            </a>
            <a className="link" href="/developers/agents">
              Coding agent setup →
            </a>
          </div>
        </div>
        <div className="sample dev-sample">
          <Snippet label="Live endpoint · GET" code={endpoint} absolute />
          <p>Try a public Stellar testnet account. No API key required.</p>
        </div>
      </div>
      <div className="dev-body">
        <aside aria-label="On this page">
          <a href="#sdk">TypeScript SDK</a>
          <a href="#vault">Recovery vault</a>
          <a href="#http-api">HTTP API</a>
          <a href="#mcp">MCP &amp; agents</a>
          <a href="#monitor">CLI monitor</a>
        </aside>
        <div>
          <section id="sdk">
            <h2>TypeScript SDK</h2>
            <p>
              Install the published SDK from npm using Node 24.19.x.
            </p>
            <Snippet
              label="Terminal · your application"
              code={
                "npm pkg set overrides.axios=1.23.0\nnpm install --ignore-scripts @keyvora/sdk@0.1.0"
              }
            />
            <p>
              Run these commands in a project with a package.json. The Axios
              override applies the tested patch to the Stellar SDK dependency.
              Save the example as <code>check.mjs</code> and run{" "}
              <code>node check.mjs</code>.
            </p>
            <Snippet
              label="JavaScript · check.mjs"
              code={`import { inspectAccount } from "@keyvora/sdk/inspect";

const account = "${address}";
try {
  const result = await inspectAccount(account, 6417679);
  console.log(result.state, result.sealLedger, result.timing);
} catch {
  console.error("Verification unavailable. Hold for review.");
  process.exitCode = 2;
}`}
            />
            <p>
              Expect <code>sealed 6417675 before</code> while the recorded
              deployment is available on testnet. Timing is one input to a
              vault’s decision.
            </p>
          </section>
          <section id="vault">
            <h2>Inspect a recovery vault</h2>
            <p>
              Use the original owner address and the vault contract. The SDK
              checks the testnet deployment, native asset, operator and single
              deposit before returning its status.
            </p>
            <Snippet
              label="JavaScript · vault.mjs"
              code={`import { inspectRecoveryVault } from "@keyvora/sdk/vault";

const vault = await inspectRecoveryVault(
  "${vaultOwner}",
  "${vaultContract}",
);
console.log(vault.state, vault.amountStroops, vault.paidTo);`}
            />
            <p>
              This paid vault held 1 test XLM. Its seal preceded the cutoff.
              Only the vault can approve a claim.
            </p>
            <a
              className="link"
              href={vaultPath}
              target="_blank"
              rel="noreferrer"
            >
              Open live vault response ↗
            </a>
            <Snippet
              label="Standalone example · copied examples/vault-review folder"
              code={`node review.mjs ${vaultOwner} ${vaultContract}`}
            />
          </section>
          <section id="http-api">
            <h2>HTTP API</h2>
            <p>
              Use the direct registry read for current state. Use the index to
              browse events with coverage information.
            </p>
            <dl className="dev-reference">
              <dt>
                <code>GET /api/v1/accounts/&#123;address&#125;/live</code>
              </dt>
              <dd>
                Direct Stellar read. A successful null record confirms absence
                at the observed ledger.
              </dd>
              <dt>
                <code>GET /api/v1/accounts/&#123;address&#125;</code>
              </dt>
              <dd>Indexed projection with freshness and coverage.</dd>
              <dt>
                <code>GET /api/v1/accounts/&#123;address&#125;/events</code>
              </dt>
              <dd>
                Paginated public history. Use <code>limit</code> and the
                returned <code>nextCursor</code>.
              </dd>
              <dt>
                <code>GET /api/v1/accounts/&#123;address&#125;/profile</code>
              </dt>
              <dd>
                Testnet XLM balance in stroops, active signers and last account
                update.
              </dd>
              <dt>
                <code>
                  GET
                  /api/v1/accounts/&#123;address&#125;/vaults/&#123;contract&#125;
                </code>
              </dt>
              <dd>
                Direct vault state. A mismatch returns 422. Unavailable
                verification returns 503.
              </dd>
              <dt>
                <code>GET /api/v1/health</code>
              </dt>
              <dd>Indexer status and ledger coverage.</dd>
            </dl>
            <p>
              Handle invalid input (400), rate limits (429) and outages (503).
              Treat unavailable verification as unknown.
            </p>
          </section>
          <section id="mcp">
            <h2>MCP &amp; coding agents</h2>
            <p>
              Connect the local stdio server to inspect a public account or
              compare a seal ledger or inspect a recovery vault. Setup requires
              a Keyvora checkout and Node.
            </p>
            <AgentLinks />
          </section>
          <section id="monitor">
            <h2>CLI monitor</h2>
            <p>
              Check up to 20 public accounts against a cutoff. Exit 0 means
              every seal predates the cutoff, 1 means a timing exception and 2
              means verification failed.
            </p>
            <Snippet
              label="Terminal · Keyvora checkout"
              code={`npm run monitor -- 6417679 ${address}`}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

export function AgentGuide({ address }: { address: string }) {
  return (
    <div className="dev-docs">
      <div className="dev-hero dev-guide">
        <div>
          <a className="link" href="/developers">
            ← Developer docs
          </a>
          <h1>
            Coding agent <em>guide.</em>
          </h1>
          <p>
            Give Codex, Claude Code or Cursor access to Keyvora’s read-only
            Stellar testnet tools over MCP.
          </p>
        </div>
        <AgentLinks />
      </div>
      <div className="dev-body">
        <aside aria-label="On this page">
          <a href="#setup">Prerequisites</a>
          {agents.map((agent) => (
            <a key={agent.id} href={`#${agent.id}`}>
              {agent.name}
            </a>
          ))}
          <a href="#verify-mcp">Verify setup</a>
        </aside>
        <div>
          <section id="setup">
            <h2>Prepare the checkout</h2>
            <p>
              Use Node 24.19.x and a coding client that supports local stdio
              MCP. You need repository access to clone Keyvora.
            </p>
            <Snippet label="Terminal" code={install} />
            <p>
              Replace the example path with the absolute path to{" "}
              <code>apps/mcp/server.mjs</code>. On Windows, use forward slashes
              and quote paths containing spaces.
            </p>
          </section>
          {agents.map((agent) => (
            <section id={agent.id} key={agent.id}>
              <h2 className="dev-agent-heading">
                <Image
                  unoptimized
                  width={36}
                  height={36}
                  src={`/agents/${agent.icon}`}
                  alt=""
                />
                {agent.name}
              </h2>
              <p>{agent.verify}</p>
              <Snippet
                label={agent.id === "cursor" ? ".cursor/mcp.json" : "Terminal"}
                code={agent.command}
              />
              <a className="link" href={agent.docs}>
                Official {agent.name} MCP docs ↗
              </a>
            </section>
          ))}
          <section id="verify-mcp">
            <h2>Verify the connection</h2>
            <p>
              Check that the client lists <code>inspect_account</code>,{" "}
              <code>compare_seal</code> and <code>inspect_vault</code>, then try
              this prompt.
            </p>
            <Snippet
              label="Agent prompt"
              code={`Use Keyvora's inspect_account tool for ${address}.
Report the seal status and ledger. Then use compare_seal with cutoff 6417679.
Use inspect_vault with account ${vaultOwner} and contract ${vaultContract}.
Report the vault state and recipient. If RPC is unavailable, report unknown.`}
            />
            <p>
              These tools read public testnet data. Use disposable public
              account addresses. Keep wallet secrets and database credentials
              out of the agent and MCP configuration.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
