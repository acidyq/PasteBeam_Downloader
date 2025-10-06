# Deployment Playbook

## 1. Publish the Git Repository

1. Ensure the working tree is clean:
   ```bash
   git status
   ```
2. Create the GitHub repository manually or with GitHub CLI (replace `acidyq/pastebeam_downloader` with the chosen name).
   ```bash
   gh repo create acidyq/pastebeam_downloader --private --source=. --remote=origin --push
   ```
   If creating via the UI instead, add the remote manually:
   ```bash
   git remote add origin git@github.com:acidyq/pastebeam_downloader.git
   ```
3. Push the main branch:
   ```bash
   git branch -M main
   git push -u origin main
   ```
4. Confirm the repository is online:
   ```bash
   git remote -v
   ```

## 2. Deploy the Static Frontend to GitHub Pages (SSL Enabled)

GitHub Pages automatically provisions HTTPS certificates. After the first deploy, enable **Enforce HTTPS** in the repository settings (`Settings → Pages`).

### Option A — GitHub Actions (recommended)
1. Create `.github/workflows/deploy-pages.yml`:
   ```yaml
   name: Deploy static site to Pages

   on:
     push:
       branches: [ "main" ]
     workflow_dispatch:

   permissions:
     contents: read
     pages: write
     id-token: write

   concurrency:
     group: "pages"
     cancel-in-progress: true

   jobs:
     build:
       runs-on: ubuntu-latest
       steps:
         - name: Checkout
           uses: actions/checkout@v4
         - name: Upload public artifacts
           uses: actions/upload-pages-artifact@v3
           with:
             path: public

     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - name: Deploy to GitHub Pages
           id: deployment
           uses: actions/deploy-pages@v4
   ```
2. Commit and push the workflow. GitHub will publish the contents of `public/` to Pages via the special `github-pages` branch.
3. Visit `Settings → Pages` and set the source to **GitHub Actions** if not already selected.
4. Toggle **Enforce HTTPS**. For a custom domain, add `CNAME` at `public/CNAME` and configure DNS `CNAME` records pointing to `<username>.github.io`.

### Option B — Manual `gh-pages` Branch
1. Install helper:
   ```bash
   npm install --save-dev gh-pages
   ```
2. Add scripts to `package.json`:
   ```json
   "scripts": {
     "predeploy": "rm -rf temp-gh-pages && mkdir -p temp-gh-pages && cp -R public/* temp-gh-pages",
     "deploy": "npm run predeploy && gh-pages -d temp-gh-pages"
   }
   ```
3. Run `npm run deploy` to push contents to the `gh-pages` branch.
4. Set `Settings → Pages → Branch` to `gh-pages / root` and enforce HTTPS.

## 3. Backend Deployment (Render Web Service)

1. Create a new Web Service at https://render.com:
   - **Repository**: `acidyq/pastebeam_downloader`
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
2. Add environment variables as needed (e.g., API keys for transcript services).
3. Enable auto deploy on push to `main`.
4. Render provisions HTTPS automatically; note the base URL (e.g., `https://pastebeam.onrender.com`).
5. Update the frontend to use this URL for API calls (e.g., set `BASE_API_URL` in a config file or via environment variable) before redeploying the static site.
6. After deploy, test endpoints:
   ```bash
   curl https://pastebeam.onrender.com/api/health
   ```
7. If a custom domain is required, configure it in Render and update DNS records. Render will handle SSL certificates via Let’s Encrypt.

## 4. Ongoing Maintenance
- Use feature branches locally; merge to `main` via PR for automatic redeploys.
- Review GitHub Actions logs after each deployment.
- Monitor Render dashboard for resource usage and error logs.
- Update `_docs/development-log.md` after each significant change.
