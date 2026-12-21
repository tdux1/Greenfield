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


## v5.5.1 hotfix
- Declares the shared `$()` DOM helper before skin-screen handlers, fixing the temporal-dead-zone error.
- Skin paths use `assets/skins/*.webp`. The server also redirects legacy `/assets/player/steve.png` and `/assets/player/alex.png` requests to the current WebP files.
- The FBXLoader warning about more than four skin weights is non-fatal: Three.js keeps the four strongest influences per vertex.
- `fflate` is loaded before FBXLoader.
