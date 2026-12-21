# Greenfield — player skins and rig update

## Clean repository layout

```text
Greenfield/
├── index.html
├── server.js
├── package.json
├── README.md
└── assets/
    ├── player/
    │   ├── Player.fbx
    │   ├── Walking.fbx
    │   └── Fast Run.fbx
    └── skins/
        ├── alex.webp
        └── steve.webp
```

## Deploy

1. Keep `index.html`, `server.js`, and `package.json` in the repository root.
2. Upload the complete `assets/` folder, preserving the subfolders and filenames.
3. Commit and push the files. Do not upload the ZIP file into the repository.
4. Deploy using the existing Node start command.

The server serves `index.html` and the files under `assets/` from the same repository. FBX files are served as binary assets. Player model, walk/run clips, and preset skin URLs in `index.html` point to the organized folders.

Custom uploaded skins are stored locally in each player's browser; the preset skins and character assets are shared static files.
