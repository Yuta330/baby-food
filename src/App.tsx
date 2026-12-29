import { useState } from 'react';
import { AppDataProvider } from './context/AppDataContext';
import { ToastProvider } from './components/common/Toast';
import { NavBar } from './components/layout/NavBar';
import { WeekPlannerPage } from './components/planner/WeekPlannerPage';
import { CookedPage } from './components/cooked/CookedPage';
import { MasterPage } from './components/master/MasterPage';
import { WeekSummaryPage } from './components/summary/WeekSummaryPage';
import { SettingsPage } from './components/settings/SettingsPage';
import { getMonday, toDateKey } from './utils/date';

export type Tab = 'planner' | 'cooked' | 'master' | 'summary' | 'settings';

function App() {
  const [tab, setTab] = useState<Tab>('planner');
  const [startArranging, setStartArranging] = useState(false);
  const now = new Date();
  const today = toDateKey(now);
  const todayWeekStart = getMonday(now);
  const [weekStartDate, setWeekStartDate] = useState(todayWeekStart);

  const changeTab = (next: Tab) => {
    setStartArranging(false);
    setTab(next);
  };

  return (
    <AppDataProvider>
      <ToastProvider>
        <NavBar current={tab} onChange={changeTab} today={today} />
        {tab === 'planner' && (
          <WeekPlannerPage
            weekStartDate={weekStartDate}
            onWeekChange={setWeekStartDate}
            today={today}
            todayWeekStart={todayWeekStart}
            startArranging={startArranging}
          />
        )}
        {tab === 'cooked' && (
          <CookedPage
            weekStartDate={weekStartDate}
            today={today}
            todayWeekStart={todayWeekStart}
            onAssign={(week) => {
              setWeekStartDate(week);
              setStartArranging(true);
              setTab('planner');
            }}
          />
        )}
        {tab === 'master' && <MasterPage />}
        {tab === 'summary' && (
          <WeekSummaryPage
            weekStartDate={weekStartDate}
            onWeekChange={setWeekStartDate}
            todayWeekStart={todayWeekStart}
          />
        )}
        {tab === 'settings' && <SettingsPage today={today} />}
      </ToastProvider>
    </AppDataProvider>
  );
}

export default App;
