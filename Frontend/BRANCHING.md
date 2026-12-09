# Git Branching Guide – GovReach Frontend (React.js)

> **Important:** Git branch names cannot contain spaces, so name your branch `frontend` or `front-end` (not `front end`).

## Option 1: Create and push the `frontend` branch in an existing GitHub repository

```bash
# 1. Clone your group's GitHub repository
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# 2. Create and switch to the frontend branch
git checkout -b frontend

# 3. Copy the extracted govreach-react files into the repo (or into a frontend/ folder)
#    Ensure node_modules/ is NOT copied (.gitignore ignores it automatically)

# 4. Stage, commit, and push the frontend branch to GitHub
git add .
git commit -m "Add React.js frontend for GovReach"
git push -u origin frontend
```

## Option 2: If the `frontend` branch already exists on GitHub

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
git fetch origin
git checkout frontend
# Copy your updated React files here
git add .
git commit -m "Upload divided React.js frontend files"
git push origin frontend
```

## Opening a Pull Request

1. Go to your repository on GitHub.
2. Click **Compare & pull request** (or **Pull requests** → **New pull request**).
3. Set **base** to `main` (or `develop`) and **compare** to `frontend`.
4. Review the files and click **Create pull request**.
