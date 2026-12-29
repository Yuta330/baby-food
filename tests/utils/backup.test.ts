import { describe, expect, it } from 'vitest';
import type { AppData, AppSettings } from '../../src/types';
import { createBackupFile, isBackupDue, parseBackupFile } from '../../src/utils/backup';

const appData = (settings: AppSettings, menuDate?: string): AppData => ({
  ingredients: [],
  recipes: [],
  cookedDishes: [],
  settings,
  weekPlans: [
    {
      weekStartDate: '2026-11-02',
      days: [
        { date: '2026-11-02', meals: [{ id: 'empty', entries: [] }] },
        ...(menuDate
          ? [{ date: menuDate, meals: [{ id: 'm', entries: [{ id: 'e', ingredientId: 'i' }] }] }]
          : []),
      ],
    },
  ],
});

describe('isBackupDue', () => {
  it('最後に保存した日から30日たったら促す', () => {
    const data = appData({ lastBackupDate: '2026-12-01' }, '2026-01-01');
    expect(isBackupDue(data, '2026-12-30')).toBe(false);
    expect(isBackupDue(data, '2026-12-31')).toBe(true);
  });

  it('一度も保存していなければ、最初に献立を入れた日から数える', () => {
    expect(isBackupDue(appData({}, '2026-11-03'), '2026-12-02')).toBe(false);
    expect(isBackupDue(appData({}, '2026-11-03'), '2026-12-03')).toBe(true);
    expect(isBackupDue(appData({}), '2027-12-31')).toBe(false);
  });

  it('「あとで」を選んだ期間は促さず、その日になったらまた促す', () => {
    const data = appData({ lastBackupDate: '2026-11-01', backupSnoozedUntil: '2026-12-20' });
    expect(isBackupDue(data, '2026-12-19')).toBe(false);
    expect(isBackupDue(data, '2026-12-20')).toBe(true);
  });
});

describe('parseBackupFile', () => {
  const restore = (exportedAt?: string) =>
    parseBackupFile(
      JSON.stringify({
        schemaVersion: 2,
        exportedAt,
        data: appData({
          babyBirthday: '2026-01-01',
          lastBackupDate: '2026-10-01',
          backupSnoozedUntil: '2026-12-31',
        }),
      }),
    ).settings;

  it('ファイルを作った日を最後に保存した日とし、「あとで」は引き継がない', () => {
    const settings = restore('2026-12-10T12:00:00.000Z');
    expect(settings.lastBackupDate).toMatch(/^2026-12-1[01]$/);
    expect(settings.backupSnoozedUntil).toBeUndefined();
    expect(settings.babyBirthday).toBe('2026-01-01');
  });

  it('作った日のわからないファイルも復元できる', () => {
    expect(restore().lastBackupDate).toBeUndefined();
    expect(restore('x').lastBackupDate).toBeUndefined();
  });

  it('作った料理も保存・復元する。登録できるようになる前のファイルでは空にする', () => {
    const cookedDishes = [{ id: 'c', recipeId: 'soup', count: 3, date: '2026-12-27' }];
    const file = createBackupFile({ ...appData({}), cookedDishes });
    expect(parseBackupFile(JSON.stringify(file)).cookedDishes).toEqual(cookedDishes);
    const old = { ...file, data: { ...file.data, cookedDishes: undefined } };
    expect(parseBackupFile(JSON.stringify(old)).cookedDishes).toEqual([]);
  });
});
