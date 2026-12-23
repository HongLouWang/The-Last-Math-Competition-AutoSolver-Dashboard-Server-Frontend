import { useEffect, useState } from "react";
import { logout } from "./api/client";
import { AuthGate } from "./auth/AuthGate";
import { ConfigPage } from "./pages/Config";
import { OverviewPage } from "./pages/Overview";
import { ProblemDetailPage } from "./pages/ProblemDetail";
import { ProblemsPage } from "./pages/Problems";
import { PullRequestsPage } from "./pages/PullRequests";
import { ReworkPage } from "./pages/Rework";
import { TaskDetailPage } from "./pages/TaskDetail";
import { TasksPage } from "./pages/Tasks";

const NAV_ITEMS = [
  { hash: "#/", label: "Overview" },
  { hash: "#/problems", label: "Problems" },
  { hash: "#/tasks", label: "Tasks" },
  { hash: "#/prs", label: "Pull Requests" },
  { hash: "#/config", label: "Config" },
  { hash: "#/rework", label: "Rework" },
] as const;

function currentRoute(): string {
  const h = window.location.hash || "#/";
  return h.startsWith("#/") ? h : "#/";
}

function DashboardShell() {
  const [route, setRoute] = useState<string>(currentRoute);

  useEffect(() => {
    const onHash = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  let page = <OverviewPage />;
  const probMatch = /^#\/problems\/(\d{11})$/.exec(route);
  const taskMatch = /^#\/tasks\/([0-9a-fA-F-]{36})$/.exec(route);
  if (probMatch) page = <ProblemDetailPage id={probMatch[1]} />;
  else if (taskMatch) page = <TaskDetailPage id={taskMatch[1]} />;
  else if (route === "#/problems") page = <ProblemsPage />;
  else if (route === "#/tasks") page = <TasksPage />;
  else if (route === "#/prs") page = <PullRequestsPage />;
  else if (route === "#/config") page = <ConfigPage />;
  else if (route === "#/rework") page = <ReworkPage />;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <strong>TLMC AutoResolver</strong>
        </div>
        <nav className="topbar-nav" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active =
              item.hash === "#/" ? route === "#/" : route === item.hash || route.startsWith(`${item.hash}/`);
            return (
              <a key={item.hash} href={item.hash} className={active ? "nav-link active" : "nav-link"}>
                {item.label}
              </a>
            );
          })}
        </nav>
        <button type="button" onClick={() => logout()}>
          Log out
        </button>
      </header>
      <main className="main-content">{page}</main>
    </div>
  );
}

export default function App() {
  return (
    <AuthGate>
      <DashboardShell />
    </AuthGate>
  );
}
