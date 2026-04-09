# Project Dashboard — Deployment Guide

## Step 1: Deploy the Google Apps Script Backend

### 1a. Open Apps Script Editor
1. Open your Google Sheet: [Project Tracker](https://docs.google.com/spreadsheets/d/1Ib2QG_hSqxdW5uY_IMO_TJw2rL8u-3dSrZa3eNzW7Do)
2. Click **Extensions** → **Apps Script**
3. This opens the Apps Script editor in a new tab

### 1b. Add the Code
1. In the Apps Script editor, you'll see a file called `Code.gs` (or it may be empty)
2. **Delete all existing content** in `Code.gs`
3. Open the `Code.gs` file from this project folder
4. **Copy the entire contents** and paste into the Apps Script editor
5. Click the **💾 Save** button (or Ctrl/Cmd+S)

### 1c. Deploy as Web App
1. Click **Deploy** → **New deployment**
2. Click the ⚙️ gear icon next to "Select type" → choose **Web app**
3. Fill in:
   - **Description**: `Project Dashboard API`
   - **Execute as**: `Me` (your email)
   - **Who has access**: `Anyone`
4. Click **Deploy**
5. You may be asked to **authorize** the script:
   - Click "Review permissions"
   - Select your Google account
   - Click "Advanced" → "Go to Project Dashboard API (unsafe)" 
   - Click "Allow"
6. **Copy the Web App URL** — it will look like:
   ```
   https://script.google.com/macros/s/ABCDEF.../exec
   ```

### 1d. Test the API
Open this URL in your browser (replace with your actual URL):
```
https://script.google.com/macros/s/YOUR_ID/exec?action=getData
```
You should see JSON data with all your projects.

---

## Step 2: Connect the Frontend

### 2a. Update the Config
1. Open `app.js` in a text editor
2. Find this line near the top:
   ```javascript
   APPS_SCRIPT_URL: 'YOUR_APPS_SCRIPT_URL_HERE',
   ```
3. Replace `YOUR_APPS_SCRIPT_URL_HERE` with the Web App URL you copied in Step 1c
4. Save the file

### 2b. Test Locally
1. Open `index.html` in your browser (double-click the file, or drag it into Chrome)
2. The dashboard should load and display your project data within a few seconds
3. Test the filters, search, and "Add Item" button

---

## Step 3: Host the Frontend (Optional)

### Option A: GitHub Pages (recommended)
1. Create a new GitHub repository (e.g., `project-dashboard`)
2. Push the three frontend files: `index.html`, `styles.css`, `app.js`
3. Go to repo **Settings** → **Pages** → select **main** branch → **Save**
4. Your dashboard will be live at: `https://yourusername.github.io/project-dashboard/`

### Option B: Just Use Local Files
Simply open `index.html` in your browser whenever you need the dashboard. The data always comes from Google Sheets via the Apps Script, so it's always live.

---

## Updating the Apps Script

If you need to update the backend code:
1. Open Apps Script editor (Extensions → Apps Script from your sheet)
2. Edit the code
3. Click **Deploy** → **Manage deployments**
4. Click the ✏️ edit button on your deployment
5. Under "Version", select **New version**
6. Click **Deploy**

> **Important**: Always create a new version when redeploying. The URL stays the same.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Failed to load data" | Check that the Apps Script URL in `app.js` is correct and ends with `/exec` |
| Data not showing | Open the Apps Script URL directly in a browser with `?action=getData` to verify it returns JSON |
| "Authorization required" | Re-authorize the Apps Script: Run any function from the editor and approve permissions |
| Changes not reflected | After editing `Code.gs`, you must create a **new deployment version** |
| CORS errors | The dashboard uses JSONP (not fetch), so CORS should not be an issue. If you see errors, ensure you're using `?callback=` in the URL |
