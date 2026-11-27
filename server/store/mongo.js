// MongoDB store (Mongoose). Same interface as store/memory.js.
import mongoose from 'mongoose';

const valuatorSchema = new mongoose.Schema(
  {
    ownerUid: { type: String, required: true, index: true },
    title: { type: String, required: true },
    questionPaper: { type: [String], required: true }, // page images as data URLs
    answerKey: { type: [String], required: true },
  },
  { timestamps: true },
);

const valuationSchema = new mongoose.Schema(
  {
    valuatorId: { type: String, required: true, index: true },
    ownerUid: { type: String, required: true, index: true },
    data: { type: Object, required: true },
    answerSheet: { type: [String], required: true },
  },
  { timestamps: true, minimize: false },
);

const Valuator = mongoose.models.Valuator || mongoose.model('Valuator', valuatorSchema);
const Valuation = mongoose.models.Valuation || mongoose.model('Valuation', valuationSchema);

// Older records stored a single image URL as a string; always hand back arrays.
const asArray = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const plain = (doc) => {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  const out = { ...rest, id: String(_id) };
  for (const k of ['questionPaper', 'answerKey', 'answerSheet']) if (k in out) out[k] = asArray(out[k]);
  return out;
};
const valid = (id) => mongoose.isValidObjectId(id);

let connecting = null;
export async function connectMongo(uri) {
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 }).catch((err) => {
      connecting = null;
      throw err;
    });
  }
  await connecting;
}

export function createMongoStore() {
  return {
    async createValuator(data) {
      return plain((await Valuator.create(data)).toObject());
    },
    async getValuator(id) {
      return valid(id) ? plain(await Valuator.findById(id).lean()) : null;
    },
    async listValuators(ownerUid) {
      const docs = await Valuator.find({ ownerUid }).select('-questionPaper -answerKey').sort({ createdAt: -1 }).lean();
      const counts = await Valuation.aggregate([
        { $match: { valuatorId: { $in: docs.map((d) => String(d._id)) } } },
        { $group: { _id: '$valuatorId', n: { $sum: 1 } } },
      ]);
      const byId = Object.fromEntries(counts.map((c) => [c._id, c.n]));
      return docs.map((d) => ({ ...plain(d), valuations: byId[String(d._id)] || 0 }));
    },
    async deleteValuator(id) {
      if (!valid(id)) return;
      await Valuator.findByIdAndDelete(id);
      await Valuation.deleteMany({ valuatorId: id });
    },
    async createValuation(data) {
      return plain((await Valuation.create(data)).toObject());
    },
    async getValuation(id) {
      return valid(id) ? plain(await Valuation.findById(id).lean()) : null;
    },
    async listValuations(valuatorId) {
      const docs = await Valuation.find({ valuatorId }).select('-answerSheet').sort({ createdAt: 1 }).lean();
      return docs.map(plain);
    },
    async updateValuation(id, patch) {
      return valid(id) ? plain(await Valuation.findByIdAndUpdate(id, patch, { new: true }).lean()) : null;
    },
    async deleteValuation(id) {
      if (valid(id)) await Valuation.findByIdAndDelete(id);
    },
  };
}
