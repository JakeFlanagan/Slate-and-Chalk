# Security

The app holds children's names, dates of birth, work and photos. This page says how it looks after them, and what it can't do.

## Who can see what

- Only people you invite can make an account. Sign-up closes once the first account exists.
- There are three roles. Owners can do everything, teachers can plan and change records, and viewers can only look. The server checks the role on every change.
- Removing someone takes effect straight away, including for photos.
- A child's screen is paired with a six-digit code that works once and lasts ten minutes. It opens that child's lessons and nothing else. You can unpair it from the Teach page.
- Invitation links are shown only to owners. Anyone with the link can use it, so send it privately.

## How it's protected

- Passwords need at least 10 characters and are stored hashed. Reset links work once, for an hour, and sign you out everywhere.
- Repeated guesses at passwords, pairing codes and reset links are blocked for a while.
- Every household record is behind row-level security in Postgres, so a mistake in the app's code still can't fetch another household's rows. The app won't start with a database user that skips those rules.
- Photos are checked by their contents, given a random name, and sent only to people allowed to see them.
- Imported lesson files are checked against strict limits before anything is saved. HTML in notes, policies and letters is shown as text.
- Pages can't load anything from other sites or be shown inside another site's frame.
- The app only contacts another site when you ask it to: the "Check gov.uk for changes" button asks GOV.UK when its pages last changed. If you set up a mail server, it sends email through that.
- The app won't start with a short or example secret.
- The containers can't gain extra privileges, and their own files are read-only. The database isn't reachable from your network.

## What it doesn't do

- There's no two-step sign-in.
- Files on the disk aren't encrypted by the app. Use disk encryption if the computer could be stolen.
- Database backups aren't encrypted either.
- Plain `http` can be read by others on the same network. Use HTTPS or a VPN outside your home.
- Without an email server, password reset links are written to the app's log. Anyone who can read the log can use them.
- The content security policy allows inline scripts, because Next.js needs them.
- Nobody outside the project has tested its security.

## Looking after your install

- Keep `.env`, `data`, `postgres` and `backups` private.
- Keep Docker, the computer and the app up to date.
- Set `TRUSTED_PROXIES` to the real number of proxies. If it's too high, someone could dodge some of the limits on guessing.

## Reporting a problem

Please don't open a public issue. Use "Report a vulnerability" on the repository's Security tab.
