import type { AppData } from '../types';
import { addDays, toDateKey } from './date';

export interface AppDataFile {
  schemaVersion: number;
  exportedAt: string;
  data: AppData;
}

const CURRENT_SCHEMA_VERSION = 2;
const BACKUP_INTERVAL_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;

export function createBackupFile(data: AppData): AppDataFile {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function parseBackupFile(raw: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('JSONとして読み込めませんでした。');
  }

  const file = parsed as Partial<AppDataFile> | undefined;
  const data = file?.data;
  if (!data || !Array.isArray(data.ingredients) || !Array.isArray(data.weekPlans)) {
    throw new Error('バックアップファイルの形式が正しくありません。');
  }

  const settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
  const recipes = Array.isArray(data.recipes) ? data.recipes : [];
  // 復元したデータは、このファイルを作った日の時点で保存済み
  const exportedAt = new Date(file?.exportedAt ?? '');
  const lastBackupDate = Number.isNaN(exportedAt.getTime()) ? undefined : toDateKey(exportedAt);
  return {
    ...data,
    settings: { ...settings, lastBackupDate, backupSnoozedUntil: undefined },
    recipes,
    // 作った料理を登録できるようになる前のファイルにはない
    cookedDishes: Array.isArray(data.cookedDishes) ? data.cookedDishes : [],
  };
}

/**
 * バックアップを促す時期か。最後に保存した日から30日たったら促す。
 * 一度も保存していなければ、最初に献立を入れた日から数える(使い始めてすぐには出さない)。
 */
export function isBackupDue(data: AppData, today: string): boolean {
  const { lastBackupDate, backupSnoozedUntil } = data.settings;
  if (backupSnoozedUntil && today < backupSnoozedUntil) return false;
  const since =
    lastBackupDate ??
    data.weekPlans
      .flatMap((week) => week.days)
      .filter((day) => day.meals.some((meal) => meal.entries.length > 0))
      .map((day) => day.date)
      .sort()[0];
  return since !== undefined && addDays(since, BACKUP_INTERVAL_DAYS) <= today;
}

export function buildBackupFilename(date: Date): string {
  return `baby-food-backup-${toDateKey(date)}.json`;
}
