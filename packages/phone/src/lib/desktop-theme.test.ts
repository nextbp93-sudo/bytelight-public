import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AppTheme } from '../types';
import { desktopRenderTheme } from './desktop-theme';

test('the Desktop skin is a reversible render layer', () => {
  const house: AppTheme = {
    mode: 'dark',
    id: 'cobalt',
    wallpaper: 'our-stars.jpg',
    skin: 'cosmos',
    customColors: { light: { accent: '#e6c15a' }, dark: { accent: '#e6c15a' } },
    desktopLook: { on: false, palette: ['#f7edda', '#251830', '#d58ea4', '#e6c15a', '#87a68d'] },
  };

  assert.equal(desktopRenderTheme(house), house);

  const borrowed = desktopRenderTheme({ ...house, desktopLook: { ...house.desktopLook, on: true } });
  assert.equal(borrowed.id, 'custom');
  assert.equal(borrowed.wallpaper, undefined);
  assert.equal(house.wallpaper, 'our-stars.jpg');
  assert.equal(house.skin, 'cosmos');

  const returned = { ...house, desktopLook: { ...house.desktopLook, on: false } };
  assert.equal(desktopRenderTheme(returned), returned);
  assert.equal(returned.wallpaper, 'our-stars.jpg');
  assert.equal(returned.customColors?.dark?.accent, '#e6c15a');
});
