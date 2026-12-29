import { useState } from 'react';
import { AppDataProvider } from './context/AppDataContext';
import { ToastProvider } from './components/common/Toast';
import { NavBar } from './components/layout/NavBar';
import { WeekPlannerPage } from './components/planner/WeekPlannerPage';
import { MasterPage } from './components/master/MasterPage';
import { WeekSummaryPage } from './components/summary/WeekSummaryPage';
import { SettingsPage } from './components/settings/SettingsPage';
import { getMonday, toDateKey } from './utils/date';

export type Tab = 'planner' | 'master' | 'summary' | 'settings';

function App() {
  const [tab, setTab] = useState<Tab>('planner');
  const now = new Date();
  const today = toDateKey(now);
  const todayWeekStart = getMonday(now);
  const [weekStartDate, setWeekStartDate] = useState(todayWeekStart);

  return (
    <AppDataProvider>
      <ToastProvider>
        <NavBar current={tab} onChange={setTab} today={today} />
        {tab === 'planner' && (
          <WeekPlannerPage
            weekStartDate={weekStartDate}
            onWeekChange={setWeekStartDate}
            today={today}
            todayWeekStart={todayWeekStart}
          />
        )}
        {tab === 'master' && <MasterPage />}
        {tab === 'summary' && (
          <WeekSummaryPage
            weekStartDate={weekStartDate}
            onWeekChange={setWeekStartDate}
            today={today}
            todayWeekStart={todayWeekStart}
          />
        )}
        {tab === 'settings' && <SettingsPage today={today} />}
      </ToastProvider>
    </AppDataProvider>
  );
}

export default App;
