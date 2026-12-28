# Troubleshooting BugTrace

## Local dashboard does not load

- Run `npm ci` and `npm run dev` from the repository root. Use Node.js 20.19 or newer as specified in package.json.
- Open http://localhost:3000. Check the terminal for API or Next.js startup errors and port conflicts.
- For the local demo, copy .env.example to .env and use **Open local workspace**. Demo access is disabled in production.

## Events do not appear

1. Create an application in the workspace and copy its write-only ingestion key.
2. Confirm the SDK endpoint points to the API host. For the documented local setup this is http://localhost:4000.
3. Send a test error and inspect the network response. Check the API logs for validation, authentication or rate-limit errors.
4. Check the selected application and dashboard filters. Repeated errors may be grouped into an existing issue.

Avoid sharing ingestion keys, database URLs or session tokens in issue reports. Redact sensitive values from stack traces before sharing them.

## Dashboard updates are delayed

The bundled Vercel backend uses polling every 12 seconds. A separately hosted API can use Socket.IO for live updates. Check browser network requests and verify the configured API base and web origin match the deployment.

## Production sign-in fails

- Check the deployment environment variables for the selected auth provider and redeploy after changes.
- Verify the deployed origin is registered with the auth provider and matches WEB_ORIGIN.
- Confirm the database schema has been applied and the server can connect to PostgreSQL.
- Keep database credentials and cookie secrets on the server. Do not paste them into browser code or logs.

## Verify changes locally

Run `npm test`, `npm run typecheck` and `npm run build`. For a manual check, create a local application, send a test error, resolve its issue and send the same error again to verify regression handling.
