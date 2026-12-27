# Slate & Chalk

A home education planner you run at home. Plan the year, teach lessons on your child's own screen, and keep the records a council might ask for.

| Your child's screen | Your screen |
|---|---|
| ![A spelling activity on the child's screen](public/screens/child.jpg) | ![The adult's screen, showing each answer as it comes in](public/screens/teach.jpg) |
| **The week** | **Making a lesson** |
| ![A week's timetable](public/screens/plan.jpg) | ![The lesson builder with its preview](public/screens/builder.jpg) |
| **A ready-made year** | **A planning pack** |
| ![Three levels of ready-made plan for Year 1](public/screens/plans.jpg) | ![Making a planning pack to download](public/screens/pack.jpg) |
| **Progress** | **The guide** |
| ![Progress by subject](public/screens/progress.jpg) | ![The guide to home education law](public/screens/guide.jpg) |

It's for one household in the UK, with one child or several. Everything is stored on your own computer or server.

## What it does

- **Teach.** Your child works through the day's lessons on a tablet or laptop. You see every answer on yours, and can move them on, mark work and add photos of what they did on paper.
- **Plan.** Set your terms and holidays, make a weekly timetable for each child, and add units (runs of lessons on one topic). The app puts the lessons in the right slots and moves them when a day is missed.
- **Start from a ready-made year.** Reception to Year 6, each at three levels: Essentials, Recommended and Advanced. Use one as it is, change it, or take it out again. They're in [`plan-packs`](plan-packs). No qualified teacher has checked them, so read a lesson through before you teach it.
- **Or plan it yourself.** Download a planning pack for your child's year with the curriculum goals, your teaching days, the legal rules, a guide to planning, worked examples and blank planners. Fill in the workbook, load it back, and the lessons go into the calendar.
- **Keep records.** Weekly logs, half-term reviews, a reading log, trips and clubs, and photos of work. Download any of it.
- **Follow a curriculum.** England (Key Stages 1 to 4, ages 5 to 16), Scotland, Wales and Northern Ireland are included. You can add your own.
- **Know the rules.** Plain guides to the law in each UK nation, policies and letters to fill in, a log of contact with the council, and reminders.
- **Share it.** Invite another parent, a tutor or a grandparent. Each has their own sign-in, and you choose whether they can change things or only look.

## Install

You need a computer that stays on, with [Docker](https://docs.docker.com/get-started/get-docker/) and Git. A small home server, an old laptop or a 64-bit Raspberry Pi is fine. The commands are for Linux.

**1. Get the files and run the setup.**

```sh
git clone https://github.com/JakeFlanagan/Slate-and-Chalk.git
cd Slate-and-Chalk
./setup.sh
```

It asks which address you'll open the app at, and suggests your computer's own. Then it makes up the passwords, saves them in a file called `.env`, downloads the app and starts it.

**2. Open the address.** The first visit asks you to make your account and add your child. Do this straight away: whoever gets there first becomes the owner. After that, people can only join with an invitation from Settings.

If the page doesn't open, `docker compose logs app` says why.

## Settings

These go in `.env`. After changing one, run `docker compose up -d` again.

| Setting | Needed | What it is |
|---|---|---|
| `BETTER_AUTH_URL` | yes | The address you type to open the app, starting with `http://` or `https://`. Sign-in and invitation links depend on it. |
| `BETTER_AUTH_SECRET` | yes | A long random secret that protects sign-ins. At least 32 characters. Changing it signs everyone out. |
| `SLATE_DB_PASSWORD` | yes | The app's database password. Letters and numbers only. |
| `POSTGRES_PASSWORD` | yes | The database's admin password. The app never uses it. |
| `TRUSTED_PROXIES` | no | How many reverse proxies sit in front of the app. Use `0` if you open it directly, `1` behind one proxy. The default is 1. |
| `SMTP_URL` | no | Your mail server, like `smtps://user:password@mail.example.com:465`. |
| `MAIL_FROM` | with `SMTP_URL` | Who emails come from, like `Slate & Chalk <school@example.com>`. |

You can leave email out. Invitations are then links you copy and send yourself, and password reset links appear in `docker compose logs app`.

The Docker setup fills in these for you. You only need them if you run the app without Docker.

| Setting | What it is |
|---|---|
| `DATABASE_URL` | Where the database is, like `postgres://slate:password@localhost:5432/slate`. The user must not be a database superuser. |
| `STORAGE_DIR` | The folder for photos and files. The default is `/data/files`. |
| `MAIL_DIR` | For testing. Emails are saved in this folder and not sent. |

## Using it at home

Any device on your home network can open the address in `BETTER_AUTH_URL`. Ask your router to always give the computer the same address, or it may change after a restart.

To set up your child's screen, open `/child` on their device and type the six-digit code from the Teach page. They don't need an account.

Plain `http` isn't encrypted. That's fine on a home network you trust, but not over the internet.

## Using it away from home

The safest way is a VPN into your home network, such as WireGuard. Nothing changes in the app.

To put it on the internet, use a reverse proxy with HTTPS (a program that sits in front of the app and handles encryption). With [Caddy](https://caddyserver.com), the whole setup is:

```
school.example.com {
	reverse_proxy localhost:3000
}
```

Then:

1. In `.env`, set `BETTER_AUTH_URL=https://school.example.com` and `TRUSTED_PROXIES=1`.
2. In `docker-compose.yml`, change `"3000:3000"` to `"127.0.0.1:3000:3000"`, so nobody can go round the proxy.
3. Run `docker compose up -d`.

With nginx, also pass on the `Host` and `X-Forwarded-For` headers and set `client_max_body_size 150m` so photos upload. If your proxy runs in Docker, `docker-compose.override.yml.example` shows how to join its network.

## Updates

```sh
git pull
docker compose pull
docker compose up -d
```

The database is updated when the app starts. Take a backup first.

## Backups

There are two things to back up, and only the first is automatic.

**The database** has your plans, records and accounts. It's copied to `backups` every night and the last 14 are kept. `docker compose ps` shows the backup as unhealthy if the newest is over a day old.

**Photos and files** are not in those backups. They're in the `data` folder. Copy it yourself:

```sh
sudo tar czf slate-photos-$(date +%F).tar.gz data
```

Keep copies of both on another disk or computer, along with your `.env`. They hold your children's details, so store them somewhere private.

To put a database backup back, move the old database aside and load the backup into a new one:

```sh
docker compose down
sudo mv postgres postgres-old
docker compose up -d --wait db
sudo cat backups/slate-20270104-0300.dump | docker compose exec -T db pg_restore -U slate -d slate --no-owner
docker compose up -d
```

You can also download everything, photos included, from Settings, under Export and delete. That copy is for keeping or moving elsewhere. The app can't load it back in.

## Development

You need Node 22 and Docker.

```sh
npm ci
npm run db:up
```

Make a file called `.env.local`. For the secret, paste in what `openssl rand -hex 32` prints:

```
DATABASE_URL=postgres://slate:slate@localhost:5433/slate
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
STORAGE_DIR=./.data/files
```

Then `npm run dev`. To build the Docker image yourself, run `docker build -t ghcr.io/jakeflanagan/slate-and-chalk .`

| Command | What it does |
|---|---|
| `npm test` | Unit and database tests |
| `npm run build && npm run test:e2e` | Browser tests |
| `npm run typecheck` and `npm run lint` | Code checks |
| `npm run db:generate` | Makes a migration after a change in `src/db/schema` |
| `npm run build && npm run screens` | Takes the pictures above again |

Lesson files are described in [docs/PACK_FORMAT.md](docs/PACK_FORMAT.md), the ready-made plans in [plan-packs/FORMAT.md](plan-packs/FORMAT.md), and how the app protects your data in [docs/SECURITY.md](docs/SECURITY.md).

## Licence

Copyright (C) 2026 Jake Flanagan

Slate & Chalk is free software under the [GNU Affero General Public License, version 3](LICENSE). You can use, change and share it. If you share a changed version, or let other people use one over a network, you must give them its source code under the same licence. It comes with no warranty.

The curriculum text in `packs/curricula` is not covered by that licence. It contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/):

| Curriculum | Source |
|---|---|
| England | [National Curriculum in England](https://www.gov.uk/government/collections/national-curriculum), Department for Education. The Key Stage 1 objectives are shortened, and its PSHE and RE objectives are not from the National Curriculum. |
| Scotland | [Curriculum for Excellence: experiences and outcomes](https://education.gov.scot/curriculum-for-excellence/curriculum-for-excellence-documents/experiences-and-outcomes/), Education Scotland |
| Wales | [Curriculum for Wales: statements of what matters code](https://www.gov.wales/curriculum-wales-statements-what-matters-code), Welsh Government |
| Northern Ireland | [Education (Curriculum Minimum Content) Order (Northern Ireland) 2007](https://www.legislation.gov.uk/nisr/2007/46/made) |

The fonts (Andika, Baloo 2, Figtree, Fredoka, Gochi Hand, Nunito Sans and Outfit) come from Google Fonts when the app is built, under the [SIL Open Font License 1.1](https://openfontlicense.org).
