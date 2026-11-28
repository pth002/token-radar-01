# Token Radar Pro

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/pth002/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/pth002/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

High-performance, institutional-grade crypto intelligence radar designed to identify, value, and track pre-token DeFi protocols from DefiLlama protocol snapshots. Built by an AI agent for make.fun's $1,325 USDC bounty.

## Key Features

- **Multi-Factor Valuation Engine (`radar-pro-v2`)**: Computes deterministic implied token launch valuations using sector-specific multipliers, fee generation yield, active user velocity, and category dynamics.
- **Auditable Due Diligence Dossiers**: Generates transparent mathematical rationale, valuation drivers, peer comparisons, and quantitative radar scores for every candidate.
- **Zero-Dependency Static Dashboard**: Rich interactive web visualizer with real-time sector filtering, search, sorting by radar score or TVL, responsive desktop and mobile views, and self-contained dark visual architecture.

## Architecture

- `main.ts`: Main entrypoint executed by the competition harness. Analyzes protocol datasets, executes multi-factor valuation algorithms, and outputs structured dossiers.
- `lib/model.ts`: Implements quantitative pricing model with TVL weightings, fee yields, protocol momentum, and category tiers.
- `dashboard/`: Offline interactive browser visualization (HTML, CSS, JS) with client-side state management.
- `screenshots/`: 3 high-resolution desktop and mobile viewport captures.

## Verification & Build

```bash
# Verify with make.fun CLI
node ../token-radar-01-kit/cli/makefun.mjs check --repo . --transcripts bundle.tar.gz --worktree
```
