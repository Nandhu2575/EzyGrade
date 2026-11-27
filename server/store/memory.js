// In-memory store with the same interface as the MongoDB store. Used by the tests.
import { randomUUID } from 'node:crypto';

const clone = (o) => (o ? structuredClone(o) : null);

export function createMemoryStore() {
  const valuators = new Map();
  const valuations = new Map();

  return {
    async createValuator(data) {
      const v = { ...data, id: randomUUID(), createdAt: new Date() };
      valuators.set(v.id, v);
      return clone(v);
    },
    async getValuator(id) {
      return clone(valuators.get(id));
    },
    async listValuators(ownerUid) {
      return [...valuators.values()]
        .filter((v) => v.ownerUid === ownerUid)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(({ questionPaper, answerKey, ...rest }) => ({
          ...clone(rest),
          valuations: [...valuations.values()].filter((x) => x.valuatorId === rest.id).length,
        }));
    },
    async deleteValuator(id) {
      valuators.delete(id);
      for (const [k, v] of valuations) if (v.valuatorId === id) valuations.delete(k);
    },
    async createValuation(data) {
      const v = { ...data, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() };
      valuations.set(v.id, v);
      return clone(v);
    },
    async getValuation(id) {
      return clone(valuations.get(id));
    },
    async listValuations(valuatorId) {
      return [...valuations.values()]
        .filter((v) => v.valuatorId === valuatorId)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map(({ answerSheet, ...rest }) => clone(rest));
    },
    async updateValuation(id, patch) {
      const v = valuations.get(id);
      if (!v) return null;
      Object.assign(v, structuredClone(patch), { updatedAt: new Date() });
      return clone(v);
    },
    async deleteValuation(id) {
      valuations.delete(id);
    },
  };
}
