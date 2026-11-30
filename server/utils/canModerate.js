const Community = require("../models/Community");

const canModerate = async (userId, communityId) => {
  const community = await Community.findById(communityId).select("moderatorId");
  return !!community && String(community.moderatorId) === String(userId);
};

module.exports = canModerate;