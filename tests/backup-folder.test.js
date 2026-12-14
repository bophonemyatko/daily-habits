import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanBackupDir, prettyBackupDir } from '../js/domain/backup-folder.js';

test('accepts home and absolute folders, tidying slashes and spaces', () => {
  assert.equal(cleanBackupDir('  ~/Documents/Claude/Habit Track/backups/ '), '~/Documents/Claude/Habit Track/backups');
  assert.equal(cleanBackupDir('~//iCloud//Backups'), '~/iCloud/Backups');
  assert.equal(cleanBackupDir('/Volumes/Drive/Habits'), '/Volumes/Drive/Habits');
});

test('refuses paths that are not a clear folder', () => {
  for (const bad of ['', '   ', 'Documents/x', '~', '~/', '/', '~/a/../b', '~/./a', null, undefined]) {
    assert.equal(cleanBackupDir(bad), null, String(bad));
  }
});

test('shows a folder as a readable trail', () => {
  assert.equal(prettyBackupDir('~/Documents/Claude/Habit Track/backups'), 'Documents › Claude › Habit Track › backups');
  assert.equal(prettyBackupDir('/Volumes/Drive/Habits'), '/Volumes › Drive › Habits');
});
