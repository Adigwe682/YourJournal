import outlookModel from "../Model/outlookModel.js";

// One person's weekly watchlist can't grow without bound
const MAX_PAIRS_PER_WEEK = 15;

// "2026-W51"
const WEEK_RE = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;
// EURUSD, EUR/USD, XAUUSD, US30, BTC/USD ...
const PAIR_RE = /^[A-Za-z0-9/.\-_ ]{2,20}$/;
const BIASES = ["buy", "sell", "watch"];

const badWeek = (res) =>
    res.status(400).json({
        success: false,
        message: "That is not a valid week. Use the format 2026-W51.",
    });

// GET /api/outlook          -> every week, newest week first
// GET /api/outlook?week=... -> one specific week
export const GetOutlook = async (req, res) => {
    try {
        const { week } = req.query;

        if (week !== undefined && !WEEK_RE.test(String(week))) {
            return badWeek(res);
        }

        const filter = { user: req.user };
        if (week) filter.week = String(week);

        // Newest week first; within a week keep the order pairs were added
        const entries = await outlookModel
            .find(filter)
            .sort({ week: -1, createdAt: 1 });

        res.status(200).json({
            success: true,
            data: entries,
        });
    } catch (error) {
        console.error("Error getting outlook:", error.message);

        res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};

// POST /api/outlook  { pair, bias, note?, week }
export const CreateOutlookEntry = async (req, res) => {
    try {
        const pair = String(req.body.pair || "").trim();
        const bias = String(req.body.bias || "").trim().toLowerCase();
        const note = String(req.body.note || "").trim();
        const week = String(req.body.week || "").trim();

        if (!PAIR_RE.test(pair)) {
            return res.status(400).json({
                success: false,
                message: "Enter a pair like EURUSD, EUR/USD or XAUUSD.",
            });
        }

        if (!BIASES.includes(bias)) {
            return res.status(400).json({
                success: false,
                message: "Pick a bias: buy, sell or watch.",
            });
        }

        if (note.length > 200) {
            return res.status(400).json({
                success: false,
                message: "Keep the note under 200 characters.",
            });
        }

        if (!WEEK_RE.test(week)) {
            return badWeek(res);
        }

        const forWeek = await outlookModel.find({ user: req.user, week });

        if (forWeek.length >= MAX_PAIRS_PER_WEEK) {
            return res.status(400).json({
                success: false,
                message: `You can watch at most ${MAX_PAIRS_PER_WEEK} pairs in a week. Delete one first.`,
            });
        }

        const duplicate = forWeek.some(
            (item) => item.pair.toUpperCase() === pair.toUpperCase()
        );
        if (duplicate) {
            return res.status(409).json({
                success: false,
                message: `${pair.toUpperCase()} is already on your outlook for that week.`,
            });
        }

        const entry = await outlookModel.create({
            user: req.user,
            pair,
            bias,
            note,
            week,
        });

        res.status(201).json({
            success: true,
            data: entry,
        });
    } catch (error) {
        // Unique index is the backstop if two saves race each other
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "That pair is already on your outlook for that week.",
            });
        }

        console.error("Error creating outlook entry:", error.message);

        res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};

// PUT /api/outlook/:id  { pair?, bias?, note? }
export const UpdateOutlookEntry = async (req, res) => {
    try {
        const entry = await outlookModel.findOne({
            _id: req.params.id,
            user: req.user,
        });

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Outlook entry not found",
            });
        }

        const hasPair = req.body.pair !== undefined;
        const hasBias = req.body.bias !== undefined;
        const hasNote = req.body.note !== undefined;

        if (hasPair) {
            const pair = String(req.body.pair).trim();
            if (!PAIR_RE.test(pair)) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a pair like EURUSD, EUR/USD or XAUUSD.",
                });
            }

            // Renaming onto a pair already listed this week
            const clash = await outlookModel.findOne({
                user: req.user,
                week: entry.week,
                pair: pair.toUpperCase(),
                _id: { $ne: entry._id },
            });
            if (clash) {
                return res.status(409).json({
                    success: false,
                    message: `${pair.toUpperCase()} is already on your outlook for that week.`,
                });
            }

            entry.pair = pair;
        }

        if (hasBias) {
            const bias = String(req.body.bias).trim().toLowerCase();
            if (!BIASES.includes(bias)) {
                return res.status(400).json({
                    success: false,
                    message: "Pick a bias: buy, sell or watch.",
                });
            }
            entry.bias = bias;
        }

        if (hasNote) {
            const note = String(req.body.note).trim();
            if (note.length > 200) {
                return res.status(400).json({
                    success: false,
                    message: "Keep the note under 200 characters.",
                });
            }
            entry.note = note;
        }

        await entry.save();

        res.status(200).json({
            success: true,
            data: entry,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "That pair is already on your outlook for that week.",
            });
        }

        console.error("Error updating outlook entry:", error.message);

        res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};

// DELETE /api/outlook/:id
export const DeleteOutlookEntry = async (req, res) => {
    try {
        const entry = await outlookModel.findOneAndDelete({
            _id: req.params.id,
            user: req.user,
        });

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Outlook entry not found",
            });
        }

        res.status(200).json({
            success: true,
            message: "Outlook entry deleted",
        });
    } catch (error) {
        console.error("Error deleting outlook entry:", error.message);

        res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};
