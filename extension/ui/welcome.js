import { PRIVACY_URL } from '../lib/links.js';
import { horizon } from './art.js';
import { attempt } from './shared.js';

const $ = (id) => document.getElementById(id);

$('privacy').href = PRIVACY_URL;
$('scene').append(horizon({ light: 0.7 }));

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const things = new FormData(event.target).getAll('thing');
  const tracking = event.submitter?.value === 'yes';
  if (await attempt($('error'), 'updateSettings', { things, tracking })) location.replace('dashboard.html');
});
