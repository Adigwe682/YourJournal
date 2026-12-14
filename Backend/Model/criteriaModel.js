import mongoose from "mongoose";

// A single checklist item the trader ticks when logging a trade
// instead of typing the same criteria every time.
const criteriaSchema = new mongoose.Schema(
    {
        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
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

const criteriaModel = mongoose.model("Criterion", criteriaSchema);

export default criteriaModel;
