import mongoose from "mongoose";

// One pair the trader is watching during a given ISO week.
// week is stored as an ISO week key (e.g. "2026-W51") so a week's
// outlook can be grouped, listed and carried forward independently
// of the exact day the row was created.
const outlookSchema = new mongoose.Schema(
    {
        pair: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            maxlength: 20,
        },
        bias: {
            type: String,
            required: true,
            enum: ["buy", "sell", "watch"],
        },
        note: {
            type: String,
            trim: true,
            maxlength: 200,
            default: "",
        },
        week: {
            type: String,
            required: true,
            match: /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// The same pair can only appear once per user per week.
outlookSchema.index({ user: 1, week: 1, pair: 1 }, { unique: true });

const outlookModel = mongoose.model("Outlook", outlookSchema);

export default outlookModel;
