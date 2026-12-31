# EchoVault

**Find what you remember.** A personal search engine for saved pages, screenshots, PDFs and notes. The browser runs the search model and stores your library.

[Open EchoVault](https://aditya9vyas.github.io/EchoVault/) · [Download Chrome extension](https://aditya9vyas.github.io/EchoVault/echovault.zip) · [Deployment history](https://github.com/aditya9vyas/EchoVault/actions)

![EchoVault desktop dashboard](docs/dashboard.png)

## Try it in a minute

1. Open the app in current desktop Chrome and wait for **Local AI ready**.
2. Search for `font families lettering`. The typography example uses different words.
3. Try `images today`, switch to Timeline or star a result.
4. Save a screenshot with English text. Search for a word inside the image and open the result to inspect the transcription.
5. Use **Settings → Remove examples** to start with an empty vault.

## Accounts and appearance

Use the sun or moon in the header to switch themes. EchoVault follows your system preference until you choose a theme. Settings exports text and links as JSON.

[Optional Firebase setup and privacy](docs/cloud.md) covers Google sign-in, account-specific libraries and automatic sync. Deployments without Firebase configuration use local mode.

## How retrieval works

| Stage | Implementation |
| --- | --- |
| Capture | Save notes, links and files directly, or use the optional Manifest V3 extension for visible website text. |
| Extraction | PDF.js extracts text per page. Tesseract.js reads screenshots and PDF pages without a text layer. |
| Indexing | A web worker runs quantized [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2) through Transformers.js and ONNX Runtime Web. |
| Retrieval | Source and date filters narrow candidates. Title matches score twice as much as body matches. Normalized vector similarity adds related results above a threshold. |
| Persistence | IndexedDB stores originals, extracted text and embeddings. A service worker caches the production app and model for offline use. |

Keyword search covers the full extracted text. The semantic model sees the beginning of each record, capped at 1,500 characters before tokenization. The app scans the library in memory, so it suits personal collections. Image search relies on text and titles. Model matches can be approximate.

## Optional Chrome capture

Unzip the extension, open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.

On an HTTPS page, select **Save this page**. Open or refresh the hosted vault to import queued pages. Auto-save requests permission separately for each site. Enable it only on sites where you are comfortable storing visible text. It can capture private content. The extension skips password forms and strips URL queries and fragments. It keeps up to 50,000 characters per page and one queued copy per path.

## Privacy and limits

- The first load downloads the model and runtime. Stay online until the service worker finishes installing. No paid inference API or account is required.
- Search and extraction run on device. In account mode, synced content, including original files, is sent to Firebase. GitHub Pages serves static assets and receives ordinary web requests. Opening source links visits their external websites.
- Local data belongs to this browser profile and origin. Other pages on the same origin share storage access. There is no vault password, application-level encryption, backup or device sync. Clearing site data removes the library. Keep originals elsewhere.

## Development

Use Node.js 24+, Bash, curl and zip. The asset script downloads the model from Hugging Face and packages the extension.

```sh
npm ci
npm run prepare-assets
npm test
npm run build
npx vite preview --base=/EchoVault/
```

In a second terminal, run `node smoke.mjs` with Chrome installed. It uses an isolated profile, generates a PNG and PDF, verifies semantic retrieval and extraction, then disconnects the browser and checks persistence and mobile width. Set `VAULT_URL` to test a deployed build.

The Pages workflow tests and builds each push to main. Forks should update the hosted URL in the extension and enable GitHub Actions as the Pages source.

