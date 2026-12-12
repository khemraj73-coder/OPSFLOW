# Qwen Mobile Coding — OPSFLOW Setup

This repository includes a manually triggered Qwen Code workflow designed to be operated from an iPhone browser.

## One-time setup (repository owner)

1. Create a Qwen API key from Alibaba Cloud Model Studio / DashScope for the international endpoint.
2. Open this repository on GitHub.
3. Go to **Settings → Secrets and variables → Actions → New repository secret**.
4. Set the secret name to `QWEN_API_KEY` and paste the API key as its value. Never put the key in an issue, chat, source file, or workflow input.
5. Optional: add an Actions repository variable named `QWEN_MODEL` to select a supported model. If omitted, the workflow uses `qwen-coder-plus-latest`.

## Run from iPhone

1. Open `https://github.com/khemraj73-coder/OPSFLOW` in Safari and sign in.
2. Open **Actions**.
3. Select **Qwen Mobile Coding Agent**.
4. Tap **Run workflow**, keep the branch as `main`, enter one clear coding task, then run it.
5. Open the workflow run to follow progress.
6. If Qwen changes files, the workflow commits them to a separate `qwen/opsflow-<run-id>` branch and opens a pull request.
7. Review the pull request and wait for the existing CI checks. Merge manually only after reviewing the diff and successful checks.

## Safety model

- The workflow runs only through manual `workflow_dispatch`; it does not execute automatically for public issues or pull requests.
- Qwen receives file-reading and file-editing tools, but no shell/GitHub CLI tools.
- The workflow blocks edits to `.github/workflows/` and rejects likely secret/credential files before publishing.
- Qwen never pushes directly to `main`; a separate branch and pull request are used.
- The workflow does not merge or deploy.
- GitHub Actions requires the repository secret `QWEN_API_KEY`. Without it, the Qwen step cannot authenticate.

## Example task

`Inspect the current OPSFLOW foundation and implement the first small, well-scoped MVP task from the project roadmap. Read all mandatory instructions first, explain the acceptance criteria, add focused tests where applicable, and update the progress tracker. Do not claim tests passed unless you actually ran them.`
