import { ArrowRight, BookOpen, Search } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Footer } from "../components/landing/Footer";
import { Navbar } from "../components/landing/Navbar";
import { apiBase } from "../constants/config";
import { NotFoundPage } from "./NotFoundPage";

const guide = [
  {
    slug: "start",
    title: "Quick start",
    intro:
      "Try the recorded demo without signing in, or create an account to save your repository and patrol settings.",
    steps: [
      [
        "Create your account",
        "Choose Get started. Enter a name, email address and a password of 8–128 characters. GitHub sign-in appears only when the server has enabled it.",
      ],
      [
        "Register a repository",
        "Open Repositories in the dashboard. Paste a GitHub URL, check the default branch and select Save repository. Only register projects you’re authorized to manage.",
      ],
      [
        "Save a draft",
        "Night Patrol opens with your repository selected. Choose Save a draft and select Save patrol. On Patrol details, choose Queue patrol when ready.",
      ],
    ],
    action: "Create account",
    to: "/signup",
  },
  {
    slug: "repositories",
    title: "Repositories",
    intro:
      "Registration stores configuration. It does not install a GitHub app or clone the project.",
    steps: [
      [
        "Identify the project",
        "For example, enter acme/storefront or https://github.com/acme/storefront. Replace main if the default branch differs.",
      ],
      [
        "Add optional checks",
        "Use an HTTPS health endpoint without credentials or query secrets. The Sonar project key identifies your project. Never paste an access token here.",
      ],
      [
        "Verify the entry",
        "Save once and look for the repository in the list. If the server rejects a duplicate, select the existing project in Night Patrol. The displayed pnpm commands are planned checks.",
      ],
    ],
    action: "Open repositories",
    to: "/dashboard/repositories",
  },
  {
    slug: "patrols",
    title: "Schedule a patrol",
    intro:
      "Only a worker configured for your account and repository can process a queued patrol. Ask your operator to confirm access before scheduling.",
    steps: [
      [
        "Choose a repository",
        "The current review worker checks one approved src/health.ts module per patrol. Advanced preferences are saved for future monitoring.",
      ],
      [
        "Choose draft or scheduled",
        "Choose Save a draft, Queue now or Schedule for later. Enter scheduled times in your local time zone. Scheduled requests enter QUEUED immediately. The browser converts the time to UTC.",
      ],
      [
        "Queue or cancel",
        "Use Queue patrol on a draft. You can cancel a draft or queued request. QUEUED confirms storage only. Watch Patrol details for the first worker event.",
      ],
    ],
    action: "Open Night Patrol",
    to: "/dashboard/patrol",
  },
  {
    slug: "activity",
    title: "Activity and reports",
    intro:
      "Dashboard views show records returned by your account’s API. Empty lists are expected until records exist.",
    steps: [
      [
        "Follow the stream",
        "Open Live Activity, choose a repository and filter by agent, severity or message. The view holds the latest 250 received events. Changing repositories opens a new stream.",
      ],
      [
        "Investigate an incident",
        "Select View incident for the saved details. In Execution History, expand Step timeline to inspect available steps. Agents shows the planned workflow.",
      ],
      [
        "Review results",
        "Pull Requests and Quality Reports list available records. In Morning Reports, choose Export Markdown on an existing report. The report lists checks and any outstanding review.",
      ],
    ],
    action: "View activity",
    to: "/dashboard/activity",
  },
  {
    slug: "settings",
    title: "Account and settings",
    intro:
      "Use Settings to manage preferences and review the sessions associated with your account.",
    steps: [
      [
        "Choose defaults",
        "Enter a time zone such as Asia/Kolkata and a default duration in minutes. Save preferences before opening a new patrol.",
      ],
      [
        "Check notifications",
        "Report notifications stores a preference. Delivery is unavailable. Integrations lists provider status only.",
      ],
      [
        "End your session",
        "Review session expiry times. Open your name in the dashboard sidebar and choose Sign out on each device you use.",
      ],
    ],
    action: "Open settings",
    to: "/dashboard/settings",
  },
  {
    slug: "help",
    title: "Troubleshooting",
    intro:
      "Start with the symptom you see. Check for an existing record before resubmitting a form.",
    steps: [
      [
        "Cannot reach the API",
        `Check the API process and your authorized connection. Open ${apiBase}health and ${apiBase}ready. Health checks the process and readiness checks database connectivity.`,
      ],
      [
        "Returned to login",
        "Sign in again. Use localhost consistently for both services during development and allow session cookies. A record belonging to another account will be unavailable.",
      ],
      [
        "Patrol still queued",
        "Check the scheduled time and ask your operator to verify the worker and repository configuration. You can cancel a queued request. A connected activity stream can remain empty even when the API is healthy.",
      ],
    ],
    action: "Sign in",
    to: "/login",
  },
];
export function DocsPage() {
  const { topic = "start" } = useParams();
  const [query, setQuery] = useState("");
  const index = guide.findIndex((item) => item.slug === topic);
  const current = guide[index],
    next = guide[index + 1];
  const results = guide.filter((item) =>
    [item.title, item.intro, ...item.steps.flat()]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  if (!current) return <NotFoundPage />;
  return (
    <>
      <Navbar />
      <main className="wrap manual">
        <aside>
          <small className="eyebrow">Documentation</small>
          <label className="search flex min-w-0 items-center gap-3 rounded-lg border border-bat-border bg-bat-surface px-3 py-2 transition focus-within:border-bat-gold focus-within:ring-2 focus-within:ring-bat-gold/20">
            <Search
              className="h-4 w-4 shrink-0 text-bat-muted"
              aria-hidden="true"
            />
            <input
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm text-bat-text outline-none placeholder:text-bat-muted"
              type="search"
              aria-label="Search documentation"
              placeholder="Search guides"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <nav aria-label="Guide topics">
            {results.map((item) => (
              <Link
                key={item.slug}
                to={`/docs/${item.slug}`}
                aria-current={topic === item.slug ? "page" : undefined}
                onClick={() => setQuery("")}
              >
                {item.title}
              </Link>
            ))}
          </nav>
          {!results.length && (
            <p role="status">No matching guides. Try “patrol”.</p>
          )}
        </aside>
        <section key={topic}>
          <small>
            <BookOpen /> USER GUIDE / 0{index + 1}
          </small>
          <h1>{current.title}</h1>
          <p>{current.intro}</p>
          <ol>
            {current.steps.map(([heading, body]) => (
              <li key={heading}>
                <h3>{heading}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
          <div className="row">
            <Link className="btn" to={current.to}>
              {current.action}
              <ArrowRight />
            </Link>
            {next && (
              <Link to={`/docs/${next.slug}`}>Next · {next.title} →</Link>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
