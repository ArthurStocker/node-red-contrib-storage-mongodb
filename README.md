# node-red-contrib-storage-mongodb

A robust MongoDB-backed storage plugin for Node-RED, enabling persistent storage of flows, credentials, settings, and library entries.

## Setup

To configure the plugin, update your `settings.js` file with the following:

```javascript
...
storageModule: require('node-red-contrib-storage-mongodb'),
mongodbSettings: {
  mongoURI: process.env["MONGO_URL"],
  appname: process.env["APP_NAME"]
},
...
```

## Configuration Details
- mongoURI: The connection string to your MongoDB instance.
- appname: A unique identifier for this Node-RED instance. This allows multiple instances to share the same database without data collisions.

## MongoDB Collections Used

The plugin stores data in the following collections:
- flow – Node-RED flow definitions
- credentials – Encrypted credentials for nodes
- settings – Runtime configuration settings
- library – User-defined library entrie
