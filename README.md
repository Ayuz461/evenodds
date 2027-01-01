# EvenOdds

A ticket sale for very high demand, where bots gain nothing from being fast and little from having many accounts.

**This is a demo.** The match is invented and payments are pretend. It is not connected to any real ticket seller.

**Status:** Day 1. The server only says hello. See [PROGRESS.md](PROGRESS.md) for what works and [EvenOdds.md](EvenOdds.md) for the full plan.

## Run it

You need Docker.

```
docker compose up --build
```

Then open <http://localhost:8001/health>. You should see `{"status":"ok","commit":"dev"}`.

## Run the tests

You need Node 24 or newer.

```
cd server
npm ci
npm test
```
