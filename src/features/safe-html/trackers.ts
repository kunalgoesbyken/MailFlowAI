export const TRACKER_HOSTS = [
  'mailtrack.io',
  'mltrk.io',
  'mailfoogae.appspot.com',
  't.yesware.com',
  'r.superhuman.com',
  'emltrk.com',
  'bl-1.com',
  'getnotify.com',
  'mailstat.us',
  'pixel.app.returnpath.net',
  'track.customer.io',
  'open.convertkit-mail.com',
  'open.convertkit-mail2.com',
];

export const TRACKER_PATH_MARKERS = ['/track/open', '/wf/open', '/open.php', '/open.gif', '/pixel.gif', '/e/o/', '/trk/open'];

export const TRACKER_MAX_SIZE_PX = 2;

const matchesHost = (host: string, tracker: string): boolean => host === tracker || host.endsWith(`.${tracker}`);

export const isTrackerUrl = (url: URL): boolean => {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  return TRACKER_HOSTS.some((tracker) => matchesHost(host, tracker)) || TRACKER_PATH_MARKERS.some((marker) => path.includes(marker));
};
