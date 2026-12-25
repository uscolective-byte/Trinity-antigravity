import test from 'node:test';
import assert from 'node:assert/strict';
import { synthesizeWebMVideoBytes, generateVideoCreation } from '../src/multimedia-studio.js';
import { runTool } from '../src/tools.js';

function createMockEnv() {
  const store = new Map();
  const dbRows = [];

  const ARTIFACTS = {
    async put(key, body, options = {}) {
      store.set(key, { body, options });
      return { key };
    },
    async get(key, getOptions = {}) {
      if (!store.has(key)) return null;
      const item = store.get(key);
      const isRange = !!getOptions.range;
      return {
        key,
        body: item.body,
        range: isRange ? { offset: 0, length: 100 } : undefined,
        httpMetadata: item.options.httpMetadata || {},
        customMetadata: item.options.customMetadata || {},
        writeHttpMetadata(headers) {
          if (item.options.httpMetadata?.contentType) {
            headers.set('Content-Type', item.options.httpMetadata.contentType);
          }
        }
      };
    }
  };

  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              if (sql.includes('INSERT INTO ops_multimedia_creations')) {
                dbRows.push({
                  id: args[0],
                  media_type: args[1],
                  title: args[2],
                  prompt: args[3],
                  style: args[4],
                  artifact_id: args[5],
                  url: args[6],
                  download_url: args[7],
                  secondary_url: args[8],
                  meta_json: args[9],
                  created_by: args[10],
                  created_at: args[11]
                });
              }
              return { success: true };
            },
            async all() {
              return { results: dbRows };
            },
            async first() {
              if (sql.includes('SELECT installed,enabled FROM ops_plugins')) {
                return { installed: 1, enabled: 1 };
              }
              return dbRows[0] || null;
            }
          };
        }
      };
    }
  };

  return { ARTIFACTS, DB };
}

test('video provider absent: no native placeholder or success receipt',async()=>{
  const env={...createMockEnv(),MEDIA_GENERATION_ENABLED:'true'};
  await assert.rejects(generateVideoCreation(env,{email:'basterix@auru.space'},{prompt:'Unavailable provider check',style:'cyberpunk'}),/MEDIA_BLOCKED/);
});
