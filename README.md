# node-red-contrib-storage-mongodb

## Overview

A robust MongoDB-backed storage plugin for Node-RED, enabling persistent storage of flows, credentials, settings, and library entries across multiple instances.

---

## Documentation

Full documentation is maintained in a **separate repository**:

👉 [Project Documentation](https://github.com/your-org/docs-repo)

The documentation includes:

- **Architecture** — Node-RED, MongoDB, Docker, VS Code integration  
- **Extension details** — WebView, Web Components, schema-driven forms  
- **Orchestration** — docker.sock, OAuth proxy, container lifecycle  
- **Flows** — endpoints, schema registry, persistence  
- **Deployment** — Compose setup, Traefik routing, security notes

---

## Repository Structure

```text
repo-root/
├── README.md              # High-level overview
├── .gitignore             # Git ignore rules
├── index.js               # Plugin entry point
├── package.json           # Package definition and metadata
└── LICENSE.md             # License (see separate repo/discussion)
```

---

## Getting Started

To configure the plugin, update your `settings.js` file:

```javascript
...
storageModule: require('node-red-contrib-storage-mongodb'),
mongodbSettings: {
  uri: process.env["MONGO_URL"],
  appname: process.env["APP_NAME"]
},
...
```

### Settings

- `uri` — Connection string to your MongoDB instance  
- `appname` — Unique identifier for this Node-RED instance (supports multi-instance setups without data collisions)

---

## MongoDB Collections Used

The plugin stores data in the following collections:

- `flow` — Node-RED flow definitions  
- `credentials` — Encrypted credentials for nodes  
- `settings` — Runtime configuration settings  
- `library` — User-defined library entries

---

## License

See [`LICENSE`](./LICENSE) for licensing details.
