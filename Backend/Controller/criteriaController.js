import criteriaModel from "../Model/criteriaModel.js";

// One person's checklist can't grow without bound
const MAX_CRITERIA = 40;

// POST /api/criteria
export const CreateCriterion = async (req, res) => {
  try {
    const text = String(req.body.text || "").trim();

    if (text.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Write your criterion before saving.",
      });
    }

    if (text.length > 80) {
      return res.status(400).json({
        success: false,
        message: "Criteria can be at most 80 characters.",
      });
    }

    const existing = await criteriaModel.find({ user: req.user });
    if (existing.length >= MAX_CRITERIA) {
      return res.status(400).json({
        success: false,
        message: `You can keep at most ${MAX_CRITERIA} criteria. Delete one first.`,
      });
    }

    const duplicate = existing.some(
      (item) => item.text.toLowerCase() === text.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "That criterion is already on your checklist.",
      });
    }

    const criterion = await criteriaModel.create({ user: req.user, text });

    res.status(201).json({
      success: true,
      data: criterion,
    });
  } catch (error) {
    console.error("Error creating criterion:", error.message);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// GET /api/criteria
export const GetCriteria = async (req, res) => {
  try {
    // Oldest first, so the checklist order stays stable
    const criteria = await criteriaModel
      .find({ user: req.user })
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      data: criteria,
    });
  } catch (error) {
    console.error("Error getting criteria:", error.message);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// DELETE /api/criteria/:id
export const DeleteCriterion = async (req, res) => {
  try {
    const criterion = await criteriaModel.findOneAndDelete({
      _id: req.params.id,
      user: req.user,
    });

    if (!criterion) {
      return res.status(404).json({
        success: false,
        message: "Criterion not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Criterion deleted",
    });
  } catch (error) {
    console.error("Error deleting criterion:", error.message);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};
