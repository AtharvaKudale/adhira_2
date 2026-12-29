# Adhira Realtors — Website Source (v2)

## Open and run in VS Code
1. Extract this ZIP (`adhira-realtors-source-v2.zip`).
2. In VS Code, choose **File → Open Folder** and select the `adhira-realtors` folder (the one containing `package.json`).
3. Make sure Node.js 22+ and Bun (https://bun.sh) are installed.
4. Open **Terminal → New Terminal** in VS Code and run:

```sh
bun install
bun run dev
```

5. Open the local URL printed in the terminal (usually `http://localhost:8080`).

## Where the images and files are
- All website images and the logo are real `.webp` files in `src/assets/` (imported directly by Vite — no Lovable proxy or `.asset.json` files needed).
- Browser tab icon: `public/favicon.png`
- Website text, project details and contact info are changed at `/admin`. The original values are in `src/lib/content.ts`
- Page sections: `src/components/site/`
- Colours, typography and scroll animations: `src/styles.css`
- Page assembly: `src/routes/index.tsx`

## Commands
```sh
bun run dev
bun run build
bun run test
```

## Admin panel
- Setting it up: `docs/admin/SETUP.md`
- What is covered and tested: `docs/admin/feature-gap-audit.md`
- Images: `docs/IMAGES.md`
