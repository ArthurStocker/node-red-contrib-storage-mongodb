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
    const docs = await Flows.find({ appname, '__attributes.createdBy': owner }).sort({ order: 1 });
    return docs.map(doc => doc.content);
  },

  saveFlows: async function (flows, options = {}) {
    if (!Array.isArray(flows)) {
      throw new Error("Expected flows to be an array");
    }

    const ver = options.ver || "v1";
    const rev = options.rev || Date.now().toString();
    const state = options.state || "pending commit";
    const owner = settings.owner || "system";

    const docs = flows.map((flow, i) => {
      if (!flow.id) {
        throw new Error("Missing content.id in flow document");
      }

      return {
        type: flow.type || "node",
        order: i,
        label: flow.label || flow.name || "",
        appname,
        __version: {
          ver,
          rev,
          state
        },
        /**
         * Note:
         * `updated` and `created` are set explicitly unless the flow is committed.
         * This supports tracking of draft snapshots and incremental edits.
         */
        __attributes: {
          created: state === "committed" ? undefined : new Date(),
          createdBy: owner,
          updated: state === "committed" ? undefined : new Date(),
          modifiedBy: owner
        },
        /**
         * Note:
         * this contains the Node-RED node
         */
        content: flow
      };
    });

    if (state === "committed") {
      await Flows.deleteMany({ appname, '__attributes.createdBy': owner });
      await Flows.insertMany(docs);
    } else {
      for (const doc of docs) {
        await Flows.updateOne(
          { appname, '__attributes.createdBy': owner, "content.id": doc.content.id },
          { $set: doc },
          { upsert: true }
        );
      }
    }
  },

  getCredentials: async function () {
    const owner = settings.owner || "system";
    const docs = await Credentials.find({ appname, '__attributes.createdBy': owner });
  
    const result = {};
    for (const doc of docs) {
      result[doc.nodeId] = doc.credentials;
    }
  
    return result;
  },

  saveCredentials: async function (credentialsMap, options = {}) {
    const ver = options.ver || "v1";
    const rev = options.rev || Date.now().toString();
    const state = options.state || "pending commit";
    const owner = settings.owner || "system";
  
    const ops = Object.entries(credentialsMap).map(([nodeId, credentials]) => ({
      updateOne: {
        filter: { appname, '__attributes.createdBy': owner, nodeId },
        update: {
          $set: {
            __version: {
              ver,
              rev,
              state
            },
            /**
             * Note:
             * `updated` and `created` are set explicitly unless the flow is committed.
             * This supports tracking of draft snapshots and incremental edits.
             */
            __attributes: {
              created: state === "committed" ? undefined : new Date(),
              createdBy: owner,
              updated: state === "committed" ? undefined : new Date(),
              modifiedBy: owner
            },
            /**
             * Note:
             * this contains the Node-RED credentials
             */
            credentials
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
    const doc = await Settings.findOne({ appname, '__attributes.createdBy': owner });
    return doc?.settings || {};
  },

  saveSettings: async function (settingsObj, options = {}) {
    const ver = options.ver || "v1";
    const rev = options.rev || Date.now().toString();
    const state = options.state || "pending commit";
    const owner = settings.owner || "system";

    await Settings.updateOne(
      { appname, '__attributes.createdBy': owner },
      {
        $set: {
          __version: {
            ver,
            rev,
            state
          },
          /**
           * Note:
           * `updated` and `created` are set explicitly unless the flow is committed.
           * This supports tracking of draft snapshots and incremental edits.
           */
          __attributes: {
            created: state === "committed" ? undefined : new Date(),
            createdBy: owner,
            updated: state === "committed" ? undefined : new Date(),
            modifiedBy: owner
          },
          settings: settingsObj
        }
      },
      { upsert: true }
    );
  },

  getLibraryEntry: async function (type, path) {
    const owner = settings.owner || "system";
    const entry = await Library.findOne({ appname, '__attributes.createdBy': owner, type, path });
    return entry?.content || null;
  },

  saveLibraryEntry: async function (type, path, meta, content, options = {}) {
    const ver = options.ver || "v1";
    const rev = options.rev || Date.now().toString();
    const state = options.state || "pending commit";
    const owner = settings.owner || "system";

    await Library.updateOne(
      { appname, '__attributes.createdBy': owner, type, path },
      {
        $set: {
          meta,
          __version: {
            ver,
            rev,
            state
          },
          /**
           * Note:
           * `updated` and `created` are set explicitly unless the flow is committed.
           * This supports tracking of draft snapshots and incremental edits.
           */
          __attributes: {
            created: state === "committed" ? undefined : new Date(),
            createdBy: owner,
            updated: state === "committed" ? undefined : new Date(),
            modifiedBy: owner
          },
          /**
           * Note:
           * this contains the Node-RED node
           */
          content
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
      updated: undefined
    };

    await Promise.all([
      Flows.updateMany({ appname, '__attributes.createdBy': owner, rev }, { $set: update }),
      Credentials.updateMany({ appname, '__attributes.createdBy': owner, rev }, { $set: update }),
      Library.updateMany({ appname, '__attributes.createdBy': owner, rev }, { $set: update })
    ]);
  }
};