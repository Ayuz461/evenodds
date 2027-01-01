# EvenOdds: build spec

**One line:** a ticket sale for IPL-level demand where bots gain nothing from being fast, and little from having many accounts.

**Status:** not started. Build this second (Days 6 to 9), after OnceOnly.

## 1. What it does

First come, first served rewards the fastest script. EvenOdds changes that in two steps:

1. **A draw.** Everyone who enters during the window has the same chance, whether they entered first or last.
2. **Grouping.** Accounts that look like one person share one chance, unless they pass an extra check.

Anyone can re-run the draw and confirm the winners.

**It is a demo.** It uses an invented match and pretend payments. No IPL logos, team names or real money, and it is not connected to IRCTC, BookMyShow or any real seller.

## 2. Scope

**Must have (version 1)**

- Sign in with Google (basic profile only)
- One entry per account per sale
- Duplicate-account flags and grouping, with a reason shown for each flag
- Sealed entry list and a public random draw
- 10-minute pretend payment; unpaid seats go to the next person
- A page to enter, see results and check the draw in the browser
- A bot attacker and three sale designs to compare
- Automated tests, CI/CD, Docker, live deployment, metrics and logs

**Cut first if late**

- Nice-looking charts on the comparison page. A plain table is enough.

**Not in version 1**

- Real payments, seat maps, ticket transfer, entry-gate scanning
- Machine learning
- Real phone or ID checks

## 3. Tech stack

| Part | Choice | Why |
| --- | --- | --- |
| Language | TypeScript everywhere | One language for API and page |
| API | Node + Fastify | Small, fast, clear |
| Page | React + Vite | Most requested frontend in the job study |
| Database and jobs | Postgres | Unique rules and job rows do the work, so no Redis |
| Random number | drand public beacon | Public, and nobody can choose the value |
| Sign-in | Google OpenID Connect | Easy for anyone to try |
| Load test | k6 | Standard |

## 4. Data

| Table | Main columns | Rules |
| --- | --- | --- |
| `users` | id, google_sub, email_normalised | `google_sub` unique. Never use email as the identity |
| `sales` | id, mode, seats, opens_at, closes_at, drand_round, list_hash, sealed_at, status | status: `open`, `sealing`, `sealed`, `drawn`, `finished`, `void` |
| `entries` | id (random UUID), sale_id, user_id, device_hash, payment_hash, created_at | unique (sale_id, user_id) |
| `flags` | sale_id, entry_a, entry_b, reason | One row per link, so each group can be explained |
| `checks` | sale_id, entry_id, mock_phone_hash | unique (sale_id, mock_phone_hash) |
| `chances` | id (random UUID), sale_id, entry_id | One per single account or group. This list is sealed |
| `results` | sale_id, chance_id, rank, status, hold_until | status: `waiting`, `held`, `paid`, `expired` |
| `jobs` | id, type, sale_id, status, attempts, lease_until | unique (sale_id, type) for one-time steps |

Device and payment values are stored only as keyed hashes. Delete live-challenge data after 30 days and say so on the page.

## 5. How a sale runs

**Step 1: Enter.** `INSERT ... ON CONFLICT DO NOTHING`. Entering twice returns the first entry. No seat counter is touched, so entries don't wait for each other.

**Step 2: Flag and group.** When the window closes, link accounts that share:

- the same device cookie (a random ID we set, not browser fingerprinting)
- the same mock payment token
- the same email after removing Gmail dots and `+tags`

Connected accounts form a group (union-find). A group gets one chance. The entry with the lowest random ID represents it.

An account can leave its group by passing an extra check with a mock phone number not used by anyone else in that sale. This keeps flatmates from being punished, and makes each extra chance cost a bot something.

Shared IP address is **never** enough to flag someone.

**Step 3: Seal.** Publish the sorted chance IDs and the SHA-256 of that list. Publish random IDs only, never names or emails. Each fan can see their own chance ID.

**Step 4: Draw.** The drand round is fixed when the sale is created, and comes out at least 10 minutes after closing. Sort by:

`SHA-256(sale_id | drand_round | random_value | chance_id)`

The first N win. The rest are the waitlist, in order.

> **Critical rule:** sealing must finish before the chosen round comes out. If it doesn't, the random value was already public, so that draw cannot be trusted. Mark it `void`, pick a new future round, and record this publicly.

**Step 5: Pay.** Winners have 10 minutes. Paying is one conditional update: only if the status is `held` and the time is not over. If it expires, the next person gets a hold. The database must make it impossible to have more than N seats held or paid.

**Every step can run twice safely.** Running the draw again gives the same winners.

## 6. Three sale designs to compare

| Mode | How it works | Purpose |
| --- | --- | --- |
| `first_come` | Lock the seat count, sell until empty | The usual design |
| `draw_only` | Draw, no grouping | Shows what the draw alone fixes |
| `draw_grouped` | Draw with grouping | The full design |

Use the same users, bots and seat count in all three.

## 7. The bot attacker

- **Attacker A (mine):** 500 accounts, instant requests, limited devices and payment tokens.
- **Attacker B (a friend's):** written without seeing the grouping rules.
- **Normal fans:** 5,000, entering at random times. Some share a device or a network, like flatmates.
- **Seats:** 500.

The attacker only ever targets EvenOdds. It is not a tool for real ticket sites, and the repo must say so.

Test sign-in exists only in the test environment. The app must refuse to start in production if test sign-in is on. Write a test for that.

**Expected results by arithmetic, to check the simulation (not results to quote):**

- `draw_only`: 500 of 5,500 chances, so the bot should win about 9%, or 45 seats.
- `draw_grouped`, if grouping were perfect: 1 chance, so well under 1 seat.
- `first_come`: a bot fast enough could take every seat.

If the simulation is far from these, look for a bug first.

## 8. API

- `GET /sales/:id`
- `POST /sales/:id/entries`: enter
- `GET /sales/:id/me`: my entry, any flag and its reason, my result
- `POST /sales/:id/checks`: pass the extra check
- `GET /sales/:id/proof`: sealed list, hash, drand round and results
- `POST /sales/:id/payments`: pretend payment
- `GET /health`, `GET /metrics`

Rate limit by account, not by IP.

## 9. Browser checker

The page downloads the sealed list, gets the random value **directly from drand**, recalculates the order and compares it with the published winners. It shows a clear match or mismatch.

Read the chain details from drand's own `/info` endpoint. Use `drand-client` to verify the value, and check that it still works with current drand servers.

## 10. CI/CD and monitoring

- On every pull request: type check, lint, unit tests, integration tests with Postgres.
- **OnceOnly runs against the entry and payment endpoints** and must find no double entry and no double payment.
- On merge: build, push, deploy, health check, go back to the previous image on failure.
- Metrics: entries per second, entry delay (p50, p95, p99), flags by reason, seconds between sealing and the drand round, seats held and paid.
- Alert if sealing is not finished 2 minutes before the round.

## 11. Milestones

| Day | Build | Done when |
| --- | --- | --- |
| 6 | Tables, Google sign-in, entry endpoint, `first_come` mode | A signed-in fan can enter once; 50 parallel entries still make one row |
| 7 | Seal, draw, waitlist, pretend payment | The draw gives the same winners twice; a late seal becomes `void`; never more than N seats |
| 8 | Grouping, extra check, attacker A, page with browser checker | The attack runs against all three modes and the page shows who won |
| 9 | OnceOnly in CI, deploy, dashboard | **Both projects are live** |

## 12. What to measure (Day 10)

| Measure | How | Compare with |
| --- | --- | --- |
| **Seats won by the bot** | At least 30 runs per mode; report the average and the spread | The three modes |
| Real fans wrongly grouped | Share of simulated fans who lost their own chance | Grouping by IP address |
| Attacker B | Same test | Attacker A |
| Speed | k6 on the entry endpoint: requests per second and p99 | `first_come` with a locked counter |
| Draw fairness | 10,000 simulated draws, chi-square test | Equal chances |
| Recovery | Kill the draw job 20 times | Same winners every time |

Report the weak results too. If attacker B wins more seats, say so and explain why.

## 13. Weak points to admit

- The bots are simulated. Results show how the design behaves, not how it would do against real touts.
- A bot with different devices, cards and phone numbers gets through. The design makes that expensive, not impossible.
- An organiser could add fake entries before sealing.
- Tickets leaked by insiders are outside what any booking system can fix.

## 14. Credit and licences

- glass-bowl (Apache-2.0), fairdraw (MIT) and fairpass (MIT) are useful to study. Credit anything reused in `NOTICE`.
- My own work: entry path, grouping, seal and draw jobs, attacker, browser checker.

## 15. Resume bullets (fill in only measured numbers)

- Built EvenOdds, a ticket sale for IPL-level demand; cut a simulated 500-account bot's share of seats from **[X]%** under first come first served to **[X]%**, while wrongly grouping **[X]%** of simulated fans.
- Handled **[X]** entries per second at **[X] ms** p99 with no double entries or extra seats, using TypeScript, React and Postgres; deployed on AWS with Docker, CI/CD and monitoring.
- Made every draw checkable in the browser with a sealed entry list and a public random beacon; **[X]** people took part in a live "beat the bot" sale.

## 16. I must be able to explain

1. Why a draw instead of a queue?
2. Can't a bot just make 1,000 accounts?
3. Why rules and not machine learning?
4. What happens to flatmates who get flagged?
5. You wrote the bots, so isn't the test rigged?
6. How do I know you didn't pick the winners?
7. Why must sealing finish before the random round?
8. How do you avoid selling a seat twice, including when payment and expiry happen together?
9. Why a unique rule instead of a lock?
10. What breaks first at 100 times the traffic?

**Write by hand, without AI:** the entry endpoint, the grouping function (union-find) and the draw function.
