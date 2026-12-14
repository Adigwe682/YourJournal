import mongoose from "mongoose";

const tradeSchema = new mongoose.Schema(
    {
        pair: {
            type: String,
            required: true,
            trim: true,
        },
        rr: {
            type: Number,
            required: true,
        },
        // 0 while the trade is still running - the real P&L is
        // filled in later once the position closes.
        pnl: {
            type: Number,
            default: 0,
        },
        date: {
            type: Date,
            required: true,
        },
        // "" while the trade is still running; the controller
        // enforces a real result the moment a trade is closed.
        result: {
            type: String,
            enum: ["profit", "loss", "breakeven", ""],
            default: "",
        },
        // "open" = running trade (no final P&L yet), "closed" = final.
        // Every legacy trade is closed, so totals never change.
        status: {
            type: String,
            enum: ["open", "closed"],
            default: "closed",
        },
        direction: {
            type: String,
            enum: ["buy", "sell", ""],
            default: "",
        },
        session: {
            type: String,
            enum: ["London", "New York", "Asia", "Other", ""],
            default: "",
        },
        setupTag: {
            type: String,
            trim: true,
            default: "",
        },
        psychology: {
            type: String,
            enum: ["Followed Plan", "FOMO", "Revenge Trade", "Early Exit", "Over-leveraged", ""],
            default: "Followed Plan",
        },
        criteria: {
            type: String,
            trim: true,
        },
        image: {
            type: String,
        },
        // Optional: links this trade to a challenge so its P&L
        // counts toward that challenge's running balance.
        challenge: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Challenge",
            default: null,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        }
    },
    {
        timestamps: true,
    }
);

const tradeModel = mongoose.model("Trade", tradeSchema);

export default tradeModel;