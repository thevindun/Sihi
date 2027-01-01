import { PRIVACY_URL } from '../lib/links.js';
import { forest } from './art.js';
import { attempt } from './shared.js';

const $ = (id) => document.getElementById(id);

$('privacy').href = PRIVACY_URL;
$('scene').append(forest({ width: 1400, height: 800, at: 0.76, size: 0.66, lightsFrom: 0.52, count: 9, lit: 9, mood: 'curious' }));

async function answer(tracking) {
  if (await attempt($('error'), 'updateSettings', { tracking })) location.replace('dashboard.html');
}
$('yes').addEventListener('click', () => answer(true));
$('no').addEventListener('click', () => answer(false));
