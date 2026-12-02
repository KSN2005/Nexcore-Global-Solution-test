import mongoose, { type InferSchemaType, type Model } from "mongoose";
const { Schema, model, models } = mongoose;
const AuditLogSchema = new Schema(
  {
    organisationId: { type: Schema.Types.ObjectId, ref: "Organisation", default: null, index: true },
    actor: { type: String, required: true },          // "public", user id, or "system"
    action: { type: String, required: true },          // e.g. "lead.create"
    entity: { type: String, required: true },
    entityId: { type: String },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
AuditLogSchema.index({ createdAt: -1 });
export type AuditLogDoc = InferSchemaType<typeof AuditLogSchema>;
export const AuditLog: Model<AuditLogDoc> = models.AuditLog || model<AuditLogDoc>("AuditLog", AuditLogSchema);
