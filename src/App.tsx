import { AppShell } from "./app/AppShell";
import { useHashRoute } from "./app/router";
import { TelemetryProvider } from "./app/TelemetryContext";
import { ThemeProvider } from "./app/ThemeContext";
import { AuthGate } from "./auth/AuthGate";
import { ToastProvider } from "./components/ui/ToastProvider";
import { I18nProvider } from "./i18n/I18nContext";
import { ActivityPage } from "./pages/Activity";
import { ConfigPage } from "./pages/Config";
import { OverviewPage } from "./pages/Overview";
import { ProblemDetailPage } from "./pages/ProblemDetail";
import { ProblemsPage } from "./pages/Problems";
import { PullRequestsPage } from "./pages/PullRequests";
import { ReworkPage } from "./pages/Rework";
import { TaskDetailPage } from "./pages/TaskDetail";
import { TasksPage } from "./pages/Tasks";

function DashboardRouter() {
  const { pathname } = useHashRoute();

  let page = <OverviewPage />;
  const probMatch = /^\/problems\/(\d{11})$/.exec(pathname);
  const taskMatch = /^\/tasks\/([0-9a-fA-F-]{36})$/.exec(pathname);
  if (probMatch) page = <ProblemDetailPage id={probMatch[1]} />;
  else if (taskMatch) page = <TaskDetailPage id={taskMatch[1]} />;
  else if (pathname === "/problems") page = <ProblemsPage />;
  else if (pathname === "/tasks") page = <TasksPage />;
  else if (pathname === "/prs") page = <PullRequestsPage />;
  else if (pathname === "/activity") page = <ActivityPage />;
  else if (pathname === "/config") page = <ConfigPage />;
  else if (pathname === "/rework") page = <ReworkPage />;

  return <AppShell pathname={pathname}>{page}</AppShell>;
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <AuthGate>
            <TelemetryProvider>
              <DashboardRouter />
            </TelemetryProvider>
          </AuthGate>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
