const mongoose = require('mongoose');

const Flows = require('./models/nodes');
const Credentials = require('./models/credentials');
const Settings = require('./models/settings');
const Library = require('./models/library');

const mongoose_options = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  useFindAndModify: false,
  useCreateIndex: true
};

let settings;
let appname;

module.exports = {
  init: async function (nrSettings) {
    //console.log(`[storage-mongodb] Connecting to MongoDB`);
    settings = nrSettings.mongodbSettings || {};

    if (!settings) {
      throw new Error("[storage-mongodb] Missing mongodbSettings in runtime settings");
    }

    appname = settings.appname;

    if (!settings.uri || !appname) {
      throw new Error("[storage-mongodb] Missing uri or appname in mongodbSettings");
    }

    console.log(`[storage-mongodb] Connect to MongoDB at ${settings.uri} for app "${settings.appname}"`);

    const connection = await mongoose.connect(settings.uri, mongoose_options);

    console.log(`[storage-mongodb] Connected to MongoDB at ${settings.uri} for app "${settings.appname}"`);

    return connection;
  },

  getFlows: async function () {
    const owner = settings.owner || "system";
    const docs = await Flows.find({ appname, owner }).sort({ order: 1 });
    return docs.map(doc => doc.node);
  },

  saveFlows: async function (flows, options = {}) {
    if (!Array.isArray(flows)) {
      throw new Error("Expected flows to be an array");
    }

    const rev = options.rev || Date.now().toString();
    const ver = options.ver || "v1";
    const owner = settings.owner || "system";
    const state = options.state || "pending commit";

    const docs = flows.map((flow, i) => {
      if (!flow.id) {
        throw new Error("Missing node.id in flow document");
      }

      return {
        appname,
        owner,
        type: flow.type || "node",
        order: i,
        label: flow.label || flow.name || "",
        ver,
        rev,
        node: flow,
        state,
        /**
         * Note:
         * `updatedAt` and `createdAt` are set explicitly unless the flow is committed.
         * This supports tracking of draft snapshots and incremental edits.
         */
        updatedAt: state === "committed" ? undefined : new Date(),
        createdAt: state === "committed" ? undefined : new Date()
      };
    });

    if (state === "committed") {
      await Flows.deleteMany({ appname, owner });
      await Flows.insertMany(docs);
    } else {
      for (const doc of docs) {
        await Flows.updateOne(
          { appname, owner, "node.id": doc.node.id },
          { $set: doc },
          { upsert: true }
        );
      }
    }
  },

  getCredentials: async function () {
    const owner = settings.owner || "system";
    const docs = await Credentials.find({ appname, owner });
  
    const result = {};
    for (const doc of docs) {
      result[doc.nodeId] = doc.credentials;
    }
  
    return result;
  },

  saveCredentials: async function (credentialsMap, options = {}) {
    const rev = options.rev || Date.now().toString();
    const owner = settings.owner || "system";
    const state = options.state || "pending commit";
  
    const ops = Object.entries(credentialsMap).map(([nodeId, credentials]) => ({
      updateOne: {
        filter: { appname, owner, nodeId },
        update: {
          $set: {
            credentials,
            rev,
            state,
            updatedAt: state === "committed" ? undefined : new Date(),
            createdAt: state === "committed" ? undefined : new Date()
          }
        },
        upsert: true
      }
    }));
  
    if (ops.length > 0) {
      await Credentials.bulkWrite(ops);
    }
  },

  getSettings: async function () {
    const owner = settings.owner || "system";
    const doc = await Settings.findOne({ appname, owner });
    return doc?.settings || {};
  },

  saveSettings: async function (settingsObj, options = {}) {
    const rev = options.rev || Date.now().toString();
    const owner = settings.owner || "system";

    await Settings.updateOne(
      { appname, owner },
      {
        $set: {
          settings: settingsObj,
          updatedAt: new Date(),
          createdAt: new Date()
        }
      },
      { upsert: true }
    );
  },

  getLibraryEntry: async function (type, path) {
    const owner = settings.owner || "system";
    const entry = await Library.findOne({ appname, owner, type, path });
    return entry?.body || null;
  },

  saveLibraryEntry: async function (type, path, meta, body, options = {}) {
    const rev = options.rev || Date.now().toString();
    const owner = settings.owner || "system";
    const state = options.state || "pending commit";

    await Library.updateOne(
      { appname, owner, type, path },
      {
        $set: {
          meta,
          body,
          rev,
          state,
          updatedAt: state === "committed" ? undefined : new Date(),
          createdAt: state === "committed" ? undefined : new Date()
        }
      },
      { upsert: true }
    );
  },

  commitSnapshot: async function (rev) {
    if (!rev) throw new Error("Missing revision ID");

    const owner = settings.owner || "system";
    const update = {
      state: "committed",
      updatedAt: undefined
    };

    await Promise.all([
      Flows.updateMany({ appname, owner, rev }, { $set: update }),
      Credentials.updateMany({ appname, owner, rev }, { $set: update }),
      Library.updateMany({ appname, owner, rev }, { $set: update })
    ]);
  }
};