import { PRIVACY_URL } from '../lib/links.js';
import { scene } from './art.js';
import { attempt } from './shared.js';

const $ = (id) => document.getElementById(id);

$('privacy').href = PRIVACY_URL;
$('scene').append(scene({ count: 52, laid: 37, width: 1200, height: 300, wallHeight: 100 }));

async function answer(tracking) {
  if (await attempt($('error'), 'updateSettings', { tracking })) location.replace('dashboard.html');
}
$('yes').addEventListener('click', () => answer(true));
$('no').addEventListener('click', () => answer(false));
