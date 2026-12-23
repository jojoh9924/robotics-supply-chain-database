# Robotics supply chain

## Run locally

Install [Git](https://git-scm.com/downloads) and [Node.js 24 LTS](https://nodejs.org/) with npm. Then run these commands in a terminal.

```sh
git clone https://github.com/jojoh9924/robotics-supply-chain-database.git
cd robotics-supply-chain-database
npm ci
npm run local
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The app loads the dated snapshot in `data/research.json` automatically. No Google account or configuration is required. Keep the terminal open while using the app.

## Use a different data source (optional)

Press **Ctrl+C** to stop the server. Choose one source.

- **Google Sheets** — For a workbook already readable by link, create `.env.local` next to `package.json`. Replace `YOUR_GOOGLE_SHEETS_URL` with the workbook URL.

  ```dotenv
  GOOGLE_SHEET_ID=YOUR_GOOGLE_SHEETS_URL
  GOOGLE_SHEETS_ACCESS=shared
  ```

- **Excel** — Save the workbook as `private/research.xlsx` in the project folder. Create the `private` folder if needed.

Restart with `npm run local`. Google Sheets takes priority over Excel, and Excel takes priority over the bundled snapshot.

To get a newer bundled snapshot, run `git pull` and select **Refresh data**.
