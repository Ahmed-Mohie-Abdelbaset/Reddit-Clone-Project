const bcrypt = require("bcryptjs");
const User = require("../models/User");
require("../models/Community");
const generateToken = require("../utils/generateToken");

const RESERVED_USERNAMES = new Set([
  "search",
  "profile",
  "me",
  "login",
  "register",
  "admin",
  "api",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9][a-z0-9_]*$/;

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res, next) => {
  try {
    const { username, email, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !email.trim() ||
      !password
    ) {
      res.status(400);
      throw new Error("Please provide username, email, and password");
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (normalizedUsername.length < 3 || normalizedUsername.length > 50) {
      res.status(400);
      throw new Error("Username must be between 3 and 50 characters");
    }

    if (!USERNAME_REGEX.test(normalizedUsername)) {
      res.status(400);
      throw new Error(
        "Username must start with a letter or number and contain only letters, numbers, and underscores"
      );
    }

    if (RESERVED_USERNAMES.has(normalizedUsername)) {
      res.status(400);
      throw new Error("That username is reserved");
    }

    if (normalizedEmail.length > 100 || !EMAIL_REGEX.test(normalizedEmail)) {
      res.status(400);
      throw new Error("Please provide a valid email address");
    }

    if (password.length < 6) {
      res.status(400);
      throw new Error("Password must be at least 6 characters");
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });

    if (existingUser) {
      res.status(409);
      throw new Error("Username or email already in use");
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    let user;
    try {
      user = await User.create({
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
      });
    } catch (error) {
      if (error.code === 11000) {
        res.status(409);
        throw new Error("Username or email already in use");
      }
      throw error;
    }

    res.status(201).json({
      _id: user._id,
      username: user.username,
      email: user.email,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      joinedCommunities: user.joinedCommunities,
      createdAt: user.createdAt,
      token: generateToken(user._id),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user with email or username & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res, next) => {
  try {
    const body = req.body || {};
    const rawIdentifier = [body.identifier, body.email, body.username].find(
      (value) => typeof value === "string" && value.trim()
    );
    const { password } = body;

    if (!rawIdentifier || typeof password !== "string" || !password) {
      res.status(400);
      throw new Error("Please provide email or username and password");
    }

    const identifier = rawIdentifier.trim().toLowerCase();
    const lookup = identifier.includes("@")
      ? { email: identifier }
      : { username: identifier };

    const user = await User.findOne(lookup);

    if (!user) {
      res.status(401);
      throw new Error("Invalid email, username, or password");
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);

    if (!isMatch) {
      res.status(401);
      throw new Error("Invalid email, username, or password");
    }

    res.json({
      _id: user._id,
      username: user.username,
      email: user.email,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      joinedCommunities: user.joinedCommunities,
      createdAt: user.createdAt,
      token: generateToken(user._id),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get currently logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select("-passwordHash")
      .populate("joinedCommunities", "name description memberCount");

    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    res.json(user);
  } catch (error) {
    next(error);
  }
};

module.exports = { registerUser, loginUser, getMe };