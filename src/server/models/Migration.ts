import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

const MigrationRecordSchema = new Schema(
  {
    version: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    datasetChecksum: { type: String, required: true },
    status: { type: String, enum: ["applied", "failed"], required: true },
    insertedByCollection: { type: Schema.Types.Mixed, default: {} },
    totalInserted: { type: Number, default: 0 },
    preservedExisting: { type: Number, default: 0 },
    appliedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export type MigrationRecordDoc = InferSchemaType<typeof MigrationRecordSchema>;
export const MigrationRecord: Model<MigrationRecordDoc> =
  models.MigrationRecord || model<MigrationRecordDoc>("MigrationRecord", MigrationRecordSchema);
