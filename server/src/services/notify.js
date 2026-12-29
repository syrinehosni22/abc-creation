import { Notification, getSettings } from '../models/index.js';
import { client, mail } from './mail.js';

/** Prévient l'équipe dans l'administration, et par e-mail si l'envoi est configuré. N'interrompt jamais la demande du client. */
export async function notify(kind, title, text, link) {
  try {
    await Notification.create({ kind, title, text, link });
    const s = await getSettings(), to = s.notifyEmail || s.email;
    if (to) mail(to, title, [text], { label: 'Ouvrir dans l’administration', url: client(link) });
  } catch (e) { console.error('Notification :', e.message); }
}
