# Native Host (GTK4/libadwaita)

This folder contains the Linux-native host for Exiled Exchange 2 (v1 migration path).

## What it does right now

- Starts the headless TypeScript backend (`main/dist/native-backend.js`)
- Waits for backend health on `http://127.0.0.1:8584/config`
- Opens the app UI in a GTK window using WebKitGTK
- Registers an app-local toggle shortcut: `Ctrl+Space`

## Build

```bash
cd renderer
npm ci
npm run make-index-files
npm run build

cd ../main
npm ci
npm run build

cd ../native
cargo build --release
```

## Run

```bash
cd native
./target/release/exiled-exchange-2-native
```

Optional override for backend command:

```bash
EE2_BACKEND_CMD="node ../main/dist/native-backend.js --listen=127.0.0.1:8584" ./target/release/exiled-exchange-2-native
```
