# US9 Savings goals

Users can set a savings goal for anything they want, add money to it over time, and see whether they are on track to reach it by its date.

| ID | User story | Points |
|---|---|---|
| US9a | As a registered user, I want to create a savings goal with a target amount and date so that I have something to save toward. | 2 |
| US9b | As a registered user, I want to add money toward a savings goal so that my progress is recorded. | 2 |
| US9c | As a registered user, I want to see each goal's progress and whether I'm on track so that I know if I need to save more. | 1 |

**Post-conditions met:** a new goal is saved with $0 and appears on the Goals page (US9a). Money added is added to the goal's saved total (US9b). Each goal shows a progress bar and an on-track or behind status for its date (US9c).

## What users see

### Goals page (new "Goals" tab)

1. **Summary panel**: total saved across all goals out of the total of all targets, with one progress bar. It shows $0.00 of $0.00 until the first goal is created.
2. **New savings goal form** (left): what you're saving for (free text, no category), target amount, target date (must be after today, at most 10 years away), and a **Weekly / Monthly** savings plan.
3. **A card for each goal** (right, soonest target date first):
   - name, target, plan, a status pill, and edit and delete buttons
   - amount saved of the target, the percentage, and a green progress bar
   - **timeline**: one dot for each weekly or monthly checkpoint from the start date to the target date. The green line fills up to today. Passed checkpoints are solid, the current one has a ring, and future ones are hollow. Hovering a dot shows how much should be saved by that date. Because it sits under the progress bar at the same width, the user can see at a glance whether the money is keeping up with the time.
   - an advice line, for example "You're $110.00 behind your Nov 20 checkpoint. Put aside $216.67 a month to catch up and reach your goal on time."
   - **Add money** (the box suggests the amount needed per week or month)
   - **Savings history**: every amount added with its date. One added by mistake can be removed.

Editing a goal works like editing a transaction: the form on the left fills in and the card is highlighted.

### Dashboard

A **Your savings** panel sits under Recent transactions, in the same style as Budgets this month. It lists up to 5 goals with their status, a progress bar, "Saved $x of $y" and the target date. **Manage** opens the Goals page. Goals are not tied to a month, so the panel is the same in every month.

On phones the dashboard panels stack in this order: spending chart, recent transactions, your savings, budgets.

## How progress and status are worked out

All the numbers are calculated on the server in [`server/src/goalStatus.js`](../server/src/goalStatus.js), so every device shows the same result.

### Checkpoints

A goal is split into **checkpoints**, one per week or per month after its start date, and the last one is always the target date. Each checkpoint expects an equal share of the target.

> **Example:** $600 for a new laptop, weekly plan, starting Dec 13 with a target date of Mar 7 (12 weeks).
> The checkpoints are Dec 20, Dec 27, ... Mar 7, and each expects another $50: $50 by Dec 20, $100 by Dec 27, and so on up to $600 by Mar 7.

Rules for the dates:

- **Monthly plans** use the same day of the month as the start date. If a month is shorter, the last day of that month is used (Jan 31, then Feb 28, then Mar 31).
- **A short last stretch is merged.** If the target date falls less than half a period after the last regular checkpoint (under 3.5 days for weekly, under 15 days for monthly), that checkpoint is dropped and the target date takes its place. This avoids a tiny final checkpoint.
- **A checkpoint counts as passed the day after its date**, so the user has all of that day to save.

### Status

| Status | When | Colour |
|---|---|---|
| **Reached** | Saved is at least the target | green |
| **Overdue** | The target date has passed and the target wasn't reached | red |
| **Behind** | Saved is less than what the last passed checkpoint expected | orange |
| **On track** | Everything else, including a new goal before its first checkpoint | green |

### How much to put aside

`(target - saved) / checkpoints left`, rounded up to the cent. If the user falls behind, this goes up, so following it always gets them to the target on time.

> **Example:** the laptop goal one week in, with $40 saved instead of $50: it's **Behind** by $10, and the pace becomes ($600 - $40) / 11 = **$50.91 a week**.

### Separate from income and expenses

Money added to a goal is **not** a transaction. It doesn't change the monthly balance, the spending chart or budgets. Adding more than the target is allowed, and the goal stays Reached.

## Data

Two new tables in [`server/src/schema.sql`](../server/src/schema.sql), created automatically when the API starts:

| Table | Columns | Notes |
|---|---|---|
| `goals` | `user_id`, `name`, `target_amount`, `start_date`, `target_date`, `schedule` (`week` or `month`) | The start date is the day the goal was created. Deleted with the user's account. |
| `goal_contributions` | `goal_id`, `amount`, `date` | Each amount added. Deleted with its goal. |

## API

All endpoints need the login token. A user can only see and change their own goals: another user's goal returns 404.

| Method | Endpoint | Body | Returns |
|---|---|---|---|
| GET | `/api/goals` | | `{ summary, goals }` |
| POST | `/api/goals` | `{ name, targetAmount, targetDate, schedule }` | the new goal |
| PUT | `/api/goals/:id` | same as POST | the updated goal |
| DELETE | `/api/goals/:id` | | `{ deleted }` |
| POST | `/api/goals/:id/contributions` | `{ amount }` | the updated goal |
| DELETE | `/api/goals/:id/contributions/:contributionId` | | the updated goal |

Each goal comes back with everything the page needs, for example:

```json
{
  "id": 4, "name": "New laptop", "targetAmount": 600, "schedule": "week",
  "startDate": "2026-12-13", "targetDate": "2027-03-07",
  "saved": 40, "remaining": 560, "percent": 6.7,
  "status": "behind", "behindBy": 10, "perPeriod": 50.91, "periodsLeft": 11,
  "lastCheckpoint": { "number": 1, "date": "2026-12-20", "expected": 50 },
  "nextCheckpoint": { "number": 2, "date": "2026-12-27", "expected": 100 },
  "elapsed": 0.1,
  "checkpoints": [{ "number": 1, "date": "2026-12-20", "expected": 50, "position": 0.0833, "passed": true }],
  "contributions": [{ "id": 9, "amount": 40, "date": "2026-12-21" }]
}
```

`summary` is `{ count, reached, saved, target, percent }` across all goals.

## Files

| File | What it does |
|---|---|
| `server/src/goalStatus.js` | Checkpoints, status and pace (described above) |
| `server/src/routes/goals.js` | The goal endpoints and their validation |
| `server/src/schema.sql` | `goals` and `goal_contributions` tables |
| `client/src/pages/Goals.jsx` | Goals page: summary, form, list of cards |
| `client/src/components/GoalCard.jsx` | One goal: amounts, progress, timeline, advice, add money, history |
| `client/src/components/GoalTimeline.jsx` | The checkpoint timeline |
| `client/src/components/SavingsPanel.jsx` | "Your savings" on the dashboard |
| `client/src/components/GoalParts.jsx` | Goal badge, status pill and the always-green progress bar |
| `client/src/goals.js` | Status labels and date formatting shared by the page and the dashboard |
| `client/src/pages/Dashboard.jsx` | Two columns: recent transactions and savings on the left, chart and budgets on the right |
| `client/src/styles.css` | Goal styles, dashboard columns, and a phone tab bar that fits seven tabs |

## How to test

1. Pull the branch and restart the API. The tables are created automatically, and there are no new packages.
2. Open **Goals**, create a goal, and check that it appears with $0 saved and status **On track**.
3. Add money a few times. The progress bar, percentage, history and summary update, and the dashboard's **Your savings** panel matches.
4. Edit the goal (switch between weekly and monthly) and check that the timeline changes. Remove an amount from the history, then delete the goal.
5. Try invalid input: an empty name, a past date, a date more than 10 years away, or an amount with three decimals. Each shows a clear message.

New goals start today, so they show **On track** until the first checkpoint passes. To see **Behind**, **Overdue** and a partly filled timeline straight away, move a test goal's start date back in the local database:

```bash
docker compose exec db psql -U spendsave -d spendsave -c \
  "UPDATE goals SET start_date = start_date - 60 WHERE name = 'New laptop';"
```

## Not included

- Money is always added with today's date. There's no back-dating, and no withdrawals other than removing an amount from the history.
- Adding money to a goal doesn't create an expense (the team decided goals stay separate from transactions).
- The dashboard shows the 5 goals due soonest. The Goals page shows all of them.
