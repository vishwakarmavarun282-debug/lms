/*

When u have just 1 model defined inside a model file , you can use '.model.js'

If you have multiple models defined inside a model file , you can then u dont use '.model.js'

This course progress schema will consist of two schemas: 
1. Tracking the lecture's progress 
2. Tracking the course's progress

*/

/*
  CourseProgress model
  --------------------
  - Single model per file (courseProgress.model.js) since only CourseProgress is exported.
  - Contains two sub-schemas: lectureProgressSchema and courseProgressSchema.
  - Improvements over original:
      * Composite unique index (user + course) to prevent duplicates.
      * Proper async pre-save hook (no mixed next()/return usage).
      * Guards against division by zero and invalid lecture counts.
      * Atomic-ish update helpers using findOneAndUpdate where possible.
      * Static helper to recalculate progress from authoritative lecture count.
      * Indexes for common queries (user, course, lastAccessed).
      * Safer method names and explicit return values.
*/

import mongoose from "mongoose";

const lectureProgressSchema = new mongoose.Schema(
  {
    lecture: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lecture",
      required: [true, "Lecture reference is required"],
      index: true,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    watchTime: {
      type: Number,
      default: 0,
      min: [0, "Watch time cannot be negative"],
    },
    lastWatched: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const courseProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      index: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course reference is required"],
      index: true,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completionPercentage: {
      type: Number,
      default: 0,
      min: [0, "Completion percentage cannot be negative"],
      max: [100, "Completion percentage cannot exceed 100"],
    },
    lectureProgress: {
      type: [lectureProgressSchema],
      default: [],
    },
    lastAccessed: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    minimize: false,
  }
);

// --- Indexes ---
// A user should only have one progress document per course.
courseProgressSchema.index({ user: 1, course: 1 }, { unique: true });
// Common query patterns
courseProgressSchema.index({ user: 1, lastAccessed: -1 });
courseProgressSchema.index({ course: 1, isCompleted: 1 });

// --- Virtuals ---
courseProgressSchema.virtual("completedLecturesCount").get(function () {
  return this.lectureProgress.filter((lp) => lp.isCompleted).length;
});

courseProgressSchema.virtual("totalLecturesTracked").get(function () {
  return this.lectureProgress.length;
});

// --- Pre-save hook: recalculate completion ---
// NOTE: Use async without calling next() to avoid mixing callback + promise style.
courseProgressSchema.pre("save", function () {
  const total = this.lectureProgress.length;

  if (total === 0) {
    this.completionPercentage = 0;
    this.isCompleted = false;
    return;
  }

  const completed = this.lectureProgress.filter((lp) => lp.isCompleted).length;
  const percentage = Math.round((completed / total) * 100);

  // Clamp defensively (should already be within 0-100 by math)
  this.completionPercentage = Math.min(100, Math.max(0, percentage));
  this.isCompleted = this.completionPercentage === 100;
});

// --- Instance methods ---

/**
 * Update lastAccessed timestamp without triggering full validation.
 * @returns {Promise<CourseProgress>}
 */
courseProgressSchema.methods.updateLastAccessed = function () {
  this.lastAccessed = new Date();
  return this.save({ validateBeforeSave: false });
};

/**
 * Upsert a lecture progress entry. If the lecture exists, update it; otherwise add it.
 * Does NOT save the parent document — call save() afterwards or use updateLectureProgress.
 * @param {ObjectId|string} lectureId
 * @param {{ isCompleted?: boolean, watchTime?: number, lastWatched?: Date }} data
 * @returns {boolean} true if the lecture progress was found and updated
 */
courseProgressSchema.methods.setLectureProgress = function (lectureId, data = {}) {
  if (!lectureId) throw new Error("lectureId is required");

  const existing = this.lectureProgress.find(
    (lp) => lp.lecture.toString() === lectureId.toString()
  );

  const patch = {
    ...(typeof data.isCompleted === "boolean" && { isCompleted: data.isCompleted }),
    ...(typeof data.watchTime === "number" && { watchTime: Math.max(0, data.watchTime) }),
    lastWatched: data.lastWatched ?? new Date(),
  };

  if (existing) {
    Object.assign(existing, patch);
    return true;
  }

  this.lectureProgress.push({
    lecture: lectureId,
    isCompleted: patch.isCompleted ?? false,
    watchTime: patch.watchTime ?? 0,
    lastWatched: patch.lastWatched,
  });
  return false;
};

/**
 * Remove a lecture progress entry by lecture id.
 * @param {ObjectId|string} lectureId
 * @returns {boolean} true if removed
 */
courseProgressSchema.methods.removeLectureProgress = function (lectureId) {
  const before = this.lectureProgress.length;
  this.lectureProgress = this.lectureProgress.filter(
    (lp) => lp.lecture.toString() !== lectureId.toString()
  );
  return this.lectureProgress.length < before;
};

/**
 * Recalculate completion based on the true number of lectures in the course.
 * Useful when new lectures are added/removed from a course.
 * @param {number} totalLecturesInCourse
 * @returns {Promise<CourseProgress>}
 */
courseProgressSchema.methods.recalculateWithTotal = async function (totalLecturesInCourse) {
  if (!Number.isInteger(totalLecturesInCourse) || totalLecturesInCourse < 0) {
    throw new Error("totalLecturesInCourse must be a non-negative integer");
  }

  if (totalLecturesInCourse === 0) {
    this.completionPercentage = 0;
    this.isCompleted = false;
    return this.save({ validateBeforeSave: false });
  }

  const completed = this.lectureProgress.filter((lp) => lp.isCompleted).length;
  this.completionPercentage = Math.min(
    100,
    Math.round((completed / totalLecturesInCourse) * 100)
  );
  this.isCompleted = this.completionPercentage === 100;

  return this.save({ validateBeforeSave: false });
};

// --- Static helpers ---

/**
 * Fetch (or create) the progress document for a user/course pair.
 * @param {ObjectId|string} userId
 * @param {ObjectId|string} courseId
 * @returns {Promise<CourseProgress>}
 */
courseProgressSchema.statics.findOrCreate = async function (userId, courseId) {
  if (!userId || !courseId) throw new Error("userId and courseId are required");

  const doc = await this.findOneAndUpdate(
    { user: userId, course: courseId },
    {
      $setOnInsert: {
        user: userId,
        course: courseId,
        isCompleted: false,
        completionPercentage: 0,
        lectureProgress: [],
        lastAccessed: new Date(),
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return doc;
};

/**
 * Mark a lecture complete/incomplete and persist atomically for a user/course.
 * @param {ObjectId|string} userId
 * @param {ObjectId|string} courseId
 * @param {ObjectId|string} lectureId
 * @param {boolean} isCompleted
 * @returns {Promise<CourseProgress|null>}
 */
courseProgressSchema.statics.updateLectureCompletion = async function (
  userId,
  courseId,
  lectureId,
  isCompleted
) {
  if (!userId || !courseId || !lectureId) {
    throw new Error("userId, courseId, and lectureId are required");
  }

  const now = new Date();

  // Try to update existing lecture entry
  const updated = await this.findOneAndUpdate(
    { user: userId, course: courseId, "lectureProgress.lecture": lectureId },
    {
      $set: {
        "lectureProgress.$.isCompleted": Boolean(isCompleted),
        "lectureProgress.$.lastWatched": now,
        lastAccessed: now,
      },
    },
    { new: true, runValidators: true }
  );

  if (updated) return updated;

  // Otherwise push a new entry
  return this.findOneAndUpdate(
    { user: userId, course: courseId },
    {
      $push: {
        lectureProgress: {
          lecture: lectureId,
          isCompleted: Boolean(isCompleted),
          watchTime: 0,
          lastWatched: now,
        },
      },
      $set: { lastAccessed: now },
    },
    { new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true }
  );
};

export const CourseProgress = mongoose.model("CourseProgress", courseProgressSchema);